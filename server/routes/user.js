const express = require('express');
const db = require('../db');
const A = require('../auth');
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
    user: { email: u.email, name: u.name, birth_date: u.birth_date, username: u.username, created_at: u.created_at, profile_done: u.profile_done, is_admin: u.is_admin }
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
