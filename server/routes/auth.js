const express = require('express');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const db = require('../db');
const A = require('../auth');
const { ah } = require('../util');
const r = express.Router();
const base = () => (process.env.APP_URL || '').replace(/\/+$/, '');
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const lim = (ms, max) => rateLimit({ windowMs: ms, max, standardHeaders: true, legacyHeaders: false, message: { error: 'تلاش‌ها زیاد است؛ بعداً دوباره امتحان کنید' } });
const DUMMY = 's1$AAAAAAAAAAAAAAAAAAAAAA==$' + Buffer.alloc(64).toString('base64');
const page = (msg) => '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>کوکو</title></head><body style="font-family:Tahoma,sans-serif;text-align:center;padding:48px 20px"><h3>' + msg + '</h3></body></html>';

// ---- ورود با ایمیل و رمز ----
function creds(req) {
  const b = req.body || {};
  return { email: String(b.email || '').trim().toLowerCase(), pw: typeof b.password === 'string' ? b.password : '' };
}
r.post('/auth/register', lim(3600e3, 10), ah(async (req, res) => {
  const { email, pw } = creds(req);
  if (!EMAIL.test(email) || email.length > 254) return res.status(400).json({ error: 'ایمیل نامعتبر است' });
  if (pw.length < 8 || pw.length > 128) return res.status(400).json({ error: 'رمز عبور باید ۸ تا ۱۲۸ نویسه باشد' });
  if (email === A.adminEmail()) return res.status(403).json({ error: 'این ایمیل فقط با دکمه Google قابل استفاده است' });
  const ex = await db.one('SELECT google_sub FROM users WHERE email=$1', [email]);
  if (ex) return res.status(409).json({ error: ex.google_sub ? 'این ایمیل با Google ساخته شده؛ با دکمه Google وارد شوید' : 'این ایمیل قبلاً ثبت شده؛ وارد شوید' });
  let u;
  try { u = await db.one('INSERT INTO users(email,password_hash) VALUES($1,$2) RETURNING id', [email, await A.hashPw(pw)]); }
  catch (e) { if (e.code === '23505') return res.status(409).json({ error: 'این ایمیل قبلاً ثبت شده است' }); throw e; }
  A.setSession(res, u.id, false);
  res.json({ ok: true });
}));
r.post('/auth/login', lim(900e3, 10), ah(async (req, res) => {
  const { email, pw } = creds(req);
  const u = await db.one('SELECT * FROM users WHERE email=$1', [email]);
  const ok = u && u.password_hash ? await A.checkPw(pw, u.password_hash) : (await A.checkPw(pw, DUMMY), false);
  if (!ok) return res.status(401).json({ error: 'ایمیل یا رمز عبور اشتباه است' });
  if (u.status !== 'active') return res.status(403).json({ error: 'حساب شما مسدود شده است' });
  A.setSession(res, u.id, false);
  res.json({ ok: true });
}));

// ---- ورود مستقیم Google در اپ اندروید ----
r.post('/auth/google/native', lim(600e3, 20), ah(async (req, res) => {
  const credential = String((req.body && req.body.credential) || '');
  if (!credential || credential.length > 10000)
    return res.status(400).json({ error: 'توکن گوگل نامعتبر است' });

  const g = await A.verifyGoogle(credential);
  const u = await A.upsertGoogleUser(g);

  if (u.status !== 'active')
    return res.status(403).json({ error: 'حساب شما مسدود شده است' });

  A.setSession(res, u.id, true);
  res.json({ ok: true });
}));

// ---- ورود Google با تغییر مسیر کامل (Authorization Code)؛ در مرورگر Chrome اجرا می‌شود ----
const LID = /^[0-9a-f]{64}$/;
r.get('/auth/google/start', ah(async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_SECRET) return res.status(503).send(page('ورود Google هنوز پیکربندی نشده است (GOOGLE_CLIENT_SECRET)'));
  const lid = req.query.lid ? String(req.query.lid) : null;
  if (lid && (!LID.test(lid) || !(await db.one('SELECT 1 FROM login_requests WHERE id=$1', [lid])))) return res.status(400).send(page('درخواست ورود نامعتبر یا منقضی است'));
  const nonce = crypto.randomBytes(16).toString('hex');
  const state = jwt.sign({ lid, n: nonce }, process.env.SESSION_SECRET, { expiresIn: '10m' });
  const q = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: base() + '/api/auth/google/callback', response_type: 'code', scope: 'openid email profile', state, nonce, prompt: 'select_account' });
  res.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + q.toString());
}));
r.get('/auth/google/callback', ah(async (req, res) => {
  let st;
  try { st = jwt.verify(String(req.query.state || ''), process.env.SESSION_SECRET); } catch (e) { return res.status(400).send(page('درخواست منقضی شده؛ دوباره تلاش کنید')); }
  if (req.query.error || !req.query.code) return res.status(400).send(page('ورود لغو شد'));
  let g;
  try {
    const tr = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code: String(req.query.code), client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: base() + '/api/auth/google/callback', grant_type: 'authorization_code' }).toString()
    });
    const j = await tr.json();
    if (!j.id_token) throw new Error('no token');
    g = await A.verifyGoogle(j.id_token);
    if (g.nonce !== st.n) throw new Error('nonce');
  } catch (e) { return res.status(401).send(page('تأیید حساب Google ناموفق بود')); }
  const u = await A.upsertGoogleUser(g);
  if (u.status !== 'active') return res.status(403).send(page('حساب شما مسدود شده است'));
  if (st.lid) { // مرورگر Chrome فقط نتیجه را برای برنامه ثبت می‌کند
    await db.q("UPDATE login_requests SET user_id=$1 WHERE id=$2 AND user_id IS NULL AND created_at>now()-interval '10 minutes'", [u.id, st.lid]);
    return res.send(page('ورود انجام شد ✓ در حال بازگشت به کوکو…') + '<script>setTimeout(function(){location.href="coco://login"},300)</script>');
  }
  A.setSession(res, u.id, true);
  res.redirect('/');
}));
// تحویل نشست از Chrome به برنامه (WebView) با شناسه یک‌بار‌مصرف
r.post('/ext-login/start', lim(600e3, 20), ah(async (req, res) => {
  await db.q("DELETE FROM login_requests WHERE created_at<now()-interval '15 minutes'");
  const lid = crypto.randomBytes(32).toString('hex');
  await db.q('INSERT INTO login_requests(id) VALUES($1)', [lid]);
  res.json({ lid, url: base() + '/api/auth/google/start?lid=' + lid });
}));
r.get('/ext-login/poll', lim(300e3, 200), ah(async (req, res) => {
  const lid = String(req.query.lid || '');
  if (!LID.test(lid)) return res.status(400).json({ error: 'نامعتبر' });
  const row = await db.one("DELETE FROM login_requests WHERE id=$1 AND user_id IS NOT NULL AND created_at>now()-interval '15 minutes' RETURNING user_id", [lid]);
  if (!row) return res.json({ pending: true });
  A.setSession(res, row.user_id, true);
  res.json({ ok: true });
}));
module.exports = r;
