const express = require('express');
const rateLimit = require('express-rate-limit');
const db = require('../db');
const A = require('../auth');
const push = require('../push');
const { ah, str } = require('../util');
const r = express.Router();
r.get('/push/key', (req, res) => res.json({ key: push.enabled() ? push.publicKey() : '' }));
r.get('/push/status', A.requireAuth, ah(async (req, res) => {
  const web = await db.one('SELECT id FROM push_subs WHERE user_id=$1 LIMIT 1', [req.user.id]);
  const native = await db.one('SELECT id FROM fcm_tokens WHERE user_id=$1 LIMIT 1', [req.user.id]);
  res.json({ web_push: push.enabled(), native_fcm: push.fcmEnabled(), web_subscribed: !!web, native_registered: !!native });
}));
r.post('/push/fcm-token', A.requireAuth, ah(async (req, res) => {
  const token = String(req.body && req.body.token || '').trim();
  const platform = ['android','ios'].includes(req.body && req.body.platform) ? req.body.platform : 'android';
  if (token.length < 40 || token.length > 4096 || /\s/.test(token)) return res.status(400).json({ error: 'توکن دستگاه معتبر نیست' });
  await db.q(`INSERT INTO fcm_tokens(user_id,token,platform) VALUES($1,$2,$3)
    ON CONFLICT(token) DO UPDATE SET user_id=$1,platform=$3,updated_at=now()`, [req.user.id, token, platform]);
  res.json({ ok: true });
}));
r.delete('/push/fcm-token', A.requireAuth, ah(async (req, res) => {
  const token = String(req.body && req.body.token || '').trim();
  if (token) await db.q('DELETE FROM fcm_tokens WHERE user_id=$1 AND token=$2', [req.user.id, token]);
  res.json({ ok: true });
}));
r.post('/push/subscribe', A.requireAuth, ah(async (req, res) => {
  const s = req.body && req.body.subscription, k = s && s.keys;
  if (!s || typeof s.endpoint !== 'string' || !/^https:\/\//.test(s.endpoint) || s.endpoint.length > 600 || !k || typeof k.p256dh !== 'string' || typeof k.auth !== 'string') return res.status(400).json({ error: 'اشتراک اعلان نامعتبر است' });
  await db.q('INSERT INTO push_subs(user_id,endpoint,p256dh,auth) VALUES($1,$2,$3,$4) ON CONFLICT(endpoint) DO UPDATE SET user_id=$1,p256dh=$3,auth=$4', [req.user.id, s.endpoint, k.p256dh, k.auth]);
  res.json({ ok: true });
}));
r.post('/push/unsubscribe', A.requireAuth, ah(async (req, res) => {
  const e = req.body && req.body.endpoint;
  if (typeof e === 'string') await db.q('DELETE FROM push_subs WHERE endpoint=$1 AND user_id=$2', [e, req.user.id]);
  res.json({ ok: true });
}));
r.get('/notifications', A.requireAuth, ah(async (req, res) => {
  const items = (await db.q('SELECT id,title,body,created_at FROM notifications WHERE user_id IS NULL OR user_id=$1 ORDER BY id DESC LIMIT 30', [req.user.id])).rows;
  const unread = items.filter((x) => x.id > req.user.notif_seen).length;
  res.json({ items, unread });
}));
r.post('/notifications/seen', A.requireAuth, ah(async (req, res) => {
  await db.q('UPDATE users SET notif_seen=coalesce((SELECT max(id) FROM notifications WHERE user_id IS NULL OR user_id=$1),0) WHERE id=$1', [req.user.id]);
  res.json({ ok: true });
}));
// پشتیبانی: کاربر مشکل را می‌فرستد و مدیر در پنل می‌بیند
r.post('/support', A.requireAuth, rateLimit({ windowMs: 3600e3, max: 10, keyGenerator: (req) => 'u' + req.user.id, message: { error: 'تعداد پیام‌ها زیاد است؛ بعداً دوباره بفرستید' } }), ah(async (req, res) => {
  const subject = str(req.body && req.body.subject, 3, 100), body = str(req.body && req.body.body, 5, 3000);
  if (!subject || !body) return res.status(400).json({ error: 'موضوع (حداقل ۳ نویسه) و متن مشکل (حداقل ۵ نویسه) را بنویسید' });
  await db.q('INSERT INTO tickets(user_id,subject,body) VALUES($1,$2,$3)', [req.user.id, subject, body]);
  res.json({ ok: true });
}));
r.get('/support', A.requireAuth, ah(async (req, res) => {
  res.json({ tickets: (await db.q('SELECT id,subject,body,reply,status,created_at,replied_at FROM tickets WHERE user_id=$1 ORDER BY id DESC LIMIT 30', [req.user.id])).rows });
}));
module.exports = r;
