const crypto = require('crypto');
const { promisify } = require('util');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const db = require('./db');
const gclient = new OAuth2Client();
const scrypt = promisify(crypto.scrypt);
const COOKIE = 'nx_session';
const adminEmail = () => String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();

// فقط توکن واقعی گوگل پذیرفته می‌شود؛ ایمیل ارسالی کاربر هیچ ارزشی ندارد
async function verifyGoogle(credential) {
  const ticket = await gclient.verifyIdToken({ idToken: credential, audience: process.env.GOOGLE_CLIENT_ID });
  const p = ticket.getPayload();
  if (!p || !p.sub || !p.email || !p.email_verified) throw new Error('حساب گوگل تأیید نشده است');
  return { sub: p.sub, email: p.email.toLowerCase(), name: p.name || '', nonce: p.nonce };
}
// ورود/ساخت کاربر از حساب گوگل. اگر همان ایمیل قبلاً با رمز (تأییدنشده) ثبت شده بود، مالک واقعی گوگل حساب را تصاحب می‌کند و رمز قبلی حذف می‌شود
async function upsertGoogleUser(g) {
  let u = await db.one('SELECT * FROM users WHERE google_sub=$1', [g.sub]);
  if (u) return u;
  u = await db.one('SELECT * FROM users WHERE email=$1', [g.email]);
  if (u) return db.one('UPDATE users SET google_sub=$1,password_hash=NULL,email_verified=true WHERE id=$2 RETURNING *', [g.sub, u.id]);
  return db.one('INSERT INTO users(google_sub,email,name,email_verified) VALUES($1,$2,$3,true) RETURNING *', [g.sub, g.email, g.name]);
}
async function hashPw(pw) {
  const salt = crypto.randomBytes(16);
  const h = await scrypt(pw, salt, 64);
  return 's1$' + salt.toString('base64') + '$' + h.toString('base64');
}
async function checkPw(pw, stored) {
  try {
    const [v, s, h] = String(stored).split('$');
    if (v !== 's1') return false;
    const k = await scrypt(pw, Buffer.from(s, 'base64'), 64), hb = Buffer.from(h, 'base64');
    return k.length === hb.length && crypto.timingSafeEqual(k, hb);
  } catch (e) { return false; }
}
// g=true یعنی نشست از ورود واقعی گوگل ساخته شده؛ فقط چنین نشستی می‌تواند توسعه‌دهنده باشد
function setSession(res, userId, viaGoogle) {
  const token = jwt.sign({ uid: userId, g: viaGoogle ? 1 : 0 }, process.env.SESSION_SECRET, { expiresIn: '30d' });
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 30 * 864e5, path: '/' });
}
const clearSession = (res) => res.clearCookie(COOKIE, { path: '/' });

async function loadUser(req, res, next) {
  req.user = null;
  const t = req.cookies && req.cookies[COOKIE];
  if (t) {
    try {
      const p = jwt.verify(t, process.env.SESSION_SECRET);
      const u = await db.one('SELECT * FROM users WHERE id=$1', [p.uid]);
      if (u && u.status === 'active') {
        u.is_admin = !!adminEmail() && u.email === adminEmail() && p.g === 1 && !!u.google_sub && u.email_verified;
        req.user = u;
      }
    } catch (e) { /* نشست نامعتبر */ }
  }
  next();
}
const requireAuth = (req, res, next) => (req.user ? next() : res.status(401).json({ error: 'ابتدا وارد حساب شوید' }));
const requireAdmin = (req, res, next) => (req.user && req.user.is_admin ? next() : res.status(403).json({ error: 'دسترسی غیرمجاز' }));
function originCheck(req, res, next) {
  // مایکت callback را با POST مرورگر می‌فرستد؛ اعتبار آن در مسیر callback با امضا و API سروربه‌سرور بررسی می‌شود.
  if (req.originalUrl.split('?')[0] === '/api/pay/myket/callback') return next();
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const o = req.get('origin');
  const base = (process.env.APP_URL || '').replace(/\/+$/, '');
  if (o && base && o !== base) return res.status(403).json({ error: 'Origin نامعتبر' });
  next();
}
async function activeSub(userId) {
  return db.one(`SELECT s.starts_at, s.ends_at, p.name AS plan_name, p.code FROM subscriptions s
     LEFT JOIN plans p ON p.id=s.plan_id WHERE s.user_id=$1 AND s.ends_at>now() ORDER BY s.ends_at DESC LIMIT 1`, [userId]);
}
async function grantPlan(userId, planId, client) {
  const c = client || db.pool;
  const plan = (await c.query('SELECT * FROM plans WHERE id=$1', [planId])).rows[0];
  if (!plan) throw new Error('پلن یافت نشد');
  const cur = (await c.query('SELECT max(ends_at) m FROM subscriptions WHERE user_id=$1 AND ends_at>now()', [userId])).rows[0].m;
  const start = cur ? new Date(cur) : new Date();
  const end = new Date(start.getTime() + plan.days * 864e5);
  await c.query('INSERT INTO subscriptions(user_id,plan_id,starts_at,ends_at) VALUES($1,$2,$3,$4)', [userId, planId, start, end]);
  return { start, end };
}
module.exports = { verifyGoogle, upsertGoogleUser, hashPw, checkPw, setSession, clearSession, loadUser, requireAuth, requireAdmin, originCheck, activeSub, grantPlan, adminEmail };
