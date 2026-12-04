// اعلان Push (Web Push / VAPID): حتی وقتی برنامه بسته است به مرورگر/PWA کاربر می‌رسد
// کلیدهای VAPID اگر در محیط نباشند، خودکار ساخته و (رمزنگاری‌شده) در دیتابیس ذخیره می‌شوند
const db = require('./db');
const { encrypt, decrypt } = require('./crypto');
let wp = null, pub = '';
exports.init = async function () {
  let m;
  try { m = require('web-push'); } catch (e) { console.warn('بسته web-push نصب نیست؛ اعلان Push غیرفعال است'); return; }
  let priv = process.env.VAPID_PRIVATE; pub = process.env.VAPID_PUBLIC || '';
  if (!pub || !priv) {
    const s = await db.setting('vapid', null);
    if (s && s.pub && s.priv_enc) { pub = s.pub; priv = decrypt(s.priv_enc); }
    else {
      const k = m.generateVAPIDKeys(); pub = k.publicKey; priv = k.privateKey;
      await db.q("INSERT INTO settings(key,value) VALUES('vapid',$1) ON CONFLICT(key) DO UPDATE SET value=$1", [{ pub, priv_enc: encrypt(priv) }]);
    }
  }
  m.setVapidDetails(process.env.VAPID_SUBJECT || ('mailto:' + process.env.ADMIN_EMAIL), pub, priv);
  wp = m;
};
exports.enabled = () => !!wp;
exports.publicKey = () => pub;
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
