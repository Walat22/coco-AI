// نرخ مرجع ارزهای جهانی ECB و رمزارزهای CoinGecko؛ نرخ‌های داخلی طلا/ارز تا تأمین منبع معتبر غیرفعال‌اند
const express = require('express');
const rateLimit = require('express-rate-limit');
const A = require('../auth');
const { http } = require('../providers');
const { ah } = require('../util');
const r = express.Router();
const lim = rateLimit({ windowMs: 60000, max: 90, keyGenerator: (req) => (req.user ? 'u' + req.user.id : req.ip), standardHeaders: true, legacyHeaders: false, message: { error: 'درخواست زیاد است؛ کمی بعد تلاش کنید' } });
const cache = new Map();
async function cached(key, ttl, fn) {
  const c = cache.get(key);
  if (c && Date.now() - c.t < ttl) return c.v;
  const v = await fn();
  cache.set(key, { t: Date.now(), v });
  if (cache.size > 300) cache.clear();
  return v;
}
const down = (a, n) => { if (!Array.isArray(a) || !a.length) return []; const step = Math.max(1, Math.floor(a.length / n)); const o = []; for (let i = 0; i < a.length; i += step) o.push(a[i]); return o; };
const NAMES = { EUR: 'یورو', GBP: 'پوند انگلیس', JPY: 'ین ژاپن', TRY: 'لیر ترکیه', CNY: 'یوان چین', AUD: 'دلار استرالیا', CAD: 'دلار کانادا', CHF: 'فرانک سوئیس', INR: 'روپیه هند', AED: 'درهم امارات', SAR: 'ریال عربستان', QAR: 'ریال قطر', KWD: 'دینار کویت', IQD: 'دینار عراق', AFN: 'افغانی', PKR: 'روپیه پاکستان', EGP: 'پوند مصر', RUB: 'روبل روسیه', KRW: 'وون کره', SEK: 'کرون سوئد', NOK: 'کرون نروژ', DKK: 'کرون دانمارک', PLN: 'زلوتی لهستان', CZK: 'کرون چک', HUF: 'فورینت مجارستان', RON: 'لئوی رومانی', BGN: 'لف بلغارستان', BRL: 'رئال برزیل', MXN: 'پزوی مکزیک', ZAR: 'رند آفریقای جنوبی', SGD: 'دلار سنگاپور', HKD: 'دلار هنگ‌کنگ', NZD: 'دلار نیوزیلند', THB: 'بات تایلند', IDR: 'روپیه اندونزی', MYR: 'رینگیت مالزی', PHP: 'پزوی فیلیپین', ISK: 'کرون ایسلند' };
const day = (d) => d.toISOString().slice(0, 10);

// نرخ بازار آزاد تومان از منابع غیررسمی حذف شده است.
// تا زمان اتصال منبع مورد تأیید (بانک مرکزی/سامانه سنا)، نرخ داخلی منتشر نمی‌شود.
r.get('/fx/usd-toman', A.requireAuth, lim, (req, res) => res.status(503).json({
  error: 'نرخ بازار داخلی فعلاً نمایش داده نمی‌شود؛ منبع رسمی و قابل‌تأیید هنوز پیکربندی نشده است.',
  source: null,
  updated_at: null
}));

