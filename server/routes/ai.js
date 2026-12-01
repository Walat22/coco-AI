const express = require('express');
const { Readable } = require('stream');
const rateLimit = require('express-rate-limit');
const db = require('../db');
const A = require('../auth');
const P = require('../providers');
const { decrypt } = require('../crypto');
const { ah, int, str } = require('../util');
const r = express.Router();
const SYSTEM = 'نام تو «کوکو» (Coco) است؛ دستیار هوش مصنوعی فارسی‌زبان این اپلیکیشن. اگر درباره نامت پرسیدند، خودت را کوکو معرفی کن. به زبان کاربر پاسخ بده.';
const lim = (max) => rateLimit({ windowMs: 60000, max, keyGenerator: (req) => String(req.user ? 'u' + req.user.id : req.ip), standardHeaders: true, legacyHeaders: false, message: { error: 'تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید' } });

// مدل فعال + ارائه‌دهنده فعال + کلید ثبت‌شده
async function resolve(modelId, kind) {
  const id = int(modelId);
  if (!id) return null;
  const m = await db.one(`SELECT m.id,m.model_id,m.kind,p.id AS pid,p.kind AS pkind,p.base_url,p.api_key_enc FROM models m JOIN providers p ON p.id=m.provider_id
    WHERE m.id=$1 AND m.enabled AND p.enabled AND p.api_key_enc IS NOT NULL`, [id]);
  if (!m || (kind && m.kind !== kind)) return null;
  return { p: { id: m.pid, kind: m.pkind, base_url: m.base_url }, model: m.model_id, key: decrypt(m.api_key_enc) };
}
// اشتراک فعال + سقف مصرف روزانه (توسعه‌دهنده معاف است)
async function access(user) {
  if (user.is_admin) return null;
  const lim_ = await db.setting('limits', { daily: 50, require_subscription: true });
  if (lim_.require_subscription && !(await A.activeSub(user.id))) return { code: 402, msg: 'برای استفاده به اشتراک فعال نیاز دارید' };
  const u = await db.one('SELECT count FROM usage WHERE user_id=$1 AND day=current_date', [user.id]);
  if (u && u.count >= lim_.daily) return { code: 429, msg: 'سقف مصرف روزانه شما تمام شده است' };
  await db.q('INSERT INTO usage(user_id,day,count) VALUES($1,current_date,1) ON CONFLICT(user_id,day) DO UPDATE SET count=usage.count+1', [user.id]);
  return null;
}
const logErr = (pid, e) => db.q('INSERT INTO api_errors(provider_id,message) VALUES($1,$2)', [pid, String(e.message).slice(0, 500)]).catch(() => {});

r.get('/models', A.requireAuth, ah(async (req, res) => {
  const m = await db.q(`SELECT m.id,m.label,m.kind,m.is_default,p.name AS provider FROM models m JOIN providers p ON p.id=m.provider_id
    WHERE m.enabled AND p.enabled AND p.api_key_enc IS NOT NULL ORDER BY m.is_default DESC, p.name, m.label`);
  res.json({ models: m.rows });
}));

r.post('/chat', A.requireAuth, lim(30), ah(async (req, res) => {
  const b = req.body || {};
  const content = str(b.content, 1, 20000);
  if (!content) return res.status(400).json({ error: 'پیام خالی است' });
  const m = await resolve(b.model_id, 'text');
  if (!m) return res.status(400).json({ error: 'مدل انتخاب‌شده در دسترس نیست' });
  const deny = await access(req.user);
  if (deny) return res.status(deny.code).json({ error: deny.msg });
  let chatId = int(b.chat_id);
  if (chatId) {
    if (!(await db.one('SELECT id FROM chats WHERE id=$1 AND user_id=$2', [chatId, req.user.id]))) return res.status(404).json({ error: 'گفت‌وگو یافت نشد' });
  } else {
    chatId = (await db.one('INSERT INTO chats(user_id,title) VALUES($1,$2) RETURNING id', [req.user.id, content.slice(0, 40)])).id;
  }
  const from = int(b.edit_from);
  if (from) await db.q('DELETE FROM messages WHERE chat_id=$1 AND id>=$2', [chatId, from]);
  const um = await db.one("INSERT INTO messages(chat_id,role,content) VALUES($1,'user',$2) RETURNING id", [chatId, content]);
  const hist = (await db.q('SELECT role,content FROM (SELECT id,role,content FROM messages WHERE chat_id=$1 ORDER BY id DESC LIMIT 30) t ORDER BY id', [chatId])).rows;

  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  const send = (o) => res.write('data: ' + JSON.stringify(o) + '\n\n');
  let closed = false;
  res.on('close', () => { closed = true; });
  send({ chat_id: chatId, user_msg_id: um.id });
  let full = '';
  try {
    for await (const t of P.streamChat(m.p, m.key, m.model, hist, SYSTEM)) {
      if (closed) break;
      full += t; send({ t });
    }
  } catch (e) { await logErr(m.p.id, e); send({ error: e.message }); }
  let aid = null;
  if (full) aid = (await db.one("INSERT INTO messages(chat_id,role,content,model) VALUES($1,'assistant',$2,$3) RETURNING id", [chatId, full, m.model])).id;
  send({ done: true, assistant_msg_id: aid });
  res.end();
}));

