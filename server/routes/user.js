const express = require('express');
const crypto = require('crypto');
const db = require('../db');
const A = require('../auth');
const { decrypt } = require('../crypto');
const { ah, int, str } = require('../util');
const r = express.Router();

r.get('/config', ah(async (req, res) => {
  const sc = await db.setting('search', {});
  res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || '', app: await db.setting('app', {}), search: !!(sc.provider && sc.key_enc) });
}));

r.post('/auth/logout', (req, res) => { A.clearSession(res); res.json({ ok: true }); });

r.get('/auth/me', ah(async (req, res) => {
  if (!req.user) return res.json({ user: null });
  const u = req.user;
  res.json({
    user: { email: u.email, name: u.name, birth_date: u.birth_date, username: u.username, created_at: u.created_at, profile_done: u.profile_done, is_admin: u.is_admin },
    subscription: await A.activeSub(u.id)
  });
}));

r.put('/profile', A.requireAuth, ah(async (req, res) => {
  const b = req.body || {};
  const name = str(b.name, 2, 60);
  const username = str(b.username, 3, 24);
  const bd = typeof b.birth_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.birth_date) ? b.birth_date : null;
  if (!name || !username || !/^[A-Za-z0-9_]+$/.test(username)) return res.status(400).json({ error: 'نام (حداقل ۲ نویسه) و شناسه کاربری انگلیسی (۳ تا ۲۴ نویسه) لازم است' });
  if (bd && (new Date(bd) > new Date() || new Date(bd).getFullYear() < 1900)) return res.status(400).json({ error: 'تاریخ تولد نامعتبر است' });
  try {
    await db.q('UPDATE users SET name=$1, username=$2, birth_date=$3, profile_done=true WHERE id=$4', [name, username, bd, req.user.id]);
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'این شناسه کاربری قبلاً گرفته شده است' });
    throw e;
  }
  res.json({ ok: true });
}));

r.get('/me/prefs', A.requireAuth, (req, res) => res.json({ prefs: req.user.prefs || {} }));
r.put('/me/prefs', A.requireAuth, ah(async (req, res) => {
  const b = req.body || {}, p = {};
  if (['friendly', 'formal', 'brief', 'teacher', 'funny', ''].indexOf(b.tone) > -1) p.tone = b.tone;
  if (typeof b.custom === 'string') p.custom = b.custom.slice(0, 300);
  await db.q('UPDATE users SET prefs=$1 WHERE id=$2', [Object.assign({}, req.user.prefs || {}, p), req.user.id]);
  res.json({ ok: true });
}));
r.get('/plans', ah(async (req, res) => {
  const p = await db.q('SELECT id,code,name,days,price,features,sku FROM plans WHERE active ORDER BY sort,id');
  res.json({ plans: p.rows });
}));
r.get('/subscription', A.requireAuth, ah(async (req, res) => {
  res.json({ subscription: await A.activeSub(req.user.id) });
}));
r.get('/payments', A.requireAuth, ah(async (req, res) => {
  const pending = await db.q(
    `SELECT p.id,p.myket_purchase_token,pl.sku FROM payments p
     JOIN plans pl ON pl.id=p.plan_id
     WHERE p.user_id=$1 AND p.gateway='myket' AND p.status='paid'
       AND p.myket_purchase_token IS NOT NULL AND p.myket_consumed=false
     ORDER BY p.id DESC LIMIT 10`, [req.user.id]
  );
  const my = await gw('myket');
  if (my.enabled && my.cfg.package && my.cfg.token) {
    for (const item of pending.rows) {
      await consumeMyketPurchase(item.id, my.cfg.package, item.sku, item.myket_purchase_token, my.cfg.token);
    }
  }
  const p = await db.q(`SELECT p.id,p.amount,p.status,p.ref_id,p.created_at,pl.name AS plan FROM payments p LEFT JOIN plans pl ON pl.id=p.plan_id WHERE p.user_id=$1 ORDER BY p.id DESC LIMIT 50`, [req.user.id]);
  res.json({ payments: p.rows });
}));

