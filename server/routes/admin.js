const express = require('express');
const db = require('../db');
const A = require('../auth');
const P = require('../providers');
const { encrypt, decrypt } = require('../crypto');
const R = require('../roles');
const { ah, int, str } = require('../util');
const { SECTIONS } = require('../edu');
const r = express.Router();
r.use(A.requireAuth, A.requireAdmin); // کنترل نقش در سرور؛ فقط ایمیل ADMIN_EMAIL بعد از ورود واقعی گوگل
const log = (req, action, detail) => db.audit(req.user.email, action, detail);
const KINDS = ['text', 'image', 'audio', 'video'];
// اگر برای نوعی مدل پیش‌فرض فعال نبود، یکی را پیش‌فرض می‌کند
const ensureDefaults = () => db.q(`UPDATE models SET is_default=true WHERE id IN (
  SELECT DISTINCT ON (kind) id FROM models WHERE enabled AND kind NOT IN (SELECT kind FROM models WHERE is_default AND enabled) ORDER BY kind, id)`);

r.get('/stats', ah(async (req, res) => {
  const s = await db.one(`SELECT (SELECT count(*) FROM users) users,
    (SELECT count(DISTINCT user_id) FROM subscriptions WHERE ends_at>now()) active_subs,
    (SELECT count(*) FROM chats) chats,
    (SELECT coalesce(sum(count),0) FROM usage WHERE day=current_date) usage_today,
    (SELECT coalesce(sum(amount),0) FROM payments WHERE status='paid') revenue`);
  res.json(s);
}));

// ---- کاربران ----
r.get('/users', ah(async (req, res) => {
  const q = '%' + String(req.query.q || '').replace(/[%_]/g, '') + '%';
  const u = await db.q(`SELECT u.id,u.email,u.name,u.birth_date,u.username,u.status,u.created_at,
    (SELECT max(ends_at) FROM subscriptions s WHERE s.user_id=u.id) AS sub_end
    FROM users u WHERE u.email ILIKE $1 OR u.name ILIKE $1 OR u.username ILIKE $1 ORDER BY u.id DESC LIMIT 200`, [q]);
  res.json({ users: u.rows });
}));
async function targetUser(req, res) {
  const id = int(req.params.id);
  const u = id && await db.one('SELECT * FROM users WHERE id=$1', [id]);
  if (!u) { res.status(404).json({ error: 'کاربر یافت نشد' }); return null; }
  return u;
}
r.put('/users/:id/status', ah(async (req, res) => {
  const u = await targetUser(req, res); if (!u) return;
  const st = req.body && req.body.status;
  if (['active', 'blocked'].indexOf(st) < 0) return res.status(400).json({ error: 'وضعیت نامعتبر' });
  if (u.email === A.adminEmail()) return res.status(400).json({ error: 'حساب توسعه‌دهنده قابل مسدود شدن نیست' });
  await db.q('UPDATE users SET status=$1 WHERE id=$2', [st, u.id]);
  await log(req, 'user.status', { user: u.email, status: st });
  res.json({ ok: true });
}));
r.post('/users/:id/plan', ah(async (req, res) => {
  const u = await targetUser(req, res); if (!u) return;
  const pid = int(req.body && req.body.plan_id);
  if (!pid) return res.status(400).json({ error: 'پلن نامعتبر' });
  const g = await A.grantPlan(u.id, pid);
  await log(req, 'user.grant_plan', { user: u.email, plan_id: pid });
  res.json({ ok: true, ends_at: g.end });
}));
r.delete('/users/:id', ah(async (req, res) => {
  const u = await targetUser(req, res); if (!u) return;
  if (u.email === A.adminEmail()) return res.status(400).json({ error: 'حساب توسعه‌دهنده قابل حذف نیست' });
  await db.q('DELETE FROM users WHERE id=$1', [u.id]); // چت‌ها، اشتراک‌ها و پرداخت‌های کاربر هم حذف می‌شوند
  await log(req, 'user.delete', { user: u.email });
  res.json({ ok: true });
}));

