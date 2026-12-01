const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const db = require('./db');
const gclient = new OAuth2Client();
const COOKIE = 'nx_session';
const adminEmail = () => String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();

// فقط توکن واقعی گوگل پذیرفته می‌شود؛ ایمیل ارسالی کاربر هیچ ارزشی ندارد
async function verifyGoogle(credential) {
  const ticket = await gclient.verifyIdToken({ idToken: credential, audience: process.env.GOOGLE_CLIENT_ID });
  const p = ticket.getPayload();
  if (!p || !p.sub || !p.email || !p.email_verified) throw new Error('حساب گوگل تأیید نشده است');
  return { sub: p.sub, email: p.email.toLowerCase(), name: p.name || '' };
}
function setSession(res, userId) {
  const token = jwt.sign({ uid: userId }, process.env.SESSION_SECRET, { expiresIn: '30d' });
  res.cookie(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 30 * 864e5, path: '/'
  });
}
const clearSession = (res) => res.clearCookie(COOKIE, { path: '/' });

async function loadUser(req, res, next) {
  req.user = null;
  const t = req.cookies && req.cookies[COOKIE];
  if (t) {
    try {
      const { uid } = jwt.verify(t, process.env.SESSION_SECRET);
      const u = await db.one('SELECT * FROM users WHERE id=$1', [uid]);
      if (u && u.status === 'active') {
        u.is_admin = !!adminEmail() && u.email === adminEmail();
        req.user = u;
      }
    } catch (e) { /* نشست نامعتبر */ }
  }
  next();
}
const requireAuth = (req, res, next) =>
  req.user ? next() : res.status(401).json({ error: 'ابتدا وارد حساب شوید' });
const requireAdmin = (req, res, next) =>
  req.user && req.user.is_admin ? next() : res.status(403).json({ error: 'دسترسی غیرمجاز' });

// محافظت CSRF: درخواست‌های تغییردهنده باید از همان Origin برنامه بیایند
function originCheck(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const o = req.get('origin');
  const base = (process.env.APP_URL || '').replace(/\/+$/, '');
  if (o && base && o !== base) return res.status(403).json({ error: 'Origin نامعتبر' });
  next();
}
async function activeSub(userId) {
  return db.one(
    `SELECT s.starts_at, s.ends_at, p.name AS plan_name, p.code FROM subscriptions s
     LEFT JOIN plans p ON p.id=s.plan_id WHERE s.user_id=$1 AND s.ends_at>now() ORDER BY s.ends_at DESC LIMIT 1`, [userId]);
}
// تمدید: از پایان اشتراک فعلی (یا الان) شروع می‌شود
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
module.exports = { verifyGoogle, setSession, clearSession, loadUser, requireAuth, requireAdmin, originCheck, activeSub, grantPlan, adminEmail };
