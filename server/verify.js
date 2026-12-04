// اعتبارسنجی واقعی مدل‌ها، تعیین خودکار رایگان/PRO و راه‌اندازی خودکار هر کلید
const db = require('./db');
const P = require('./providers');
const T = require('./tier');
const R = require('./roles');
const { decrypt } = require('./crypto');
const JOBS = {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function autoTier(fill) { // برای هر خدمت (کاربرد) ۲ مدل رایگان بر اساس امتیاز؛ بقیه PRO
  const ms = (await db.q("SELECT id,model_id,kind,roles,is_free FROM models WHERE enabled AND status='ok'")).rows;
  const groups = {};
  ms.forEach((m) => (m.roles && m.roles.length ? m.roles : [m.kind]).forEach((rl) => { (groups[rl] = groups[rl] || []).push(m); }));
  const free = new Set(fill ? ms.filter((m) => m.is_free).map((m) => m.id) : []);
  Object.keys(groups).forEach((rl) => {
    const g = groups[rl].slice().sort((a, b) => T.score(b.model_id) - T.score(a.model_id));
    let n = g.filter((m) => free.has(m.id)).length;
    for (const m of g) { if (n >= 2) break; if (!free.has(m.id)) { free.add(m.id); n++; } }
  });
  const ids = Array.from(free);
  if (fill) await db.q('UPDATE models SET is_free=true WHERE id=ANY($1::int[])', [ids]);
  else await db.q('UPDATE models SET is_free=(id=ANY($1::int[]))', [ids]);
  for (const kind of ['text', 'image', 'video', 'audio']) {
    const k = ms.filter((m) => m.kind === kind);
    if (!k.length) continue;
    if (fill && (await db.one("SELECT 1 FROM models WHERE kind=$1 AND is_default AND enabled AND status='ok'", [kind]))) continue;
    const pool = k.filter((m) => free.has(m.id));
    const best = (pool.length ? pool : k).slice().sort((a, b) => T.score(b.model_id) - T.score(a.model_id))[0];
    await db.q('UPDATE models SET is_default=(id=$1) WHERE kind=$2', [best.id, kind]);
  }
  return { free: ids.length };
}

// هر مدل واقعاً یک درخواست کوچک می‌گیرد. سالم → فعال، بدون اعتبار → پنهان تا شارژ، خراب → پنهان
function startVerify(p, key, withImages, retryFailed) {
  if (JOBS[p.id] && JOBS[p.id].running) return JOBS[p.id];
  const job = JOBS[p.id] = { running: true, total: 0, done: 0, ok: 0, failed: 0, skipped: 0, nocredit: 0, note: '' };
  (async () => {
    try {
      const imgOk = !!withImages || p.kind === 'cloudflare' || p.kind === 'pollinations';
      const st = retryFailed ? "('unverified','nocredit','failed')" : "('unverified','nocredit')";
      const tried = new Set();
      let stop = false;
      for (let round = 0; round < 8 && !stop; round++) {
        const ms = (await db.q(`SELECT id,model_id,kind,roles FROM models WHERE provider_id=$1 AND status IN ${st} AND (kind IN ('text','audio') OR ($2 AND kind='image')) ORDER BY id LIMIT 60`, [p.id, imgOk])).rows.filter((m) => !tried.has(m.id));
        if (!ms.length) break;
        job.total += ms.length; ms.forEach((m) => tried.add(m.id));
        let i = 0;
        const worker = async () => {
          while (i < ms.length && !stop) {
            const m = ms[i++];
            for (let attempt = 0; attempt < 2; attempt++) {
              try {
                await P.testModel(p, key, m.kind, m.model_id, m.roles);
                await db.q("UPDATE models SET status='ok',enabled=true,last_error=NULL WHERE id=$1", [m.id]); job.ok++;
              } catch (e) {
                if (e.skipped) { job.skipped++; }
                else if (e.quota) { await db.q("UPDATE models SET status='nocredit',enabled=false,last_error=$1 WHERE id=$2", [String(e.message).slice(0, 200), m.id]); job.nocredit++; job.note = e.message; }
                else if (e.status === 429 && attempt === 0) { await sleep(3500); continue; }
                else if (e.status === 429 || e.status === 401) { job.skipped++; job.note = e.message; if (e.status === 401) stop = true; }
                else { await db.q("UPDATE models SET status='failed',enabled=false,last_error=$1 WHERE id=$2", [String(e.raw || e.message).slice(0, 300), m.id]); job.failed++; }
              }
              break;
            }
            job.done++;
          }
        };
        await Promise.all([worker(), worker(), worker(), worker()]);
      }
      await db.q("UPDATE providers SET enabled=true WHERE id=$1 AND EXISTS (SELECT 1 FROM models WHERE provider_id=$1 AND status='ok')", [p.id]);
      await autoTier(true);
    } catch (e) { job.note = e.message; }
    job.running = false;
  })();
  return job;
}

// کلید ذخیره شد ← اتصال آزمایش می‌شود ← مدل‌ها دریافت می‌شوند ← اعتبارسنجی واقعی ← مدل‌های سالم خودکار فعال می‌شوند
async function autoSetup(pid) {
  const p = await db.one('SELECT * FROM providers WHERE id=$1', [pid]);
  if (!p || !p.api_key_enc) return;
  const key = decrypt(p.api_key_enc);
  try {
    await P.testConnection(p, key);
    await db.q("UPDATE providers SET status='ok',last_error=NULL,enabled=true WHERE id=$1", [pid]);
  } catch (e) {
    await db.q("UPDATE providers SET status='error',last_error=$1 WHERE id=$2", [String(e.message).slice(0, 300), pid]);
    await db.q('INSERT INTO api_errors(provider_id,message) VALUES($1,$2)', [pid, String(e.raw || e.message).slice(0, 500)]).catch(() => {});
    return;
  }
  try {
    for (const m of await P.listModels(p, key)) {
      await db.q(`INSERT INTO models(provider_id,model_id,label,kind,roles,is_free,enabled,status) VALUES($1,$2,$2,$3,$4,$5,false,'unverified')
        ON CONFLICT(provider_id,model_id) DO UPDATE SET roles=CASE WHEN models.roles='{}' THEN EXCLUDED.roles ELSE models.roles END`, [pid, m.id, m.kind, R.autoRoles(m.kind, m.id), R.guessFree(m.id)]);
    }
  } catch (e) { await db.q('UPDATE providers SET last_error=$1 WHERE id=$2', [String(e.message).slice(0, 300), pid]); }
  if (p.kind !== 'replicate') startVerify(p, key, false, false);
}
async function autoVerifyAll() { // برای مدل‌های جدید/بدون اعتبار هر چند ساعت یک بار
  const ps = (await db.q("SELECT * FROM providers WHERE api_key_enc IS NOT NULL AND kind<>'replicate'")).rows;
  for (const p of ps) { try { startVerify(p, decrypt(p.api_key_enc), false, false); } catch (e) { /* کلید نامعتبر */ } await sleep(2000); }
}
module.exports = { JOBS, autoTier, startVerify, autoSetup, autoVerifyAll };