// ---- پلن‌ها و خرید ----
function planBody(b) {
  const name = str(b.name, 1, 40), code = str(b.code, 2, 30);
  const days = int(b.days);
  const price = Number(b.price);
  if (!name || !days || !Number.isFinite(price) || price < 0 || !Number.isInteger(price)) return null;
  const features = Array.isArray(b.features) ? b.features.map((x) => String(x).slice(0, 80)).slice(0, 12) : [];
  return { name, code, days, price, features, active: b.active !== false };
}
r.get('/plans', ah(async (req, res) => res.json({ plans: (await db.q('SELECT * FROM plans ORDER BY sort,id')).rows })));
r.post('/plans', ah(async (req, res) => {
  const p = planBody(req.body || {});
  if (!p || !p.code || !/^[a-z0-9_-]+$/.test(p.code)) return res.status(400).json({ error: 'نام، کد انگلیسی، مدت و قیمت (عدد صحیح) لازم است' });
  try {
    const row = await db.one('INSERT INTO plans(code,name,days,price,features,active,sort) VALUES($1,$2,$3,$4,$5,$6,(SELECT coalesce(max(sort),0)+1 FROM plans)) RETURNING *', [p.code, p.name, p.days, p.price, p.features, p.active]);
    await log(req, 'plan.create', { code: p.code });
    res.json({ plan: row });
  } catch (e) { if (e.code === '23505') return res.status(409).json({ error: 'این کد قبلاً وجود دارد' }); throw e; }
}));
r.put('/plans/:id', ah(async (req, res) => {
  const id = int(req.params.id), p = planBody(req.body || {});
  if (!id || !p) return res.status(400).json({ error: 'اطلاعات پلن نامعتبر است' });
  await db.q('UPDATE plans SET name=$1,days=$2,price=$3,features=$4,active=$5 WHERE id=$6', [p.name, p.days, p.price, p.features, p.active, id]);
  await log(req, 'plan.update', { id, price: p.price });
  res.json({ ok: true });
}));
r.get('/payments', ah(async (req, res) => {
  const p = await db.q(`SELECT p.id,p.amount,p.status,p.ref_id,p.created_at,u.email,pl.name AS plan FROM payments p
    JOIN users u ON u.id=p.user_id LEFT JOIN plans pl ON pl.id=p.plan_id ORDER BY p.id DESC LIMIT 200`);
  res.json({ payments: p.rows });
}));
r.get('/subscriptions', ah(async (req, res) => {
  const p = await db.q(`SELECT s.id,s.starts_at,s.ends_at,u.email,pl.name AS plan FROM subscriptions s
    JOIN users u ON u.id=s.user_id LEFT JOIN plans pl ON pl.id=s.plan_id ORDER BY s.id DESC LIMIT 200`);
  res.json({ subscriptions: p.rows });
}));

