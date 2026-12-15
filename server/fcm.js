// ارسال اعلان به گوشی با Firebase (FCM v1) بدون وابستگی اضافه
const crypto = require('crypto');
const db = require('./db');
let cfg = null;
try { cfg = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || ''); } catch (e) { /* بدون Firebase */ }
let tok = { v: '', exp: 0 };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
async function access() {
  if (tok.exp > Date.now() + 60000) return tok.v;
  const now = Math.floor(Date.now() / 1000);
  const h = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: cfg.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const sig = crypto.createSign('RSA-SHA256').update(h).sign(cfg.private_key, 'base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=' + h + '.' + sig });
  const j = await r.json();
  if (!j.access_token) throw new Error('FCM auth failed');
  tok = { v: j.access_token, exp: Date.now() + 3500000 };
  return tok.v;
}
exports.send = async (userId, n) => {
  if (!cfg) return;
  const rows = (await db.q('SELECT token FROM fcm_tokens WHERE user_id=$1', [userId])).rows;
  if (!rows.length) return;
  const t = await access();
  for (const { token } of rows) {
    const r = await fetch('https://fcm.googleapis.com/v1/projects/' + cfg.project_id + '/messages:send', { method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify({ message: { token, notification: { title: n.title, body: n.body }, android: { priority: 'HIGH' } } }) });
    if (r.status === 404) await db.q('DELETE FROM fcm_tokens WHERE token=$1', [token]);
  }
};