r.post('/image', A.requireAuth, lim(10), ah(async (req, res) => {
  const b = req.body || {};
  const prompt = str(b.prompt, 3, 4000);
  const m = await resolve(b.model_id, 'image');
  if (!prompt || !m) return res.status(400).json({ error: 'توضیحات یا مدل نامعتبر است' });
  const size = ['1024x1024', '1792x1024', '1024x1792'].indexOf(b.size) > -1 ? b.size : undefined;
  const deny = await access(req.user);
  if (deny) return res.status(deny.code).json({ error: deny.msg });
  try { res.json(await P.genImage(m.p, m.key, m.model, prompt, size)); }
  catch (e) { await logErr(m.p.id, e); res.status(502).json({ error: e.message }); }
}));

// ویدئو/تصویر/صدا از طریق Replicate (کار ناهمگام)
const EXTRA = ['aspect_ratio', 'duration', 'resolution', 'image'];
r.post('/media/start', A.requireAuth, lim(10), ah(async (req, res) => {
  const b = req.body || {};
  const prompt = str(b.prompt, 3, 4000);
  const mid = int(b.model_id);
  const row = mid && await db.one('SELECT kind FROM models WHERE id=$1', [mid]);
  const m = row && await resolve(mid, row.kind);
  if (!prompt || !m || m.p.kind !== 'replicate') return res.status(400).json({ error: 'مدل معتبر Replicate انتخاب نشده است' });
  const deny = await access(req.user);
  if (deny) return res.status(deny.code).json({ error: deny.msg });
  const input = { prompt };
  EXTRA.forEach((k) => { if (b.extra && typeof b.extra[k] === 'string' && b.extra[k].length < 3000000) input[k] = b.extra[k]; });
  try { res.json(await P.replicateStart(m.p, m.key, m.model, input)); }
  catch (e) { await logErr(m.p.id, e); res.status(502).json({ error: e.message }); }
}));
r.get('/media/status', A.requireAuth, ah(async (req, res) => {
  const mid = int(req.query.model_id), id = String(req.query.id || '');
  const row = mid && await db.one('SELECT kind FROM models WHERE id=$1', [mid]);
  const m = row && await resolve(mid, row.kind);
  if (!m || !/^[a-z0-9]+$/i.test(id)) return res.status(400).json({ error: 'درخواست نامعتبر' });
  try { res.json(await P.replicateStatus(m.p, m.key, id)); }
  catch (e) { await logErr(m.p.id, e); res.status(502).json({ error: e.message }); }
}));
// عبور مستقیم فایل خروجی به دستگاه کاربر (ذخیره نمی‌شود)؛ فقط دامنه‌های مجاز
r.get('/media/fetch', A.requireAuth, ah(async (req, res) => {
  let u;
  try { u = new URL(String(req.query.url || '')); } catch (e) { return res.status(400).end(); }
  if (u.protocol !== 'https:' || !/(^|\.)replicate\.delivery$/.test(u.hostname)) return res.status(400).json({ error: 'آدرس مجاز نیست' });
  const up = await fetch(u.href);
  if (!up.ok) return res.status(502).end();
  res.set('Content-Type', up.headers.get('content-type') || 'application/octet-stream');
  Readable.fromWeb(up.body).pipe(res);
}));
module.exports = r;
