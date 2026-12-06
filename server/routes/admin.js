const express = require('express');
const db = require('../db');
const A = require('../auth');
const P = require('../providers');
const { encrypt, decrypt } = require('../crypto');
const R = require('../roles');
const V = require('../verify');
const WG = require('../wallgold');
const push = require('../push');
const { ah, int, str } = require('../util');
const { SECTIONS } = require('../edu');
const r = express.Router();
r.use(A.requireAuth, A.requireAdmin); // کنترل نقش در سرور؛ فقط ایمیل ADMIN_EMAIL بعد از ورود واقعی گوگل
const log = (req, action, detail) => db.audit(req.user.email, action, detail);
const KINDS = ['text', 'image', 'audio', 'video'];
// اگر برای نوعی مدل پیش‌فرض فعال نبود، یکی را پیش‌فرض می‌کند
const ensureDefaults = () => db.q(`UPDATE models SET is_default=true WHERE id IN (
  SELECT DISTINCT ON (kind) id FROM models WHERE enabled AND status='ok' AND kind NOT IN (SELECT kind FROM models WHERE is_default AND enabled AND status='ok') ORDER BY kind, id)`);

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
  return { name, code, days, price, features, active: b.active !== false, sku: b.sku ? String(b.sku).slice(0, 100) : null };
}
r.get('/plans', ah(async (req, res) => res.json({ plans: (await db.q('SELECT * FROM plans ORDER BY sort,id')).rows })));
r.post('/plans', ah(async (req, res) => {
  const p = planBody(req.body || {});
  if (!p || !p.code || !/^[a-z0-9_-]+$/.test(p.code)) return res.status(400).json({ error: 'نام، کد انگلیسی، مدت و قیمت (عدد صحیح) لازم است' });
  try {
    const row = await db.one('INSERT INTO plans(code,name,days,price,features,active,sku,sort) VALUES($1,$2,$3,$4,$5,$6,$7,(SELECT coalesce(max(sort),0)+1 FROM plans)) RETURNING *', [p.code, p.name, p.days, p.price, p.features, p.active, p.sku]);
    await log(req, 'plan.create', { code: p.code });
    res.json({ plan: row });
  } catch (e) { if (e.code === '23505') return res.status(409).json({ error: 'این کد قبلاً وجود دارد' }); throw e; }
}));
r.put('/plans/:id', ah(async (req, res) => {
  const id = int(req.params.id), p = planBody(req.body || {});
  if (!id || !p) return res.status(400).json({ error: 'اطلاعات پلن نامعتبر است' });
  await db.q('UPDATE plans SET name=$1,days=$2,price=$3,features=$4,active=$5,sku=$7 WHERE id=$6', [p.name, p.days, p.price, p.features, p.active, id, p.sku]);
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
    V.autoSetup(p.id).catch(() => {}); // اتصال، دریافت مدل‌ها و اعتبارسنجی خودکار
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
      await db.q(`INSERT INTO models(provider_id,model_id,label,kind,roles,is_free,enabled,status) VALUES($1,$2,$2,$3,$4,$5,false,'unverified')
        ON CONFLICT(provider_id,model_id) DO UPDATE SET roles=CASE WHEN models.roles='{}' THEN EXCLUDED.roles ELSE models.roles END`, [x.p.id, m.id, m.kind, R.autoRoles(m.kind, m.id), R.guessFree(m.id)]);
    }
    if (x.p.kind !== 'replicate') V.startVerify(x.p, x.key, false, false); // اعتبارسنجی واقعی؛ فقط مدل‌های سالم فعال می‌شوند
    await log(req, 'provider.sync', { id: x.p.id, count: list.length });
    res.json({ ok: true, count: list.length, verifying: x.p.kind !== 'replicate', note: x.p.kind === 'replicate' ? 'Replicate فهرست عمومی ندارد؛ مدل‌ها را به شکل owner/name دستی اضافه کنید' : '' });
  } catch (e) { await db.q('INSERT INTO api_errors(provider_id,message) VALUES($1,$2)', [x.p.id, e.message.slice(0, 500)]); res.status(502).json({ error: e.message }); }
}));
r.post('/providers/:id/verify', ah(async (req, res) => {
  const x = await withKey(req, res); if (!x) return;
  const job = V.startVerify(x.p, x.key, req.body && req.body.images === true, req.body && req.body.retry === true);
  await log(req, 'provider.verify', { id: x.p.id });
  res.json({ ok: true, job });
}));
r.get('/providers/:id/verify-status', ah(async (req, res) => res.json({ job: V.JOBS[req.params.id] || { running: false } })));
r.post('/models/auto-tier', ah(async (req, res) => { const o = await V.autoTier(false); await log(req, 'models.auto_tier', o); res.json({ ok: true, free: o.free }); }));
r.post('/models/:id/test', ah(async (req, res) => {
  const id = int(req.params.id);
  const m = id && await db.one('SELECT m.id,m.model_id,m.kind,m.roles,p.id AS pid,p.kind AS pkind,p.base_url,p.api_key_enc FROM models m JOIN providers p ON p.id=m.provider_id WHERE m.id=$1', [id]);
  if (!m || !m.api_key_enc) return res.status(400).json({ error: 'مدل یا کلید یافت نشد' });
  try {
    await P.testModel({ id: m.pid, kind: m.pkind, base_url: m.base_url }, decrypt(m.api_key_enc), m.kind, m.model_id, m.roles);
    await db.q("UPDATE models SET status='ok',enabled=true,last_error=NULL WHERE id=$1", [id]);
    res.json({ ok: true });
  } catch (e) {
    if (e.skipped) return res.status(400).json({ error: e.message });
    if (e.quota) await db.q("UPDATE models SET status='nocredit',enabled=false,last_error=$1 WHERE id=$2", [String(e.message).slice(0, 200), id]);
    else if ([429, 402, 401].indexOf(e.status) < 0) await db.q("UPDATE models SET status='failed',enabled=false,last_error=$1 WHERE id=$2", [String(e.raw || e.message).slice(0, 300), id]);
    await db.q('INSERT INTO api_errors(provider_id,message) VALUES($1,$2)', [m.pid, String(e.raw || e.message).slice(0, 500)]);
    res.status(502).json({ error: e.message });
  }
}));
r.post('/providers/replicate/recommended', ah(async (req, res) => { // مدل‌های پیشنهادی Replicate (تأییدنشده؛ ابتدا آزمایش یا فعال‌سازی کنید)
  const L = [['black-forest-labs/flux-schnell', 'image', null], ['jaaari/kokoro-82m', 'audio', 'text'], ['meta/musicgen', 'audio', null], ['minimax/video-01', 'video', null], ['bytedance/seedance-1-lite', 'video', null], ['wan-video/wan-2.2-t2v-fast', 'video', null]];
  for (const m of L) await db.q("INSERT INTO models(provider_id,model_id,label,kind,roles,is_free,enabled,status,txt_field) VALUES('replicate',$1,$1,$2,$3,false,false,'unverified',$4) ON CONFLICT DO NOTHING", [m[0], m[1], R.autoRoles(m[1], m[0]), m[2]]);
  await log(req, 'replicate.recommended', {});
  res.json({ ok: true, count: L.length });
}));
r.get('/models', ah(async (req, res) => {
  res.json({ models: (await db.q('SELECT m.*,p.name AS provider,p.key_hint FROM models m JOIN providers p ON p.id=m.provider_id ORDER BY p.name,m.kind,m.model_id')).rows });
}));
r.post('/models', ah(async (req, res) => {
  const b = req.body || {};
  const mid = str(b.model_id, 2, 120), label = str(b.label, 1, 80) || mid;
  if (!mid || KINDS.indexOf(b.kind) < 0 || !(await db.one('SELECT 1 FROM providers WHERE id=$1', [b.provider_id]))) return res.status(400).json({ error: 'اطلاعات مدل نامعتبر است' });
  await db.q('INSERT INTO models(provider_id,model_id,label,kind,roles,is_free,enabled,status) VALUES($1,$2,$3,$4,$5,$6,true,\'ok\') ON CONFLICT DO NOTHING', [b.provider_id, mid, label, b.kind, R.autoRoles(b.kind, mid), R.guessFree(mid)]);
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
  if (typeof b.img_field === 'string') await db.q('UPDATE models SET img_field=$1 WHERE id=$2', [/^[a-z_]{1,40}$/.test(b.img_field) ? b.img_field : null, id]);
  if (typeof b.txt_field === 'string') await db.q('UPDATE models SET txt_field=$1 WHERE id=$2', [/^[a-z_]{1,40}$/.test(b.txt_field) ? b.txt_field : null, id]);
  if (b.status === 'ok' || b.status === 'unverified') await db.q('UPDATE models SET status=$1 WHERE id=$2', [b.status, id]);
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
    const v = { name: str(b.app.name, 1, 40) || 'کوکو', logo, color, notice: String(b.app.notice || '').slice(0, 300), theme: /^(auto|none|[a-z_]{2,20})$/.test(String(b.app.theme)) ? b.app.theme : 'auto', themes_on: Array.isArray(b.app.themes_on) ? b.app.themes_on.filter((x) => /^[a-z_]{2,20}$/.test(String(x))).slice(0, 40) : null };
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
  if (!s || !title || ['video', 'podcast', 'pdf'].indexOf(b.kind) < 0 || !HTTPS.test(String(b.url || ''))) return res.status(400).json({ error: 'بخش، عنوان، نوع و لینک https لازم است' });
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
// ---- درگاه‌های پرداخت (کلیدها رمزنگاری‌شده؛ هرگز به مرورگر برنمی‌گردند) ----
async function gwCfg(id) { const g = await db.one('SELECT enabled,config_enc FROM gateways WHERE id=$1', [id]); let c = {}; try { if (g && g.config_enc) c = JSON.parse(decrypt(g.config_enc)); } catch (e) {} return { g, c }; }
r.get('/gateways', ah(async (req, res) => {
  const rows = (await db.q('SELECT id,name,enabled FROM gateways ORDER BY id')).rows, out = [];
  for (const x of rows) { const { c } = await gwCfg(x.id); out.push({ id: x.id, name: x.name, enabled: x.enabled, package: c.package || '', rsa_public: c.rsa_public || '', has_secret: !!(c.merchant_id || c.token) }); }
  res.json({ gateways: out });
}));
r.put('/gateways/:id', ah(async (req, res) => {
  const { g, c } = await gwCfg(req.params.id);
  if (!g) return res.status(404).json({ error: 'درگاه یافت نشد' });
  const b = req.body || {};
  if (g.id === 'zarinpal' && typeof b.merchant_id === 'string' && b.merchant_id.trim()) c.merchant_id = b.merchant_id.trim().slice(0, 60);
  if (g.id === 'myket') {
    if (typeof b.package === 'string' && /^[A-Za-z0-9_.]{3,100}$/.test(b.package.trim())) c.package = b.package.trim();
    if (typeof b.token === 'string' && b.token.trim()) c.token = b.token.trim().slice(0, 200);
    if (typeof b.rsa_public === 'string' && /^[A-Za-z0-9+/=]{100,800}$/.test(b.rsa_public.trim())) c.rsa_public = b.rsa_public.trim();
  }
  await db.q('UPDATE gateways SET config_enc=$1,enabled=$2 WHERE id=$3', [encrypt(JSON.stringify(c)), typeof b.enabled === 'boolean' ? b.enabled : g.enabled, g.id]);
  await log(req, 'gateway.update', { id: g.id });
  res.json({ ok: true });
}));
// ---- جستجوی اینترنت/ویدیو برای هوش مصنوعی ----
r.get('/search', ah(async (req, res) => { const c = await db.setting('search', {}); res.json({ provider: c.provider || '', has_key: !!c.key_enc, has_yt: !!c.yt_key_enc }); }));
r.put('/search', ah(async (req, res) => {
  const b = req.body || {}, c = await db.setting('search', {});
  if (['', 'tavily', 'brave'].indexOf(b.provider || '') > -1) c.provider = b.provider || '';
  if (typeof b.key === 'string' && b.key.trim()) c.key_enc = encrypt(b.key.trim().slice(0, 200));
  if (typeof b.yt_key === 'string' && b.yt_key.trim()) c.yt_key_enc = encrypt(b.yt_key.trim().slice(0, 200));
  await db.q("INSERT INTO settings(key,value) VALUES('search',$1) ON CONFLICT(key) DO UPDATE SET value=$1", [c]);
  await log(req, 'search.update', {});
  res.json({ ok: true });
}));
// ---- طلا (وال‌گلد): کلید، موجودی، ثبت سفارش از حساب خود توسعه‌دهنده ----
const goldErr = (res, e) => res.status(502).json({ error: (e && e.message) || 'خطای وال‌گلد' });
r.get('/gold', ah(async (req, res) => {
  const key = await WG.getKey();
  if (!key) return res.json({ configured: false });
  try { const b = await WG.call('/api/v1/account/balances', {}, key); res.json({ configured: true, balances: b.result || [] }); }
  catch (e) { res.json({ configured: true, error: e.message }); }
}));
r.put('/gold', ah(async (req, res) => {
  const k = str(req.body && req.body.key, 10, 2000);
  if (!k) return res.status(400).json({ error: 'کلید (توکن) معتبر وارد کنید' });
  await WG.setKey(k); await log(req, 'gold.key_set', {});
  res.json({ ok: true });
}));
r.post('/gold/order', ah(async (req, res) => {
  const b = req.body || {}, key = await WG.getKey();
  if (!key) return res.status(400).json({ error: 'ابتدا کلید وال‌گلد را ثبت کنید' });
  if (WG.SYMBOLS.indexOf(b.symbol) < 0 || ['buy', 'sell'].indexOf(b.side) < 0 || !/^\d{1,5}(\.\d{1,3})?$/.test(String(b.amount)) || Number(b.amount) <= 0) return res.status(400).json({ error: 'نماد، سمت یا مقدار نامعتبر است' });
  try {
    await WG.call('/api/v1/account/price?symbol=' + b.symbol + '&side=' + b.side, {}, key); // قیمت باید قبل از ثبت سفارش گرفته شود (ttl ۳۰ ثانیه)
    const o = await WG.call('/api/v1/account/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbol: b.symbol, side: b.side, orderAmount: String(b.amount), clientId: 'coco-' + Date.now() }) }, key);
    await log(req, 'gold.order', { symbol: b.symbol, side: b.side, amount: b.amount });
    res.json({ ok: true, result: o.result || o });
  } catch (e) { goldErr(res, e); }
}));
r.get('/gold/orders', ah(async (req, res) => {
  const key = await WG.getKey();
  if (!key) return res.json({ orders: [] });
  try { const o = await WG.call('/api/v1/account/orders', {}, key); res.json({ orders: Array.isArray(o.result) ? o.result.slice(0, 30) : (o.result && o.result.items) || [] }); }
  catch (e) { goldErr(res, e); }
}));
// ---- پشتیبانی و اعلان‌ها ----
r.get('/tickets', ah(async (req, res) => res.json({ tickets: (await db.q('SELECT t.id,t.subject,t.body,t.reply,t.status,t.created_at,u.email FROM tickets t JOIN users u ON u.id=t.user_id ORDER BY (t.status=\'open\') DESC, t.id DESC LIMIT 100')).rows })));
r.put('/tickets/:id', ah(async (req, res) => {
  const id = int(req.params.id), t = id && await db.one('SELECT * FROM tickets WHERE id=$1', [id]);
  if (!t) return res.status(404).json({ error: 'یافت نشد' });
  const reply = str(req.body && req.body.reply, 1, 3000);
  if (reply) {
    await db.q("UPDATE tickets SET reply=$1,status='answered',replied_at=now() WHERE id=$2", [reply, id]);
    await db.q('INSERT INTO notifications(user_id,title,body) VALUES($1,$2,$3)', [t.user_id, 'پاسخ پشتیبانی', reply.slice(0, 300)]);
    push.send(t.user_id, { title: 'پاسخ پشتیبانی', body: reply.slice(0, 120), url: '/' }).catch(() => {});
  }
  if (req.body && req.body.status === 'closed') await db.q("UPDATE tickets SET status='closed' WHERE id=$1", [id]);
  await log(req, 'ticket.update', { id });
  res.json({ ok: true });
}));
r.get('/notifications', ah(async (req, res) => {
  const items = (await db.q('SELECT id,title,body,created_at FROM notifications WHERE user_id IS NULL ORDER BY id DESC LIMIT 30')).rows;
  res.json({ items, push: push.enabled(), subs: Number((await db.one('SELECT count(*) c FROM push_subs')).c) });
}));
r.post('/notifications', ah(async (req, res) => {
  const title = str(req.body && req.body.title, 2, 80), body = str(req.body && req.body.body, 2, 500);
  if (!title || !body) return res.status(400).json({ error: 'عنوان و متن اطلاعیه لازم است' });
  await db.q('INSERT INTO notifications(user_id,title,body) VALUES(NULL,$1,$2)', [title, body]);
  let p = { sent: 0, failed: 0, skipped: true };
  if (req.body.push !== false) p = await push.send(null, { title, body, url: '/' });
  await log(req, 'notification.send', { title, sent: p.sent });
  res.json({ ok: true, push: p });
}));
module.exports = r;
