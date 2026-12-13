const crypto = require('crypto');
function key() {
  const raw = String(process.env.ENC_KEY || '').trim();
  // Accept both 32-byte hex keys (64 hex chars) and standard Base64 keys.
  const k = /^[0-9a-f]{64}$/i.test(raw) ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64');
  if (k.length !== 32) throw new Error('ENC_KEY نامعتبر است؛ باید ۳۲ بایت به‌صورت ۶۴ رقم Hex یا Base64 باشد.');
  return k;
}
exports.encrypt = (plain) => {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(String(plain), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
};
exports.decrypt = (blob) => {
  const [iv, tag, enc] = String(blob).split('.').map((s) => Buffer.from(s, 'base64'));
  const d = crypto.createDecipheriv('aes-256-gcm', key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
};
