require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');

const need = ['DATABASE_URL', 'GOOGLE_CLIENT_ID', 'SESSION_SECRET', 'ENC_KEY', 'APP_URL', 'ADMIN_EMAIL'];
const miss = need.filter((k) => !process.env[k]);
if (miss.length) { console.error('متغیرهای محیطی تنظیم نشده‌اند: ' + miss.join(', ') + ' (فایل .env.example را ببینید)'); process.exit(1); }
if (!process.env.GOOGLE_CLIENT_SECRET) console.warn('هشدار: GOOGLE_CLIENT_SECRET تنظیم نشده؛ ورود با دکمه Google کار نخواهد کرد.');
if (process.env.SESSION_SECRET.length < 32) { console.error('SESSION_SECRET باید حداقل ۳۲ نویسه باشد'); process.exit(1); }

const db = require('./db');
const A = require('./auth');
const { PRESETS } = require('./providers');
const push = require('./push');
const V = require('./verify');
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      mediaSrc: ["'self'", 'blob:', 'data:', 'https:'],
      connectSrc: ["'self'"],
      frameSrc: ["'self'", 'https://www.youtube-nocookie.com', 'https://www.aparat.com', 'https://open.spotify.com'],
      objectSrc: ["'none'"], baseUri: ["'self'"], formAction: ["'self'"]
    }
  },
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  crossOriginEmbedderPolicy: false
}));
app.use(cookieParser());
const smallJson = express.json({ limit: '1mb' }), bigJson = express.json({ limit: '28mb' });
app.use((req, res, next) => (/^\/api\/(chat|audio\/)/.test(req.path) || req.path === '/api/media/start' || req.path === '/api/msgr/send' ? bigJson : smallJson)(req, res, next));
app.use('/api', rateLimit({ windowMs: 15 * 60000, max: 600, skip: (q) => q.path.startsWith('/msgr/'), standardHeaders: true, legacyHeaders: false, message: { error: 'درخواست زیاد؛ بعداً تلاش کنید' } }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60000, max: 40, message: { error: 'تلاش‌های ورود زیاد است' } }));
app.use('/api', A.originCheck, A.loadUser);
app.use('/api', require('./routes/auth'));
const msgr = require('./routes/msgr');
app.use('/api', msgr.aiGate);
app.use('/api', msgr);
app.use('/api', require('./routes/user'));
app.use('/api', require('./routes/edu'));
app.use('/api', require('./routes/support'));
const fin = require('./routes/fin');
app.use('/api', fin);
app.use('/api', require('./routes/ai'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api', (req, res) => res.status(404).json({ error: 'مسیر یافت نشد' }));
// فایل‌های رابط کاربری همیشه با ETag بازبینی می‌شوند تا بعد از هر استقرار، نسخه جدید دیده شود
app.get('/join/:code', (req, res) => res.redirect('/?join=' + encodeURIComponent(req.params.code)));
app.get('/developer-panel.html', (req, res, next) => {
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.tailwindcss.com https://unpkg.com; script-src-attr 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; font-src 'self' https://cdn.jsdelivr.net; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'");
  next();
});
app.get('/messenger.html', (req, res, next) => {
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.tailwindcss.com https://unpkg.com; script-src-attr 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'self'");
  next();
});
app.use(express.static(path.join(__dirname, '..', 'public'), { setHeaders: (res, p) => { res.setHeader('Cache-Control', /\.(png|ico)$/.test(p) ? 'public, max-age=86400' : 'no-cache'); } }));
app.use((err, req, res, next) => { // eslint-disable-line
  console.error(err);
  if (res.headersSent) return res.end();
  res.status(500).json({ error: 'خطای داخلی سرور' });
});

(async () => {
  try {
    // مهاجرت خودکار دیتابیس (ایمن و تکرارپذیر): دیگر نیازی به اجرای دستی npm run migrate نیست
    await db.q(fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8'));
    for (const id of Object.keys(PRESETS)) {
      const p = PRESETS[id];
      await db.q('INSERT INTO providers(id,name,kind,base_url) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING', [id, p.name, p.kind, p.base]);
    }
  } catch (e) { console.error('دیتابیس آماده نیست یا مهاجرت ناموفق بود:', e.message); process.exit(1); }
  try { await push.init(); } catch (e) { console.warn('راه‌اندازی اعلان Push ناموفق بود:', e.message); }
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log('کوکو روی پورت ' + port + ' اجرا شد'));
  // اعتبارسنجی خودکار مدل‌های جدید/بدون اعتبار: ۲۰ ثانیه بعد از شروع و هر ۶ ساعت
  fin.startPoller();
  setTimeout(() => V.autoVerifyAll().catch(() => {}), 20000);
  setInterval(() => V.autoVerifyAll().catch(() => {}), 6 * 3600e3);
})();