// ---- ارائه‌دهندگان و مدل‌ها ----
r.get('/providers', ah(async (req, res) => {
  const p = await db.q('SELECT id,name,kind,base_url,enabled,status,last_error,key_hint,(api_key_enc IS NOT NULL) AS has_key FROM providers ORDER BY name');
  res.json({ providers: p.rows });
}));
r.post('/providers', ah(async (req, res) => { // ارائه‌دهنده سفارشی سازگار با OpenAI
  const id = String((req.body && req.body.id) || '');
  const name = str(req.body && req.body.name, 2, 40);
  const url = String((req.body && req.body.base_url) || '').replace(/\/+$/, '');
  if (!/^[a-z0-9-]{2,30}$/.test(id) || !name || !/^https:\/\/[^\s]+$/.test(url)) return res.status(400).json({ error: 'شناسه انگلیسی، نام و آدرس https لازم است' });
  try { await db.q("INSERT INTO providers(id,name,kind,base_url) VALUES($1,$2,'openai',$3)", [id, name, url]); }
  catch (e) { if (e.code === '23505') return res.status(409).json({ error: 'این شناسه وجود دارد' }); throw e; }
  await log(req, 'provider.create', { id });
  res.json({ ok: true });
}));
r.put('/providers/:id', ah(async (req, res) => {
  const p = await db.one('SELECT * FROM providers WHERE id=$1', [req.params.id]);
  if (!p) return res.status(404).json({ error: 'یافت نشد' });
  const b = req.body || {};
  if (typeof b.api_key === 'string' && b.api_key.trim()) {
    if (b.api_key.length > 500) return res.status(400).json({ error: 'کلید نامعتبر است' });
    await db.q("UPDATE providers SET api_key_enc=$1,key_hint=$3,status='unknown',last_error=NULL WHERE id=$2", [encrypt(b.api_key.trim()), p.id, b.api_key.trim().slice(-4)]);
    await log(req, 'provider.key_set', { id: p.id }); // خود کلید هرگز ثبت نمی‌شود
  }
  if (typeof b.enabled === 'boolean') await db.q('UPDATE providers SET enabled=$1 WHERE id=$2', [b.enabled, p.id]);
  if (typeof b.base_url === 'string' && /^https:\/\/[^\s]+$/.test(b.base_url)) await db.q('UPDATE providers SET base_url=$1 WHERE id=$2', [b.base_url.replace(/\/+$/, ''), p.id]);
  await log(req, 'provider.update', { id: p.id });
  res.json({ ok: true });
}));
r.delete('/providers/:id/key', ah(async (req, res) => {
  await db.q("UPDATE providers SET api_key_enc=NULL,enabled=false,status='unknown' WHERE id=$1", [req.params.id]);
  await log(req, 'provider.key_delete', { id: req.params.id });
  res.json({ ok: true });
}));
async function withKey(req, res) {
  const p = await db.one('SELECT * FROM providers WHERE id=$1', [req.params.id]);
  if (!p) { res.status(404).json({ error: 'یافت نشد' }); return null; }
  if (!p.api_key_enc) { res.status(400).json({ error: 'ابتدا API Key را ثبت کنید' }); return null; }
  return { p, key: decrypt(p.api_key_enc) };
}
r.post('/providers/:id/test', ah(async (req, res) => {
  const x = await withKey(req, res); if (!x) return;
  try {
    await P.testConnection(x.p, x.key);
    await db.q("UPDATE providers SET status='ok',last_error=NULL,enabled=true WHERE id=$1", [x.p.id]); // اتصال موفق = ارائه‌دهنده فعال
    res.json({ ok: true });
  } catch (e) {
    await db.q("UPDATE providers SET status='error',last_error=$1 WHERE id=$2", [e.message.slice(0, 300), x.p.id]);
    await db.q('INSERT INTO api_errors(provider_id,message) VALUES($1,$2)', [x.p.id, e.message.slice(0, 500)]);
    res.status(502).json({ error: e.message });
  }
}));
r.post('/providers/:id/sync', ah(async (req, res) => { // دریافت فهرست مدل‌ها از API واقعی
  const x = await withKey(req, res); if (!x) return;
  try {
    const list = await P.listModels(x.p, x.key);
    for (const m of list) {
      await db.q(`INSERT INTO models(provider_id,model_id,label,kind,roles,is_free,enabled) VALUES($1,$2,$2,$3,$4,$5,true)
        ON CONFLICT(provider_id,model_id) DO UPDATE SET roles=CASE WHEN models.roles='{}' THEN EXCLUDED.roles ELSE models.roles END`, [x.p.id, m.id, m.kind, R.autoRoles(m.kind, m.id), R.guessFree(m.id)]);
    }
    await db.q('UPDATE providers SET enabled=true WHERE id=$1', [x.p.id]);
    await ensureDefaults();
    await log(req, 'provider.sync', { id: x.p.id, count: list.length });
    res.json({ ok: true, count: list.length, note: x.p.kind === 'replicate' ? 'Replicate فهرست عمومی ندارد؛ مدل‌ها را به شکل owner/name دستی اضافه کنید' : '' });
  } catch (e) { await db.q('INSERT INTO api_errors(provider_id,message) VALUES($1,$2)', [x.p.id, e.message.slice(0, 500)]); res.status(502).json({ error: e.message }); }
}));
r.post('/providers/:id/enable-models', ah(async (req, res) => { // فعال‌سازی همه مدل‌های این ارائه‌دهنده
  const x = await db.one('SELECT id FROM providers WHERE id=$1', [req.params.id]);
  if (!x) return res.status(404).json({ error: 'یافت نشد' });
  await db.q('UPDATE models SET enabled=true WHERE provider_id=$1', [x.id]);
  await db.q('UPDATE providers SET enabled=true WHERE id=$1', [x.id]);
  await ensureDefaults();
  await log(req, 'provider.enable_models', { id: x.id });
  res.json({ ok: true });
}));
r.get('/models', ah(async (req, res) => {
  res.json({ models: (await db.q('SELECT m.*,p.name AS provider,p.key_hint FROM models m JOIN providers p ON p.id=m.provider_id ORDER BY p.name,m.kind,m.model_id')).rows });
}));
r.post('/models', ah(async (req, res) => {
  const b = req.body || {};
  const mid = str(b.model_id, 2, 120), label = str(b.label, 1, 80) || mid;
  if (!mid || KINDS.indexOf(b.kind) < 0 || !(await db.one('SELECT 1 FROM providers WHERE id=$1', [b.provider_id]))) return res.status(400).json({ error: 'اطلاعات مدل نامعتبر است' });
  await db.q('INSERT INTO models(provider_id,model_id,label,kind,roles,is_free,enabled) VALUES($1,$2,$3,$4,$5,$6,true) ON CONFLICT DO NOTHING', [b.provider_id, mid, label, b.kind, R.autoRoles(b.kind, mid), R.guessFree(mid)]);
  await ensureDefaults();
  await log(req, 'model.create', { provider: b.provider_id, model: mid });
  res.json({ ok: true });
}));
r.put('/models/:id', ah(async (req, res) => {
  const id = int(req.params.id), m = id && await db.one('SELECT * FROM models WHERE id=$1', [id]);
  if (!m) return res.status(404).json({ error: 'یافت نشد' });
  const b = req.body || {};
  if (typeof b.label === 'string' && b.label.trim()) await db.q('UPDATE models SET label=$1 WHERE id=$2', [b.label.trim().slice(0, 80), id]);
  if (KINDS.indexOf(b.kind) > -1) await db.q('UPDATE models SET kind=$1 WHERE id=$2', [b.kind, id]);
  if (typeof b.enabled === 'boolean') await db.q('UPDATE models SET enabled=$1 WHERE id=$2', [b.enabled, id]);
  if (Array.isArray(b.roles)) await db.q('UPDATE models SET roles=$1 WHERE id=$2', [b.roles.filter((x) => R.ALLOWED.indexOf(x) > -1), id]);
  if (typeof b.is_free === 'boolean') await db.q('UPDATE models SET is_free=$1 WHERE id=$2', [b.is_free, id]);
  if (b.is_default === true) {
    const k = (await db.one('SELECT kind FROM models WHERE id=$1', [id])).kind;
    await db.q('UPDATE models SET is_default=(id=$1) WHERE kind=$2', [id, k]);
  }
  await log(req, 'model.update', { id });
  res.json({ ok: true });
}));
r.delete('/models/:id', ah(async (req, res) => {
  const id = int(req.params.id);
  if (id) await db.q('DELETE FROM models WHERE id=$1', [id]);
  await log(req, 'model.delete', { id });
  res.json({ ok: true });
}));

