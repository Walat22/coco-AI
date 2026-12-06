// جستجوی اینترنت و ویدیو برای هوش مصنوعی (کلیدها را مدیر در پنل می‌گذارد؛ رمزنگاری‌شده ذخیره می‌شود)
const db = require('./db');
const { decrypt } = require('./crypto');
const { http } = require('./providers');
const strip = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const cfg = () => db.setting('search', {});
exports.cfg = cfg;
exports.webSearch = async function (q) {
  const c = await cfg();
  if (!c.provider || !c.key_enc) return null;
  const key = decrypt(c.key_enc);
  if (c.provider === 'tavily') {
    const j = await (await http('https://api.tavily.com/search', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ query: q, max_results: 5 }) }, 15000)).json();
    return (j.results || []).slice(0, 5).map((r) => ({ title: strip(r.title).slice(0, 120), url: r.url, snippet: strip(r.content).slice(0, 300) }));
  }
  if (c.provider === 'brave') {
    const j = await (await http('https://api.search.brave.com/res/v1/web/search?count=5&q=' + encodeURIComponent(q), { headers: { 'X-Subscription-Token': key, Accept: 'application/json' } }, 15000)).json();
    return ((j.web && j.web.results) || []).slice(0, 5).map((r) => ({ title: strip(r.title).slice(0, 120), url: r.url, snippet: strip(r.description).slice(0, 300) }));
  }
  return null;
};
// جستجوی وب + تصاویر مرتبط (Tavily یا Brave). فقط آدرس‌های https برگردانده می‌شود
exports.search = async function (q, wantImg, wantVid) {
  const c = await cfg();
  if (!c.provider || !c.key_enc) return null;
  const key = decrypt(c.key_enc), https = (u) => typeof u === 'string' && /^https:\/\/[^\s]{4,500}$/.test(u);
  let results = [], images = [], videos = [];
  if (c.provider === 'tavily') {
    const j = await (await http('https://api.tavily.com/search', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ query: q, max_results: 5, include_images: !!wantImg, include_image_descriptions: !!wantImg }) }, 20000)).json();
    results = (j.results || []).slice(0, 5).map((r) => ({ title: strip(r.title).slice(0, 120), url: r.url, snippet: strip(r.content).slice(0, 300) }));
    images = (j.images || []).map((x) => (typeof x === 'string' ? { url: x, title: '' } : { url: x.url, title: strip(x.description).slice(0, 100) })).filter((x) => https(x.url)).slice(0, 4);
  } else if (c.provider === 'brave') {
    const hd = { 'X-Subscription-Token': key, Accept: 'application/json' };
    const j = await (await http('https://api.search.brave.com/res/v1/web/search?count=5&q=' + encodeURIComponent(q), { headers: hd }, 15000)).json();
    results = ((j.web && j.web.results) || []).slice(0, 5).map((r) => ({ title: strip(r.title).slice(0, 120), url: r.url, snippet: strip(r.description).slice(0, 300) }));
    if (wantImg) {
      try {
        const ji = await (await http('https://api.search.brave.com/res/v1/images/search?count=4&safesearch=strict&q=' + encodeURIComponent(q), { headers: hd }, 15000)).json();
        images = (ji.results || []).map((x) => ({ url: (x.thumbnail && x.thumbnail.src) || (x.properties && x.properties.url), title: strip(x.title).slice(0, 100) })).filter((x) => https(x.url)).slice(0, 4);
      } catch (e) { /* تصویر اختیاری است */ }
    }
    if (wantVid) {
      try {
        const jv = await (await http('https://api.search.brave.com/res/v1/videos/search?count=5&safesearch=strict&q=' + encodeURIComponent(q), { headers: hd }, 15000)).json();
        videos = (jv.results || []).map((x) => ({ url: x.url, title: strip(x.title).slice(0, 100) }));
      } catch (e) { /* ویدیو اختیاری است */ }
    }
  }
  return { results, images, videos };
};
// ویدیوهای قابل نمایش (یوتیوب/آپارات) از میان آدرس‌ها: ['yt:ID' یا 'ap:HASH']
exports.videoCodes = function (items) {
  const out = [];
  (items || []).forEach((x) => {
    const u = typeof x === 'string' ? x : (x && x.url) || '', t = (x && x.title) || '';
    let m = /(?:youtube\.com\/watch\?(?:[^#]*&)?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{11})/.exec(u);
    if (m) { if (!out.some((o) => o.code === 'yt:' + m[1])) out.push({ code: 'yt:' + m[1], title: t }); return; }
    m = /aparat\.com\/v\/(\w{4,12})/.exec(u);
    if (m && !out.some((o) => o.code === 'ap:' + m[1])) out.push({ code: 'ap:' + m[1], title: t });
  });
  return out;
};
exports.ytSearch = async function (q) {
  const c = await cfg();
  if (!c.yt_key_enc) return null;
  const key = decrypt(c.yt_key_enc);
  const u = 'https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=5&safeSearch=strict&videoEmbeddable=true&relevanceLanguage=fa&q=' + encodeURIComponent(q) + '&key=' + encodeURIComponent(key);
  const j = await (await http(u, {}, 15000)).json();
  return (j.items || []).filter((i) => i.id && /^[\w-]{11}$/.test(i.id.videoId || '')).map((i) => ({ id: i.id.videoId, title: strip(i.snippet && i.snippet.title).slice(0, 120) }));
};
// تصویر آموزشی واقعی از Wikimedia Commons (مجوز آزاد، بدون نیاز به کلید)
const cache = new Map();
exports.commonsImage = async function (q) {
  const k = q.toLowerCase();
  if (cache.has(k)) return cache.get(k);
  const u = 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=800&format=json&gsrsearch=' + encodeURIComponent(q + ' filetype:bitmap');
  const j = await (await http(u, { headers: { 'User-Agent': 'CocoEdu/1.0 (educational app)' } }, 12000)).json();
  const pages = Object.values((j.query && j.query.pages) || {}).sort((a, b) => a.index - b.index);
  let out = null;
  for (const p of pages) {
    const ii = p.imageinfo && p.imageinfo[0];
    if (ii && /^image\/(jpeg|png|webp)$/.test(ii.mime) && ii.thumburl && /^https:\/\/upload\.wikimedia\.org\//.test(ii.thumburl)) {
      const m = ii.extmetadata || {};
      out = { url: ii.thumburl, title: strip(p.title).replace(/^File:/, '').slice(0, 100), page: ii.descriptionurl, license: strip(m.LicenseShortName && m.LicenseShortName.value), artist: strip(m.Artist && m.Artist.value).slice(0, 80) };
      break;
    }
  }
  if (cache.size > 300) cache.clear();
  cache.set(k, out);
  return out;
};