// تنظیمات درگاه‌ها از پنل توسعه‌دهنده (رمزنگاری‌شده در دیتابیس)
async function gw(id) {
  const g = await db.one('SELECT enabled,config_enc FROM gateways WHERE id=$1', [id]);
  let cfg = {};
  try { if (g && g.config_enc) cfg = JSON.parse(decrypt(g.config_enc)); } catch (e) { /* تنظیمات نامعتبر */ }
  return { enabled: !!(g && g.enabled), cfg };
}
async function zpMerchant() {
  const g = await gw('zarinpal');
  return g.enabled && g.cfg.merchant_id ? g.cfg.merchant_id : (process.env.ZARINPAL_MERCHANT || '');
}
r.get('/pay/options', ah(async (req, res) => {
  const my = await gw('myket');
  res.json({ zarinpal: !!(await zpMerchant()), myket: my.enabled && !!my.cfg.package && !!my.cfg.token && !!my.cfg.rsa_public });
}));
// ---- پرداخت زرین‌پال: مبلغ همیشه از دیتابیس خوانده می‌شود، نه از کاربر ----
const ZP = 'https://api.zarinpal.com/pg/v4/payment/';
async function zp(path, body) {
  const resp = await fetch(ZP + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) });
  return resp.json();
}
r.post('/pay/start', A.requireAuth, ah(async (req, res) => {
  const merchant = await zpMerchant();
  if (!merchant) return res.status(503).json({ error: 'درگاه پرداخت هنوز پیکربندی نشده است' });
  const planId = int(req.body && req.body.plan_id);
  const plan = planId && await db.one('SELECT * FROM plans WHERE id=$1 AND active', [planId]);
  if (!plan) return res.status(404).json({ error: 'پلن یافت نشد' });
  const rial = Number(plan.price) * 10;
  const j = await zp('request.json', { merchant_id: merchant, amount: rial, callback_url: process.env.APP_URL.replace(/\/+$/, '') + '/api/pay/callback', description: 'اشتراک ' + plan.name });
  if (!j.data || j.data.code !== 100) {
    return res.status(502).json({ error: 'درگاه درخواست را نپذیرفت' + (j.errors && j.errors.message ? ': ' + j.errors.message : '') });
  }
  await db.q('INSERT INTO payments(user_id,plan_id,amount,authority) VALUES($1,$2,$3,$4)', [req.user.id, plan.id, plan.price, j.data.authority]);
  res.json({ url: 'https://www.zarinpal.com/pg/StartPay/' + j.data.authority });
}));
r.get('/pay/callback', ah(async (req, res) => {
  const auth = String(req.query.Authority || '');
  const home = (s) => res.redirect('/?pay=' + s);
  if (req.query.Status !== 'OK' || !auth) return home('failed');
  const pay = await db.one('SELECT * FROM payments WHERE authority=$1', [auth]);
  if (!pay) return home('failed');
  if (pay.status === 'paid') return home('ok');
  const j = await zp('verify.json', { merchant_id: await zpMerchant(), amount: Number(pay.amount) * 10, authority: auth });
  const code = j.data && j.data.code;
  if (code !== 100 && code !== 101) { await db.q("UPDATE payments SET status='failed' WHERE id=$1 AND status='pending'", [pay.id]); return home('failed'); }
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    // فقط یک بار: اگر همزمان دو بار فراخوانی شود، دومی چیزی تغییر نمی‌دهد
    const up = await client.query("UPDATE payments SET status='paid', ref_id=$1 WHERE id=$2 AND status='pending' RETURNING id", [String(j.data.ref_id || ''), pay.id]);
    if (up.rowCount) await A.grantPlan(pay.user_id, pay.plan_id, client);
    await client.query('COMMIT');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
  home('ok');
}));