// ---- ارز دیجیتال (CoinGecko، قیمت به دلار) ----
r.get('/fx/crypto', A.requireAuth, lim, ah(async (req, res) => {
  const v = await cached('cg:list', 60000, async () => {
    const j = await (await http('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=30&page=1&sparkline=true&price_change_percentage=24h', { headers: { Accept: 'application/json' } }, 15000)).json();
    return j.map((c) => ({ id: c.id, symbol: String(c.symbol).toUpperCase(), name: c.name, price: c.current_price, change: c.price_change_percentage_24h, high: c.high_24h, low: c.low_24h, spark: down(c.sparkline_in_7d && c.sparkline_in_7d.price, 28), updated_at: c.last_updated || null, img: /^https:\/\//.test(c.image || '') ? c.image : '' }));
  });
  res.json({ coins: v, at: Date.now(), source: 'CoinGecko', source_url: 'https://www.coingecko.com/' , currency: 'USD' });
}));
r.get('/fx/crypto/:id', A.requireAuth, lim, ah(async (req, res) => {
  const id = String(req.params.id), days = ['1', '7', '30'].indexOf(String(req.query.days)) > -1 ? String(req.query.days) : '1';
  if (!/^[a-z0-9-]{1,60}$/.test(id)) return res.status(400).json({ error: 'نامعتبر' });
  const v = await cached('cg:' + id + ':' + days, 120000, async () => {
    const j = await (await http('https://api.coingecko.com/api/v3/coins/' + id + '/market_chart?vs_currency=usd&days=' + days, { headers: { Accept: 'application/json' } }, 15000)).json();
    return down(j.prices, 120).map((p) => [p[0], p[1]]);
  });
  res.json({ points: v });
}));

// ارزهای جهانی: داده خام منتشرشده ECB از مسیر provider اختصاصی Frankfurter؛ USD cross-rate از EUR مرجع مشتق می‌شود.
r.get('/fx/world', A.requireAuth, lim, ah(async (req, res) => {
  const v = await cached('fx:world:ecb', 600000, async () => {
    const end = new Date(), start = new Date(Date.now() - 9 * 864e5);
    const url = 'https://api.frankfurter.dev/v2/providers/ecb/rates?from=' + day(start) + '&to=' + day(end) + '&base=USD';
    const rows = await (await http(url, { headers: { Accept: 'application/json' } }, 15000)).json();
    if (!Array.isArray(rows) || !rows.length) throw new Error('نرخ مرجع ECB در دسترس نیست');
    const dates = Array.from(new Set(rows.map((x) => x.date))).sort();
    const lastDate = dates[dates.length - 1], prevDate = dates[dates.length - 2];
    const last = {}, prev = {};
    rows.forEach((x) => {
      if (x.date === lastDate && Number(x.rate) > 0) last[x.quote] = Number(x.rate);
      if (x.date === prevDate && Number(x.rate) > 0) prev[x.quote] = Number(x.rate);
    });
    const out = Object.keys(last).filter((c) => c !== 'USD').map((c) => ({
      code: c, name: NAMES[c] || c, price: 1 / last[c],
      change: prev[c] ? (prev[c] / last[c] - 1) * 100 : null, chart: true
    }));
    return { rates: out, date: lastDate || null };
  });
  res.json({
    rates: v.rates, rate_date: v.date,
    source: 'European Central Bank (ECB), cross-rates via Frankfurter',
    source_url: 'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html',
    base: 'USD', currency: 'USD', at: Date.now(),
    note: 'نرخ‌های متقاطع USD از نرخ‌های مرجع EUR بانک مرکزی اروپا محاسبه شده‌اند؛ نرخ بازار ایران نیستند.'
  });
}));
r.get('/fx/world/:code', A.requireAuth, lim, ah(async (req, res) => {
  const code = String(req.params.code).toUpperCase(), days = req.query.days === '7' ? 7 : 30;
  if (!/^[A-Z]{3}$/.test(code)) return res.status(400).json({ error: 'نامعتبر' });
  const v = await cached('fx:ecb:' + code + ':' + days, 600000, async () => {
    const from = day(new Date(Date.now() - days * 864e5)), to = day(new Date());
    const url = 'https://api.frankfurter.dev/v2/providers/ecb/rates?from=' + from + '&to=' + to + '&base=USD&quotes=' + encodeURIComponent(code);
    const rows = await (await http(url, {}, 15000)).json();
    if (!Array.isArray(rows)) throw new Error('نمودار نرخ مرجع ECB در دسترس نیست');
    return rows.filter((x) => x.quote === code && Number(x.rate) > 0).map((x) => [Date.parse(x.date), 1 / Number(x.rate)]);
  });
  res.json({ points: v, source: 'ECB via Frankfurter', note: v.length ? '' : 'نمودار این ارز در دسترس نیست' });
}));

// قیمت طلا و سکه از وال‌گلد منبع رسمی بانک مرکزی/سنا نیست؛ تا تأمین منبع معتبر، قیمت منتشر نمی‌شود.
r.get('/gold/markets', A.requireAuth, lim, (req, res) => res.status(503).json({
  error: 'قیمت طلا و سکه موقتاً غیرفعال است؛ منبع رسمی و قابل‌تأیید هنوز متصل نشده است.',
  source: null,
  updated_at: null
}));
r.get('/gold/history', A.requireAuth, lim, (req, res) => res.status(503).json({
  error: 'نمودار قیمت تا اتصال منبع رسمی در دسترس نیست.',
  source: null,
  updated_at: null
}));
r.startPoller = function () { /* عمداً غیرفعال: جلوگیری از ذخیره و نمایش قیمت منبع تأییدنشده */ };
r.get('/gold/wallet', A.requireAuth, (req, res) => res.json({ gold: 0, silver: 0, note: 'خرید و فروش کاربران هنوز فعال نیست.' }));


module.exports = r;
