const r = require('express').Router();
const rateLimit = require('express-rate-limit');
const db = require('../db');
const A = require('../auth');
const { ah } = require('../util');
const push = require('../push');
const all = async (s, p) => (await db.q(s, p)).rows;
const admin = () => db.one('SELECT id FROM users WHERE email=$1', [A.adminEmail()]);
const has = (u, s) => String(u.blocked || '').split(',').includes(s);
const gate = (req, res, next) => (has(req.user, 'msg') && Number(req.body && req.body.to) !== 0 ? res.status(403).json({ error: 'دسترسی شما به پیام‌رسان محدود شده است' }) : next());
r.use('/msgr', A.requireAuth, rateLimit({ windowMs: 60000, max: 600, keyGenerator: (q) => 'm' + q.user.id }));
r.use('/msgr', (q, res, next) => q.query.on !== '1' ? next() : db.q('UPDATE users SET last_seen=now() WHERE id=$1', [q.user.id]).then(() => next(), next));
const ONLINE = "(NOT u.hide_seen AND u.last_seen>now()-interval '45 seconds')";
r.get('/msgr/peer/:id', ah(async (q, res) => res.json(await db.one(`SELECT u.name,u.username,u.verified,u.bio,u.name AS name,CASE WHEN u.hide_photo THEN '' ELSE u.photo END AS photo,${ONLINE} AS online,CASE WHEN u.hide_seen THEN NULL ELSE u.last_seen END AS seen FROM users u WHERE u.id=$1`, [+q.params.id || 0]) || {})));
r.post('/msgr/settings', ah(async (q, res) => {
  const b = q.body || {};
  if (typeof b.name === 'string' && b.name.trim()) await db.q('UPDATE users SET name=$1 WHERE id=$2', [b.name.trim().slice(0, 40), q.user.id]);
  if (typeof b.bio === 'string') await db.q('UPDATE users SET bio=$1 WHERE id=$2', [b.bio.slice(0, 140), q.user.id]);
  if (typeof b.hide_seen === 'boolean') await db.q('UPDATE users SET hide_seen=$1 WHERE id=$2', [b.hide_seen, q.user.id]);
  if (/^data:image\/jpeg;base64,/.test(b.photo) && b.photo.length < 60000) await db.q('UPDATE users SET photo=$1 WHERE id=$2', [b.photo, q.user.id]);
  if (typeof b.hide_photo === 'boolean') await db.q('UPDATE users SET hide_photo=$1 WHERE id=$2', [b.hide_photo, q.user.id]);
  res.json(await db.one('SELECT hide_photo,bio,hide_seen FROM users WHERE id=$1', [q.user.id]));
}));
const theme = async () => ((await db.one("SELECT v FROM mcfg WHERE k='theme'")) || {}).v || '0';
r.post('/msgr/theme', A.requireAdmin, ah(async (q, res) => {
  await db.q("INSERT INTO mcfg(k,v) VALUES('theme',$1) ON CONFLICT(k) DO UPDATE SET v=$1", [String(Number(q.body.t) || 0)]);
  res.json({ ok: true });
}));
const code = () => require('crypto').randomBytes(9).toString('base64url');
const group = (id) => db.one('SELECT * FROM mg WHERE id=$1', [Number(id) || 0]);
r.post('/msgr/group', gate, ah(async (q, res) => {
  const g = await db.one('INSERT INTO mg(name,ch,owner,code,members) VALUES($1,$2,$3,$4,ARRAY[$3::int]) RETURNING *', [String(q.body.name || 'گروه').slice(0, 40), !!q.body.ch, q.user.id, code()]);
  res.json(g);
}));
r.post('/msgr/join', gate, ah(async (q, res) => {
  const g = await db.one('UPDATE mg SET members=array_append(array_remove(members,$1::int),$1::int) WHERE (code=$2 OR (pub AND id=$3)) RETURNING *', [q.user.id, String(q.body.code || '-'), Number(q.body.id) || 0]);
  if (!g) return res.status(404).json({ error: 'لینک معتبر نیست' });
  res.json(g);
}));
r.get('/msgr/group/:id', ah(async (q, res) => {
  const g = await group(q.params.id);
  if (!g || !g.members.includes(q.user.id)) return res.status(404).json({ error: 'عضو نیستید' });
  const members = (await db.q('SELECT id,username FROM users WHERE id=ANY($1::int[])', [g.members])).rows;
  res.json({ id: g.id, name: g.name, ch: g.ch, own: g.owner === q.user.id, owner: g.owner, pub: g.pub, code: g.owner === q.user.id ? g.code : '', members });
}));
r.post('/msgr/group/:id', ah(async (q, res) => {
  const g = await group(q.params.id), a = q.body.act, v = String(q.body.v || '');
  if (!g || !g.members.includes(q.user.id)) return res.status(404).json({ error: 'عضو نیستید' });
  if (a === 'leave' && g.owner !== q.user.id) await db.q('UPDATE mg SET members=array_remove(members,$1::int) WHERE id=$2', [q.user.id, g.id]);
  else if (g.owner !== q.user.id) return res.status(403).json({ error: 'فقط مالک اجازه دارد' });
  else if (a === 'name' && v) await db.q('UPDATE mg SET name=$1 WHERE id=$2', [v.slice(0, 40), g.id]);
  else if (a === 'pub') await db.q('UPDATE mg SET pub=$1 WHERE id=$2', [!!v, g.id]);
  else if (a === 'add') await db.q('UPDATE mg SET members=array_append(array_remove(members,$1::int),$1::int) WHERE id=$2', [Number(v), g.id]);
  else if (a === 'link') {
    const nc = /^[A-Za-z0-9_]{5,32}$/.test(v) ? v : code();
    try { await db.q('UPDATE mg SET code=$1 WHERE id=$2', [nc, g.id]); } catch (e) { return res.status(409).json({ error: 'این لینک قبلاً گرفته شده' }); }
  }
  else if (a === 'kick') await db.q('UPDATE mg SET members=array_remove(members,$1::int) WHERE id=$2 AND owner<>$1::int', [Number(v), g.id]);
  else if (a === 'leave') await db.q('DELETE FROM mg WHERE id=$1', [g.id]);
  res.json({ ok: true });
}));
r.post('/msgr/gsend/:id', gate, ah(async (q, res) => {
  const g = await group(q.params.id), p = q.body.body || {};
  if (!g || !g.members.includes(q.user.id) || (g.ch && g.owner !== q.user.id)) return res.status(403).json({ error: 'اجازه ارسال ندارید' });
  p.g = { id: g.id, name: g.name, ch: g.ch }; delete p.sup;
  await db.q('INSERT INTO mq(src,dst,body) SELECT $1,m,$2::jsonb FROM unnest($3::int[]) m WHERE m<>$1', [q.user.id, JSON.stringify(p), g.members]);
  res.json({ ok: true });
}));
r.get('/msgr/lookup', ah(async (q, res) => {
  const v = String(q.query.u || '').trim().replace(/^@/, '').toLowerCase();
  const u = await db.one(v.includes('@') ? 'SELECT id,username,verified FROM users WHERE lower(email)=$1' : 'SELECT id,username,verified FROM users WHERE lower(username)=$1', [v]);
  if (!u) return res.status(404).json({ error: 'این کاربر در کوکو حساب ندارد' });
  if (!u.username) return res.status(404).json({ error: 'این کاربر هنوز نام کاربری نساخته' });
  res.json(u);
}));
r.get('/msgr/search', ah(async (q, res) => {
  const t = '%' + String(q.query.q || '').replace(/[%_]/g, '') + '%';
  res.json({ items: (await db.q('SELECT id,name,ch,cardinality(members) n FROM mg WHERE pub AND ch=$1 AND name ILIKE $2 ORDER BY n DESC LIMIT 20', [q.query.k === 'c', t])).rows });
}));
r.post('/msgr/fcm', ah(async (q, res) => {
  const t = String(q.body.token || '').slice(0, 400);
  if (t.length < 20) return res.status(400).json({ error: 'توکن نامعتبر' });
  await db.q('INSERT INTO fcm_tokens(token,user_id) VALUES($1,$2) ON CONFLICT(token) DO UPDATE SET user_id=$2', [t, q.user.id]);
  res.json({ ok: true });
}));
r.get('/msgr/contacts', ah(async (q, res) => res.json({ items: (await db.q('SELECT u.id,u.username FROM mc c JOIN users u ON u.id=c.peer WHERE c.owner=$1 AND u.username IS NOT NULL', [q.user.id])).rows })));
r.post('/msgr/contacts', ah(async (q, res) => {
  const p = Number(q.body.peer) || 0;
  if (p > 0 && p !== q.user.id) await db.q('INSERT INTO mc(owner,peer) SELECT $1,id FROM users WHERE id=$2 ON CONFLICT DO NOTHING', [q.user.id, p]);
  res.json({ ok: true });
}));
let iceCache = { t: 0, s: [] };
r.get('/msgr/ice', ah(async (q, res) => {
  const servers = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
  if (process.env.METERED_APP && process.env.METERED_API_KEY) {
    if (Date.now() - iceCache.t > 300000) {
      try { const j = await (await fetch('https://' + process.env.METERED_APP + '.metered.live/api/v1/turn/credentials?apiKey=' + process.env.METERED_API_KEY)).json(); if (Array.isArray(j)) iceCache = { t: Date.now(), s: j }; } catch (e) { /* بدون TURN */ }
    }
    servers.push(...iceCache.s);
  } else if (process.env.TURN_URL) servers.push({ urls: process.env.TURN_URL.split(',').map((x) => x.trim()), username: process.env.TURN_USER, credential: process.env.TURN_PASS });
  res.json({ servers, base: (process.env.APP_URL || '').replace(/\/+$/, '') });
}));
r.get('/msgr/themes', ah(async (q, res) => res.json(JSON.parse(((await db.one("SELECT v FROM mcfg WHERE k='themes'")) || {}).v || '{}'))));
r.post('/msgr/themes', A.requireAdmin, ah(async (q, res) => {
  const cur = JSON.parse(((await db.one("SELECT v FROM mcfg WHERE k='themes'")) || {}).v || '{}'), t = q.body.target, x = q.body.theme || {};
  const ok = (v, n) => (typeof v === 'string' && v.length <= n && /^[#a-zA-Z0-9(),.%\s-]+$/.test(v) ? v : '');
  const th = { id: ok(x.id, 40), bg: ok(x.bg, 300), o1: ok(x.o1, 40), o2: ok(x.o2, 40), o3: ok(x.o3, 40), dark: !!x.dark };
  if (!th.id) return res.status(400).json({ error: 'تم نامعتبر' });
  if (t === 'all' || t === 'ai') cur.ai = th;
  if (t === 'all' || t === 'msg') cur.msg = th;
  await db.q("INSERT INTO mcfg(k,v) VALUES('themes',$1) ON CONFLICT(k) DO UPDATE SET v=$1", [JSON.stringify(cur)]);
  res.json(cur);
}));
r.get('/msgr/me', ah(async (q,res)=>{const a=await admin();res.json({id:q.user.id,username:q.user.username,admin:q.user.is_admin,support_id:a&&a.id||null,name:q.user.name||'',photo:q.user.photo||''});}));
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
// سرور فقط رله است: هر بسته بعد از رسیدن به گیرنده پاک می‌شود (حداکثر ۳۰ روز در صف)
r.post('/msgr/send', gate, ah(async (q, res) => {
  const b = q.body || {}, to = Number(b.to) === 0 ? (await admin() || {}).id : Number(b.to), p = b.body || {};
  if (!Number.isSafeInteger(to) || to <= 0 || to === q.user.id || JSON.stringify(p).length > 12000000) return res.status(400).json({ error: 'ارسال ممکن نیست (حجم فایل یا گیرنده)' });
  p.support = Number(b.to) === 0;
  await db.q("DELETE FROM mq WHERE created_at<now()-interval '30 days'");
  await db.q('INSERT INTO mq(src,dst,body) VALUES($1,$2,$3)', [q.user.id, to, JSON.stringify(p)]);
  if ((!p.kind) || p.kind === 'call') { const n = { title: p.kind === 'call' ? 'تماس ورودی از @' + String(q.user.username || 'کاربر') : 'پیام جدید از @' + String(q.user.username || 'کاربر'), body: String(p.text || 'پیوست').slice(0, 100), url: '/?open=msgr&from=' + q.user.id }; push.send(to, n).catch(() => {}); require('../fcm').send(to, n).catch(() => {}); }
  res.json({ ok: true });
}));

r.get('/msgr/inbox', ah(async (q, res) => {
  const device = String(q.query.device_id || ('legacy:' + q.user.id)).slice(0, 80);
  const items = await all(
    `SELECT m.id,m.src,m.body,m.created_at,u.username,u.verified,(u.email=$2) AS dev
       FROM mq m JOIN users u ON u.id=m.src
      WHERE m.dst=$1 AND NOT EXISTS (
        SELECT 1 FROM mq_receipts r WHERE r.message_id=m.id AND r.user_id=$1 AND r.device_id=$3
      ) ORDER BY m.id ASC LIMIT 4`,
    [q.user.id, A.adminEmail(), device]
  );
  res.json({ theme: await theme(),  items });
}));
r.get('/msgr/status', ah(async (q, res) => {
  const ids = String(q.query.ids || '').split(',').map(Number).filter((n) => Number.isSafeInteger(n) && n > 0).slice(0, 50);
  if (!ids.length) return res.json({ items: [] });
  const items = await all(
    `SELECT m.id,(COUNT(r.message_id)>0) AS delivered
       FROM mq m LEFT JOIN mq_receipts r ON r.message_id=m.id
      WHERE m.src=$1 AND m.id=ANY($2::int[]) GROUP BY m.id`,
    [q.user.id, ids]
  );
  res.json({ items });
}));
r.post('/msgr/ack', ah(async (q, res) => {
  const ids = [].concat((q.body && q.body.ids) || []).map(Number).filter((n) => Number.isSafeInteger(n) && n > 0).slice(0, 100);
  const device = String(q.body && q.body.device_id || '').slice(0, 80);
  if (!/^[a-zA-Z0-9:_-]{8,80}$/.test(device)) return res.status(400).json({ error: 'شناسه دستگاه معتبر نیست' });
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