// ---- مایکت Web Application: شروع خرید و callback مرورگر ----
const MYKET_API = 'https://developer.myket.ir/api/partners/applications/';
async function consumeMyketPurchase(paymentId, packageName, sku, purchaseToken, accessToken) {
  const url = MYKET_API + encodeURIComponent(packageName) + '/purchases/products/' +
    encodeURIComponent(sku) + '/tokens/' + encodeURIComponent(purchaseToken) + '/consume';
  try {
    const response = await fetch(url, {
      method: 'PUT',
      headers: { 'X-Access-Token': accessToken, 'Content-Type': 'application/json', Accept: 'application/json' },
      signal: AbortSignal.timeout(15000)
    });
    let data = {};
    try { data = await response.json(); } catch (e) {}
    // Myket returns SkuAlreadyConsumed when a previous attempt succeeded but its DB update did not.
    const consumed = (response.ok && (data.code === 200 || data.messageCode === 'Successful')) ||
      (response.status === 400 && data.messageCode === 'SkuAlreadyConsumed');
    if (!consumed) return false;
    await db.q('UPDATE payments SET myket_consumed=true WHERE id=$1 AND gateway=$2', [paymentId, 'myket']);
    return true;
  } catch (e) {
    return false;
  }
}
function myketCallbackUrl(payload) {
  return process.env.APP_URL.replace(/\/+$/, '') + '/api/pay/myket/callback?order=' + encodeURIComponent(payload);
}
r.post('/pay/myket/start', A.requireAuth, ah(async (req, res) => {
  const g = await gw('myket');
  if (!g.enabled || !g.cfg.package || !g.cfg.token || !g.cfg.rsa_public) {
    return res.status(503).json({ error: 'درگاه وب مایکت کامل پیکربندی نشده است' });
  }
  const planId = int(req.body && req.body.plan_id);
  const plan = planId && await db.one('SELECT * FROM plans WHERE id=$1 AND active', [planId]);
  if (!plan || !plan.sku) return res.status(400).json({ error: 'برای این پلن شناسه محصول مایکت (SKU) ثبت نشده است' });

  const payload = 'coco_' + crypto.randomBytes(24).toString('hex');
  const authority = 'myketweb:' + payload;
  await db.q("INSERT INTO payments(user_id,plan_id,amount,authority,status,gateway) VALUES($1,$2,$3,$4,'pending','myket')", [req.user.id, plan.id, plan.price, authority]);

  const url = MYKET_API + encodeURIComponent(g.cfg.package) + '/purchases/iap/start';
  let response, data;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'X-Access-Token': g.cfg.token, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ skuId: plan.sku, callbackUrl: myketCallbackUrl(payload), developerPayload: payload }),
      signal: AbortSignal.timeout(15000)
    });
    data = await response.json();
  } catch (e) {
    await db.q("UPDATE payments SET status='failed' WHERE authority=$1 AND status='pending'", [authority]);
    return res.status(502).json({ error: 'ارتباط با سرویس شروع خرید مایکت برقرار نشد' });
  }
  let paymentUrl = '';
  try { const u = new URL(data && data.url); if (u.protocol === 'https:' && u.hostname === 'iap.myket.ir') paymentUrl = u.toString(); } catch (e) {}
  if (!response.ok || !paymentUrl) {
    await db.q("UPDATE payments SET status='failed' WHERE authority=$1 AND status='pending'", [authority]);
    return res.status(502).json({ error: (data && data.message) || 'مایکت لینک پرداخت معتبر برنگرداند' });
  }
  res.json({ url: paymentUrl });
}));