// ---- تنظیمات و گزارش‌ها ----
r.get('/settings', ah(async (req, res) => res.json({ app: await db.setting('app', {}), limits: await db.setting('limits', {}) })));
r.put('/settings', ah(async (req, res) => {
  const b = req.body || {};
  if (b.app) {
    const color = /^#[0-9a-fA-F]{6}$/.test(b.app.color) ? b.app.color : '#6c5cff';
    const logo = typeof b.app.logo === 'string' && (b.app.logo === '' || /^https:\/\//.test(b.app.logo)) ? b.app.logo.slice(0, 300) : '';
    const v = { name: str(b.app.name, 1, 40) || 'کوکو', logo, color, notice: String(b.app.notice || '').slice(0, 300) };
    await db.q("INSERT INTO settings(key,value) VALUES('app',$1) ON CONFLICT(key) DO UPDATE SET value=$1", [v]);
  }
  if (b.limits) {
    const d = int(b.limits.daily);
    if (!d) return res.status(400).json({ error: 'سقف روزانه باید عدد مثبت باشد' });
    await db.q("INSERT INTO settings(key,value) VALUES('limits',$1) ON CONFLICT(key) DO UPDATE SET value=$1", [{ daily: d, require_subscription: b.limits.require_subscription !== false }]);
  }
  await log(req, 'settings.update', {});
  res.json({ ok: true });
}));
r.get('/logs', ah(async (req, res) => {
  const a = await db.q('SELECT actor,action,detail,created_at FROM audit_log ORDER BY id DESC LIMIT 100');
  const e = await db.q('SELECT provider_id,message,created_at FROM api_errors ORDER BY id DESC LIMIT 100');
  res.json({ audit: a.rows, errors: e.rows });
}));
// ---- منابع آموزشی (ویدئو/پادکست): فقط لینک؛ فایلی روی سرور ذخیره نمی‌شود ----
const HTTPS = /^https:\/\/[^\s]{4,480}$/;
r.get('/resources', ah(async (req, res) => res.json({ resources: (await db.q('SELECT id,section,grade,kind,title,url,(download_url IS NOT NULL) AS has_download FROM resources ORDER BY id DESC LIMIT 300')).rows })));
r.post('/resources', ah(async (req, res) => {
  const b = req.body || {};
  const s = SECTIONS[b.section], title = str(b.title, 2, 120);
  const grade = b.grade ? String(b.grade) : null;
  if (!s || !title || ['video', 'podcast'].indexOf(b.kind) < 0 || !HTTPS.test(String(b.url || ''))) return res.status(400).json({ error: 'بخش، عنوان، نوع و لینک https لازم است' });
  if (grade && s.grades.indexOf(grade) < 0) return res.status(400).json({ error: 'پایه با این بخش سازگار نیست' });
  const dl = b.download_url ? String(b.download_url) : null;
  if (dl && !HTTPS.test(dl)) return res.status(400).json({ error: 'لینک دانلود باید https باشد' });
  await db.q('INSERT INTO resources(section,grade,kind,title,url,download_url) VALUES($1,$2,$3,$4,$5,$6)', [b.section, grade, b.kind, title, b.url, dl]);
  await log(req, 'resource.create', { title });
  res.json({ ok: true });
}));
r.delete('/resources/:id', ah(async (req, res) => {
  const id = int(req.params.id);
  if (id) await db.q('DELETE FROM resources WHERE id=$1', [id]);
  await log(req, 'resource.delete', { id });
  res.json({ ok: true });
}));
module.exports = r;
