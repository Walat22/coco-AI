// اعلان Push (Web Push / VAPID): حتی وقتی برنامه بسته است به مرورگر/PWA کاربر می‌رسد
// کلیدهای VAPID اگر در محیط نباشند، خودکار ساخته و (رمزنگاری‌شده) در دیتابیس ذخیره می‌شوند
const db = require('./db');
const { encrypt, decrypt } = require('./crypto');
const jwt = require('jsonwebtoken');
let wp = null, pub = '', fcmCached = null;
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
exports.fcmEnabled = () => !!(process.env.FCM_PROJECT_ID && process.env.FCM_CLIENT_EMAIL && process.env.FCM_PRIVATE_KEY);
exports.publicKey = () => pub;
exports.send = async function (userId, payload) {
  let sent = 0, failed = 0;
  if (wp) {
    const rows = (await db.q('SELECT id,endpoint,p256dh,auth FROM push_subs WHERE ($1::int IS NULL OR user_id=$1)', [userId])).rows;
    const body = JSON.stringify(payload);
    for (let i = 0; i < rows.length; i += 20) {
      await Promise.all(rows.slice(i, i + 20).map(async (s) => {
        try { await wp.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 86400 }); sent++; }
        catch (e) { failed++; if (e.statusCode === 404 || e.statusCode === 410) await db.q('DELETE FROM push_subs WHERE id=$1', [s.id]).catch(() => {}); }
      }));
    }
  }
  const fcmReady = !!(process.env.FCM_PROJECT_ID && process.env.FCM_CLIENT_EMAIL && process.env.FCM_PRIVATE_KEY);
  if (fcmReady) {
    try {
      const now = Math.floor(Date.now() / 1000);
      if (!fcmCached || fcmCached.exp < now + 60) {
        const privateKey = String(process.env.FCM_PRIVATE_KEY).replace(/\\n/g, '\n');
        const assertion = jwt.sign({
          iss: process.env.FCM_CLIENT_EMAIL,
          scope: 'https://www.googleapis.com/auth/firebase.messaging',
          aud: 'https://oauth2.googleapis.com/token',
          iat: now,
          exp: now + 3600
        }, privateKey, { algorithm: 'RS256' });
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }).toString()
        });
        const tokenData = await tokenRes.json();
        if (!tokenRes.ok || !tokenData.access_token) throw new Error('FCM OAuth token failed');
        fcmCached = { token: tokenData.access_token, exp: now + Number(tokenData.expires_in || 3600) };
      }
      const tokens = (await db.q('SELECT id,token FROM fcm_tokens WHERE ($1::int IS NULL OR user_id=$1)', [userId])).rows;
      for (const item of tokens) {
        try {
          const resp = await fetch('https://fcm.googleapis.com/v1/projects/' + encodeURIComponent(process.env.FCM_PROJECT_ID) + '/messages:send', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + fcmCached.token, 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: {
              token: item.token,
              data: {
                title: String(payload.title || 'کوکو').slice(0, 100),
                body: String(payload.body || '').slice(0, 500),
                url: String(payload.url || '/')
              },
              android: { priority: 'HIGH', notification: { channel_id: 'coco_default' } }
            } })
          });
          const result = await resp.json().catch(() => ({}));
          if (!resp.ok) {
            failed++;
            if (resp.status === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(JSON.stringify(result))) {
              await db.q('DELETE FROM fcm_tokens WHERE id=$1', [item.id]).catch(() => {});
            }
          } else sent++;
        } catch (e) { failed++; }
      }
    } catch (e) {
      console.warn('ارسال FCM ناموفق بود:', e.message);
      failed++;
    }
  }
  return { sent, failed, fcmConfigured: fcmReady };
};
