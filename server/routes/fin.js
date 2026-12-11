// قیمت ارز دیجیتال و ارزهای جهانی (منابع عمومی بدون کلید) و طلا/نقره (وال‌گلد)
const express = require('express');
const rateLimit = require('express-rate-limit');
const db = require('../db');
const A = require('../auth');
const WG = require('../wallgold');
const { http } = require('../providers');
const { ah } = require('../util');
const r = express.Router();
const lim = rateLimit({ windowMs: 60000, max: 90, keyGenerator: (req) => (req.user ? 'u' + req.user.id : req.ip), standardHeaders: true, legacyHeaders: false, message: { error: 'درخواست زیاد است؛ کمی بعد تلاش کنید' } });
const cache = new Map();
async function cached(key, ttl, fn) { // اگر منبع خطا داد، آخرین نتیجه ذخیره‌شده برگردانده می‌شود
  const c = cache.get(key);
  if (c && Date.now() - c.t < ttl) return c.v;
  try { const v = await fn(); cache.set(key, { t: Date.now(), v }); if (cache.size > 300) cache.clear(); return v; }
  catch (e) { if (c) return c.v; throw e; }
}
const down = (a, n) => { if (!Array.isArray(a) || !a.length) return []; const step = Math.max(1, Math.floor(a.length / n)); const o = []; for (let i = 0; i < a.length; i += step) o.push(a[i]); return o; };
const NAMES = { EUR: 'یورو', GBP: 'پوند انگلیس', JPY: 'ین ژاپن', TRY: 'لیر ترکیه', CNY: 'یوان چین', AUD: 'دلار استرالیا', CAD: 'دلار کانادا', CHF: 'فرانک سوئیس', INR: 'روپیه هند', AED: 'درهم امارات', SAR: 'ریال عربستان', QAR: 'ریال قطر', KWD: 'دینار کویت', IQD: 'دینار عراق', AFN: 'افغانی', PKR: 'روپیه پاکستان', EGP: 'پوند مصر', RUB: 'روبل روسیه', KRW: 'وون کره', SEK: 'کرون سوئد', NOK: 'کرون نروژ', DKK: 'کرون دانمارک', PLN: 'زلوتی لهستان', CZK: 'کرون چک', HUF: 'فورینت مجارستان', RON: 'لئوی رومانی', BGN: 'لف بلغارستان', BRL: 'رئال برزیل', MXN: 'پزوی مکزیک', ZAR: 'رند آفریقای جنوبی', SGD: 'دلار سنگاپور', HKD: 'دلار هنگ‌کنگ', NZD: 'دلار نیوزیلند', THB: 'بات تایلند', IDR: 'روپیه اندونزی', MYR: 'رینگیت مالزی', PHP: 'پزوی فیلیپین', ISK: 'کرون ایسلند' };
const EXTRA = ['AED', 'SAR', 'QAR', 'KWD', 'IQD', 'AFN', 'PKR', 'EGP', 'RUB'];
const day = (d) => d.toISOString().slice(0, 10);

// ---- نرخ دلار آزاد به تومان ----
r.get('/fx/usd-toman', A.requireAuth, lim, ah(async (req, res) => {
  const rate = await cached('fx:usd-toman', 600000, async () => {
    const j = await (await http('https://nerkhara.com/api/v1/latest/usd.json',
      { headers: { Accept: 'application/json' } }, 15000)).json();
    const price = Number(String(j.item && j.item.price || '').replace(/,/g, ''));
    const unit = String(j.item && j.item.unit || '').toUpperCase();
    if (!Number.isFinite(price) || price <= 1000 || unit !== 'IRT')
      throw new Error('نرخ دلار یا واحد دریافتی معتبر نیست');
    return price;
  });
  res.json({ rate, unit: 'TOMAN', at: Date.now() });
}));


