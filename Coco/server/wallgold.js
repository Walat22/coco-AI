// اتصال به API وال‌گلد (https://api.wallgold.ir). کلید فقط در سرور و رمزنگاری‌شده نگهداری می‌شود
const db = require('./db');
const { encrypt, decrypt } = require('./crypto');
const { http } = require('./providers');
const BASE = 'https://api.wallgold.ir';
const SYMBOLS = ['GLD_18C_750TMN', 'SLV_925TMN'];
exports.SYMBOLS = SYMBOLS;
exports.getKey = async () => { const s = await db.setting('wallgold', null); try { return s && s.key_enc ? decrypt(s.key_enc) : ''; } catch (e) { return ''; } };
exports.setKey = (k) => db.q("INSERT INTO settings(key,value) VALUES('wallgold',$1) ON CONFLICT(key) DO UPDATE SET value=$1", [{ key_enc: encrypt(k) }]);
exports.call = async (path, opt, key) => {
  const h = Object.assign({ Accept: 'application/json' }, key ? { Authorization: 'Bearer ' + key } : {}, (opt && opt.headers) || {});
  return (await http(BASE + path, Object.assign({}, opt, { headers: h }), 20000)).json();
};
