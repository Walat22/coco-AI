const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
pool.on('error', (e) => console.error('PG error:', e.message));
module.exports = {
  pool,
  q: (text, params) => pool.query(text, params),
  one: async (text, params) => (await pool.query(text, params)).rows[0] || null,
  async setting(key, fallback) {
    const r = await pool.query('SELECT value FROM settings WHERE key=$1', [key]);
    return r.rows[0] ? r.rows[0].value : fallback;
  },
  audit: (actor, action, detail) =>
    pool.query('INSERT INTO audit_log(actor,action,detail) VALUES($1,$2,$3)', [actor, action, detail || {}]).catch(() => {})
};
