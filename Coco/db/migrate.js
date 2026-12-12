require('dotenv').config();
const fs = require('fs'), path = require('path');
const { Pool } = require('pg');
(async () => {
  if (!process.env.DATABASE_URL) { console.error('DATABASE_URL تنظیم نشده است'); process.exit(1); }
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await pool.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
    console.log('دیتابیس با موفقیت آماده شد.');
  } catch (e) { console.error('خطا در migrate:', e.message); process.exitCode = 1; }
  await pool.end();
})();
