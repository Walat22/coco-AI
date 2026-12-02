// اعلان Push (Web Push / VAPID): حتی وقتی برنامه بسته است به مرورگر/PWA کاربر می‌رسد
const db = require('./db');
let wp = null;
try {
  const m = require('web-push');
  if (process.env.VAPID_PUBLIC && process.env.VAPID_PRIVATE) {
    m.setVapidDetails(process.env.VAPID_SUBJECT || ('mailto:' + process.env.ADMIN_EMAIL), process.env.VAPID_PUBLIC, process.env.VAPID_PRIVATE);
    wp = m;
  }
} catch (e) { /* بدون web-push */ }
exports.enabled = () => !!wp;
exports.send = async function (userId, payload) {
  if (!wp) return { sent: 0, failed: 0, skipped: true };
  const rows = (await db.q('SELECT id,endpoint,p256dh,auth FROM push_subs WHERE ($1::int IS NULL OR user_id=$1)', [userId])).rows;
  let sent = 0, failed = 0;
  const body = JSON.stringify(payload);
  for (let i = 0; i < rows.length; i += 20) {
    await Promise.all(rows.slice(i, i + 20).map(async (s) => {
      try { await wp.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 86400 }); sent++; }
      catch (e) { failed++; if (e.statusCode === 404 || e.statusCode === 410) await db.q('DELETE FROM push_subs WHERE id=$1', [s.id]).catch(() => {}); }
    }));
  }
  return { sent, failed };
};