// ---- ارز دیجیتال (CoinGecko، قیمت به دلار) ----
r.get('/fx/crypto', A.requireAuth, lim, ah(async (req, res) => {
  const v = await cached('cg:list', 60000, async () => {
    const j = await (await http('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=30&page=1&sparkline=true&price_change_percentage=24h', { headers: { Accept: 'application/json' } }, 15000)).json();
    return j.map((c) => ({ id: c.id, symbol: String(c.symbol).toUpperCase(), name: c.name, price: c.current_price, change: c.price_change_percentage_24h, high: c.high_24h, low: c.low_24h, spark: down(c.sparkline_in_7d && c.sparkline_in_7d.price, 28), img: /^https:\/\//.test(c.image || '') ? c.image : '' }));
  });
  res.json({ coins: v, at: Date.now() });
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

// ---- ارزهای جهانی (Frankfurter/ECB + open.er-api؛ به‌روزرسانی روزانه، قیمت هر واحد به دلار) ----
r.get('/fx/world', A.requireAuth, lim, ah(async (req, res) => {
  const v = await cached('fx:world', 600000, async () => {
    const end = new Date(), start = new Date(Date.now() - 9 * 864e5);
    const fr = await (await http('https://api.frankfurter.app/' + day(start) + '..' + day(end) + '?from=USD', {}, 15000)).json();
    const dates = Object.keys(fr.rates || {}).sort(), last = fr.rates[dates[dates.length - 1]] || {}, prev = fr.rates[dates[dates.length - 2]] || {};
    const out = Object.keys(last).map((c) => ({ code: c, name: NAMES[c] || c, price: 1 / last[c], change: prev[c] ? (prev[c] / last[c] - 1) * 100 : null, chart: true }));
    try {
      const er = await (await http('https://open.er-api.com/v6/latest/USD', {}, 15000)).json();
      EXTRA.forEach((c) => { if (er.rates && er.rates[c] && !last[c]) out.push({ code: c, name: NAMES[c] || c, price: 1 / er.rates[c], change: null, chart: false }); });
    } catch (e) { /* فقط ارزهای اصلی */ }
    return out;
  });
  res.json({ rates: v, base: 'USD', at: Date.now() });
}));
r.get('/fx/world/:code', A.requireAuth, lim, ah(async (req, res) => {
  const code = String(req.params.code).toUpperCase(), days = req.query.days === '7' ? 7 : 30;
  if (!/^[A-Z]{3}$/.test(code)) return res.status(400).json({ error: 'نامعتبر' });
  const v = await cached('fx:' + code + ':' + days, 600000, async () => {
    const fr = await (await http('https://api.frankfurter.app/' + day(new Date(Date.now() - days * 864e5)) + '..' + day(new Date()) + '?from=USD&to=' + code, {}, 15000)).json();
    return Object.keys(fr.rates || {}).sort().map((d) => [Date.parse(d), 1 / fr.rates[d][code]]);
  }).catch(() => []);
  res.json({ points: v, note: v.length ? '' : 'نمودار این ارز در دسترس نیست' });
}));

// ---- طلا و نقره (وال‌گلد) ----
async function markets() {
  return cached('wg:m', 15000, async () => {
    const key = await WG.getKey();
    const j = await WG.call('/api/v1/markets', {}, key);
    return (j.result || []).map((m) => { const c = m.marketCap || {}; return { symbol: m.symbol, name: m.faBaseAsset || m.faName, last: +c.lastPrice || 0, change: c['24hChangePrice'] === undefined ? null : +c['24hChangePrice'], high: +c['24hHighPrice'] || 0, low: +c['24hLowPrice'] || 0, buy: m.buyStatus === 'enable', sell: m.sellStatus === 'enable', minQty: m.minQty }; });
  });
}
r.get('/gold/markets', A.requireAuth, lim, ah(async (req, res) => res.json({ markets: await markets(), at: Date.now() })));
r.get('/gold/history', A.requireAuth, lim, ah(async (req, res) => {
  const sym = String(req.query.symbol), h = { '1h': 1, '24h': 24, '7d': 168 }[req.query.range] || 24;
  if (WG.SYMBOLS.indexOf(sym) < 0) return res.status(400).json({ error: 'نماد نامعتبر' });
  const x = await db.q("SELECT (extract(epoch from ts)*1000)::bigint AS t, price FROM price_ticks WHERE symbol=$1 AND ts>now()-($2 || ' hours')::interval ORDER BY ts", [sym, String(h)]);
  res.json({ points: down(x.rows, 150).map((p) => [Number(p.t), Number(p.price)]) });
}));
// کیف پول: فعلاً موجودی داخلی وجود ندارد (خرید و فروش کاربران هنوز فعال نشده است)
r.get('/gold/wallet', A.requireAuth, (req, res) => res.json({ gold: 0, silver: 0, note: 'خرید و فروش کاربران هنوز فعال نیست.' }));

r.startPoller = function () {
  const tick = async () => {
    try {
      for (const m of await markets()) {
        if (!m.last) continue;
        const l = await db.one('SELECT price, ts FROM price_ticks WHERE symbol=$1 ORDER BY ts DESC LIMIT 1', [m.symbol]);
        if (!l || Number(l.price) !== m.last || Date.now() - new Date(l.ts).getTime() > 5 * 60000) await db.q('INSERT INTO price_ticks(symbol,price) VALUES($1,$2)', [m.symbol, m.last]);
      }
    } catch (e) { /* منبع در دسترس نیست؛ بار بعد */ }
  };
  setTimeout(tick, 8000); setInterval(tick, 60000);
  setInterval(() => db.q("DELETE FROM price_ticks WHERE ts<now()-interval '10 days'").catch(() => {}), 6 * 3600e3);
};
module.exports = r;