// مایکت فرم را با application/x-www-form-urlencoded از مرورگر کاربر POST می‌کند.
r.post('/pay/myket/callback', express.urlencoded({ extended: false, limit: '64kb', parameterLimit: 10 }), ah(async (req, res) => {
  const home = (s) => res.redirect('/?pay=' + s);
  const body = req.body || {};
  const payload = str(req.query.order, 1, 100);
  const rawInvoice = typeof body.invoice === 'string' ? body.invoice : '';
  const signature = typeof body.signature === 'string' ? body.signature : '';
  if (!payload || !rawInvoice || !signature || !['Successful', 'AlreadyPaid'].includes(body.status)) return home('failed');

  const g = await gw('myket');
  if (!g.enabled || !g.cfg.package || !g.cfg.token || !g.cfg.rsa_public) return home('failed');
  let invoice;
  try {
    // امضا باید روی رشته خام invoice پس از URL-decode بررسی شود؛ JSON را قبل از verify بازسازی نکنید.
    const pub = crypto.createPublicKey({ key: Buffer.from(g.cfg.rsa_public, 'base64'), format: 'der', type: 'spki' });
    const valid = crypto.verify('RSA-SHA1', Buffer.from(rawInvoice, 'utf8'), { key: pub, padding: crypto.constants.RSA_PKCS1_PADDING }, Buffer.from(signature, 'base64'));
    if (!valid) return home('failed');
    invoice = JSON.parse(rawInvoice);
  } catch (e) { return home('failed'); }

  if (!invoice || invoice.developerPayload !== payload || invoice.packageName !== g.cfg.package || !invoice.productId || !invoice.purchaseToken || invoice.purchaseState !== 0) return home('failed');
  const authority = 'myketweb:' + payload;
  const pay = await db.one('SELECT * FROM payments WHERE authority=$1 AND gateway=$2', [authority, 'myket']);
  if (!pay) return home('failed');
  const plan = await db.one('SELECT * FROM plans WHERE id=$1 AND sku=$2 AND active', [pay.plan_id, invoice.productId]);
  if (!plan) return home('failed');

  // امضای callback به‌تنهایی کافی نیست؛ خرید باید با API سروربه‌سرور مایکت هم تأیید شود.
  let verified;
  try {
    const verifyUrl = MYKET_API + encodeURIComponent(g.cfg.package) + '/purchases/products/' + encodeURIComponent(plan.sku) + '/verify';
    const vr = await fetch(verifyUrl, {
      method: 'POST',
      headers: { 'X-Access-Token': g.cfg.token, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ tokenId: invoice.purchaseToken }),
      signal: AbortSignal.timeout(15000)
    });
    verified = await vr.json();
    // بعضی پاسخ‌های قدیمی API ممکن است developerPayload خالی برگردانند؛
    // payload امضاشده‌ی invoice در بالا با سفارش داخلی تطبیق داده شده است.
    if (!vr.ok || !verified || verified.purchaseState !== 0 ||
        (verified.developerPayload && verified.developerPayload !== payload)) return home('failed');
  } catch (e) { return home('failed'); }

  const client = await db.pool.connect();
  let granted = false;
  try {
    await client.query('BEGIN');
    const locked = await client.query('SELECT * FROM payments WHERE id=$1 FOR UPDATE', [pay.id]);
    const current = locked.rows[0];
    if (!current) { await client.query('ROLLBACK'); return home('failed'); }
    if (current.status !== 'paid') {
      if (current.status !== 'pending') { await client.query('ROLLBACK'); return home('failed'); }
      const up = await client.query(
        "UPDATE payments SET status='paid', ref_id=$1, myket_purchase_token=$2 WHERE id=$3 AND status='pending' AND gateway='myket' RETURNING id",
        [String(invoice.orderId || invoice.purchaseToken), invoice.purchaseToken, pay.id]
      );
      if (up.rowCount) {
        await A.grantPlan(pay.user_id, pay.plan_id, client);
        granted = true;
      }
    } else if (current.myket_purchase_token && current.myket_purchase_token !== invoice.purchaseToken) {
      await client.query('ROLLBACK');
      return home('failed');
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally { client.release(); }

  // محصول مصرف‌شدنی پس از تحویل اشتراک مصرف می‌شود. در صورت اختلال شبکه،
  // توکن خرید ذخیره می‌ماند تا callback تکراری یا درخواست تاریخچه بتواند تلاش را تکرار کند.
  await consumeMyketPurchase(pay.id, g.cfg.package, plan.sku, invoice.purchaseToken, g.cfg.token);
  return home('ok');
}));

// ---- مایکت (درون‌پرداخت APK): برنامه اندروید توکن خرید را می‌فرستد و سرور آن را مستقیم از مایکت تأیید می‌کند ----
r.post('/pay/myket/verify', A.requireAuth, ah(async (req, res) => {
  const g = await gw('myket');
  if (!g.enabled || !g.cfg.package || !g.cfg.token) return res.status(503).json({ error: 'درگاه مایکت هنوز پیکربندی نشده است' });
  const sku = str(req.body && req.body.sku, 1, 100), token = str(req.body && req.body.token, 1, 500);
  const plan = sku && await db.one('SELECT * FROM plans WHERE sku=$1 AND active', [sku]);
  if (!plan || !token) return res.status(400).json({ error: 'محصول یا توکن خرید نامعتبر است' });
  const url = 'https://developer.myket.ir/api/applications/' + encodeURIComponent(g.cfg.package) + '/purchases/products/' + encodeURIComponent(sku) + '/tokens/' + encodeURIComponent(token);
  let j = null, ok = false;
  try { const x = await fetch(url, { headers: { 'X-Access-Token': g.cfg.token } }); ok = x.ok; j = await x.json(); } catch (e) { return res.status(502).json({ error: 'ارتباط با مایکت برقرار نشد' }); }
  if (!ok || !j || j.purchaseState !== 0) return res.status(402).json({ error: 'خرید در مایکت تأیید نشد' });
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const ins = await client.query("INSERT INTO payments(user_id,plan_id,amount,authority,status,gateway) VALUES($1,$2,$3,$4,'paid','myket') ON CONFLICT(authority) DO NOTHING RETURNING id", [req.user.id, plan.id, plan.price, 'myket:' + token]);
    if (!ins.rowCount) { await client.query('ROLLBACK'); return res.status(409).json({ error: 'این خرید قبلاً ثبت شده است' }); }
    const g2 = await A.grantPlan(req.user.id, plan.id, client);
    await client.query('COMMIT');
    res.json({ ok: true, ends_at: g2.end });
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}));

// ---- تاریخچه چت ----
r.get('/chats', A.requireAuth, ah(async (req, res) => {
  res.json({ chats: (await db.q('SELECT id,title,created_at FROM chats WHERE user_id=$1 ORDER BY id DESC LIMIT 100', [req.user.id])).rows });
}));
r.get('/chats/:id/messages', A.requireAuth, ah(async (req, res) => {
  const id = int(req.params.id);
  const c = id && await db.one('SELECT id FROM chats WHERE id=$1 AND user_id=$2', [id, req.user.id]);
  if (!c) return res.status(404).json({ error: 'یافت نشد' });
  res.json({ messages: (await db.q('SELECT id,role,content FROM messages WHERE chat_id=$1 ORDER BY id', [id])).rows });
}));
r.delete('/chats/:id', A.requireAuth, ah(async (req, res) => {
  const id = int(req.params.id);
  if (id) await db.q('DELETE FROM chats WHERE id=$1 AND user_id=$2', [id, req.user.id]);
  res.json({ ok: true });
}));
module.exports = r;
