const r = require('express').Router();
const rateLimit = require('express-rate-limit');
const db = require('../db');
const A = require('../auth');
const { ah } = require('../util');
const all = async (s, p) => (await db.q(s, p)).rows;
const admin = () => db.one('SELECT id FROM users WHERE email=$1', [A.adminEmail()]);
const has = (u, s) => String(u.blocked || '').split(',').includes(s);
const gate = (req, res, next) => (has(req.user, 'msg') && req.body.to !== 0 ? res.status(403).json({ error: 'دسترسی شما به پیام‌رسان محدود شده است' }) : next());
r.use('/msgr', A.requireAuth, rateLimit({ windowMs: 60000, max: 90, keyGenerator: (q) => 'm' + q.user.id }));
r.get('/msgr/me', (q, res) => res.json({ id: q.user.id, username: q.user.username, admin: q.user.is_admin }));
r.post('/msgr/username', ah(async (q, res) => {
  const u = String(q.body.u || '').toLowerCase();
  if (!/^[a-z][a-z0-9_]{3,19}$/.test(u) || /^(admin|support|coco)/.test(u)) return res.status(400).json({ error: '۴ تا ۲۰ نویسه انگلیسی، عدد یا _ (شروع با حرف)' });
  if (await db.one('SELECT id FROM users WHERE lower(username)=$1 AND id<>$2', [u, q.user.id])) return res.status(409).json({ error: 'این نام کاربری گرفته شده' });
  await db.q('UPDATE users SET username=$1 WHERE id=$2', [u, q.user.id]);
  res.json({ ok: true });
}));
r.get('/msgr/find', ah(async (q, res) => {
  const u = await db.one('SELECT id,username,verified FROM users WHERE lower(username)=$1', [String(q.query.u || '').replace('@', '').toLowerCase()]);
  if (!u) return res.status(404).json({ error: 'کاربری پیدا نشد' });
  res.json(u);
}));
// سرور فقط صف تحویل است؛ پیام بعد از رسیدن به دستگاه گیرنده پاک می‌شود
r.post('/msgr/send', gate, ah(async (q, res) => {
  const b = q.body, to = b.to === 0 ? (await admin() || {}).id : +b.to;
  const text = String(b.text || '').slice(0, 4000), img = /^data:image\/jpeg;base64,/.test(b.img) && b.img.length < 700000 ? b.img : '';
  if (!to || (!text && !img)) return res.status(400).json({ error: 'ارسال ممکن نیست' });
  const recipient = await db.one('SELECT id FROM users WHERE id=$1', [to]);
  if (!recipient) return res.status(404).json({ error: 'حساب گیرنده پیدا نشد' });
  await db.q("DELETE FROM mq WHERE created_at<now()-interval '30 days'");
  const saved = await db.one(
    'INSERT INTO mq(src,dst,body) VALUES($1,$2,$3) RETURNING id,created_at',
    [q.user.id, to, JSON.stringify({ text, img, support: b.to === 0 })]
  );
  res.json({ ok: true, message_id: saved.id, created_at: saved.created_at });
}));
r.get('/msgr/inbox', ah(async (q, res) => res.json({
  items: await all(
    'SELECT m.id,m.src,m.body,m.created_at,u.username,u.verified,(u.email=$2) AS dev FROM mq m JOIN users u ON u.id=m.src WHERE m.dst=$1 ORDER BY m.id ASC LIMIT 50',
    [q.user.id, A.adminEmail()]
  )
})));
r.post('/msgr/ack', ah(async (q, res) => {
  const ids = [].concat((q.body && q.body.ids) || []).map(Number).filter((n) => Number.isSafeInteger(n) && n > 0).slice(0, 100);
  if (ids.length) await db.q('DELETE FROM mq WHERE dst=$1 AND id=ANY($2::int[])', [q.user.id, ids]);
  res.json({ ok: true, acknowledged: ids.length });
}));
r.post('/msgr/report', ah(async (q, res) => {
  await db.q('INSERT INTO reports(src,about,text) VALUES($1,$2,$3)', [q.user.id, +q.body.about || null, String(q.body.text || '').slice(0, 2000)]);
  res.json({ ok: true });
}));
r.get('/msgr/reports', A.requireAdmin, ah(async (q, res) => res.json({ items: await all('SELECT p.*,u.username,u.blocked FROM reports p LEFT JOIN users u ON u.id=COALESCE(p.about,p.src) ORDER BY p.id DESC LIMIT 50') })));
r.post('/msgr/restrict', A.requireAdmin, ah(async (q, res) => {
  await db.q('UPDATE users SET blocked=$1 WHERE id=$2', [['msg', 'ai'].filter((s) => [].concat(q.body.sections).includes(s)).join(','), +q.body.user]);
  res.json({ ok: true });
}));
r.post('/msgr/verify', A.requireAdmin, ah(async (q, res) => { await db.q('UPDATE users SET verified=true WHERE id=$1', [+q.body.user]); res.json({ ok: true }); }));
r.aiGate = (q, res, next) => (q.user && has(q.user, 'ai') && q.method === 'POST' && /^\/(chat|media|audio)/.test(q.path) ? res.status(403).json({ error: 'دسترسی شما به هوش مصنوعی محدود شده است' }) : next());
module.exports = r;
