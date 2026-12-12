const express = require('express');
const path = require('path');
const { Readable } = require('stream');
const rateLimit = require('express-rate-limit');
const db = require('../db');
const A = require('../auth');
const P = require('../providers');
const W = require('../web');
const E = require('../edu');
const { decrypt } = require('../crypto');
const { ah, int, str } = require('../util');
const r = express.Router();
const lim = (max) => rateLimit({ windowMs: 60000, max, keyGenerator: (req) => String(req.user ? 'u' + req.user.id : req.ip), standardHeaders: true, legacyHeaders: false, message: { error: 'تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید' } });

// ---- سبک پاسخ‌دهی: فارسی روان، بدون علامت‌های Markdown، کامل و منظم ----
const STYLE = [
  'نام تو «کوکو» (Coco) است؛ دستیار هوش مصنوعی فارسی‌زبان این اپلیکیشن. اگر درباره نامت پرسیدند، خودت را کوکو معرفی کن.',
  'قوانین نگارش (بسیار مهم):',
  '- فقط به فارسی روان و استاندارد بنویس، با لحن مؤدب و صمیمی. جمله‌ها را کامل کن و وسط جمله یا توضیح متوقف نشو.',
  '- کلمه یا حرف انگلیسی، عربی، چینی یا روسی را در متن فارسی قاطی نکن؛ فقط اصطلاح فنی را در پرانتز بنویس.',
  '- بی‌دلیل عذرخواهی نکن. اگر کاربر ایرادی گرفت، کوتاه و محترمانه آن را اصلاح کن و پاسخ درست را بده؛ عبارت «عذر می‌خواهم» را تکرار نکن.',
  '- از Markdown و علامت‌های * # _ > | و --- استفاده نکن. برای فهرست در ابتدای هر خط «۱.» «۲.» یا «- » بنویس و برای تیتر یک خط کوتاه همراه با دونقطه. بین بخش‌ها یک خط خالی بگذار.',
  '- فرمول و محاسبه را با نویسه‌های ساده بنویس (مثل x² ، √ ، ÷ ، × ، =) و هر مرحله را در یک خط. از LaTeX و علامت $ یا \\ استفاده نکن.',
  '- فقط برای کد برنامه‌نویسی از سه بک‌تیک (```) استفاده کن.',
  '- اگر نتایج جستجوی اینترنت در اختیارت نیست، ادعا نکن که به اینترنت دسترسی داری.',
  'نمایش رسانه در چت (فقط وقتی واقعاً به یادگیری یا توضیح کمک می‌کند):',
  '- تصویر آموزشی: در یک خط جدا بنویس [[تصویر: عبارت جستجوی انگلیسی]] (حداکثر ۲ تصویر در هر پاسخ؛ مثلاً [[تصویر: human heart anatomy diagram]]).',
  '- ویدیو، پادکست یا جزوه: فقط از فهرست «منابع آماده» (اگر در پایین آمده) و با همان شناسه، در یک خط جدا بنویس [[ویدیو: 12]] یا [[پادکست: 5]] یا [[پی‌دی‌اف: 3]]. هرگز آدرس یا شناسه از خودت نساز.',
  '- ویدیوی اینترنتی: فقط از «ویدیوهای یافت‌شده» (اگر آمده) و با همان کد، مثلاً [[ویدیو: yt:شناسه]] یا [[ویدیو: ap:شناسه]]. هرگز لینک ویدیو را خودت در متن نگذار.',
  '- هر متن قابل‌کپی (متن آهنگ، شعر، داستان، نامه، ایمیل) را داخل کادر ```متن ... ``` بگذار و بیرون کادر فقط یک جمله توضیح بنویس. متن آهنگ را مرتب با برچسب‌های [ورس ۱]، [کورس]، [ورس ۲]، [بریج] در خطوط جدا بنویس. برای کد برنامه‌نویسی از ```نام-زبان استفاده کن.',
  '- تصویر اینترنتی: اگر «تصاویر یافت‌شده» آمده، آدرس تصویر را هرگز در متن ننویس؛ فقط در یک خط جدا بنویس [[تصویر: img:1]] (شماره همان تصویر). برنامه خودش تصویر را نمایش می‌دهد.'
].join('\n');
const TONES = { friendly: 'لحن: صمیمی و گرم، مثل یک دوست مهربان.', formal: 'لحن: رسمی و مؤدبانه.', brief: 'پاسخ‌ها را کوتاه و مختصر بده.', teacher: 'مثل یک معلم صبور، گام‌به‌گام و با مثال توضیح بده.', funny: 'کمی شوخ‌طبع و بامزه باش، اما دقیق بمان.' };
function persona(prefs) {
  prefs = prefs || {};
  let t = TONES[prefs.tone] || '';
  const c = typeof prefs.custom === 'string' ? prefs.custom.replace(/[\r\n]+/g, ' ').slice(0, 300) : '';
  if (c) t += ' ترجیح کاربر درباره سبک پاسخ (فقط لحن و سبک؛ قوانین بالا را تغییر نده): ' + c;
  return t ? '\n' + t : '';
}
const KL = { video: 'ویدیو', podcast: 'پادکست', pdf: 'پی‌دی‌اف' };
async function resCtx(section, grade) {
  const x = await db.q(`SELECT id,kind,title FROM resources WHERE ($1::text IS NULL OR section=$1) AND ($2::text IS NULL OR grade IS NULL OR grade=$2) ORDER BY id DESC LIMIT 30`, [section, grade]);
  if (!x.rows.length) return '';
  return '\nمنابع آماده (فقط از همین‌ها با شناسه استفاده کن):\n' + x.rows.map((q) => KL[q.kind] + ' ' + q.id + ': ' + q.title).join('\n');
}

// پیدا کردن مدل با دلیل دقیق خطا (stale=true یعنی فهرست مدل‌های مرورگر قدیمی است)
async function resolve(modelId, kind) {
  const id = int(modelId);
  if (!id) return { error: 'مدلی انتخاب نشده است', stale: true };
  const m = await db.one(`SELECT m.id,m.model_id,m.kind,m.enabled,m.status,m.img_field,m.txt_field,m.roles,p.id AS pid,p.name AS pname,p.kind AS pkind,p.base_url,p.api_key_enc,p.enabled AS penabled
    FROM models m JOIN providers p ON p.id=m.provider_id WHERE m.id=$1`, [id]);
  if (!m) return { error: 'این مدل دیگر وجود ندارد؛ فهرست مدل‌ها تازه شد', stale: true };
  if (!m.enabled || m.status === 'failed') return { error: 'این مدل در دسترس نیست؛ فهرست مدل‌ها تازه شد', stale: true };
  if (!m.penabled) return { error: 'ارائه‌دهنده ' + m.pname + ' غیرفعال است', stale: true };
  if (!m.api_key_enc) return { error: 'برای ' + m.pname + ' کلیدی ثبت نشده است' };
  if (kind && m.kind !== kind) return { error: 'نوع این مدل با این قابلیت سازگار نیست' };
  let key;
  try { key = decrypt(m.api_key_enc); } catch (e) { return { error: 'کلید ذخیره‌شده قابل خواندن نیست؛ توسعه‌دهنده باید دوباره ثبتش کند' }; }
  return { id: m.id, p: { id: m.pid, kind: m.pkind, base_url: m.base_url }, model: m.model_id, key, mkind: m.kind, imgField: m.img_field, txtField: m.txt_field, roles: m.roles };
}
// انتخاب خودکار: بهترین مدل فعال و تأییدشده برای کاربرد (chat / teach / code ...)
async function pickModel(role) {
  return db.one(`SELECT m.id FROM models m JOIN providers p ON p.id=m.provider_id
    WHERE m.enabled AND m.status='ok' AND p.enabled AND p.api_key_enc IS NOT NULL AND $1=ANY(m.roles) ORDER BY m.is_default DESC, m.id LIMIT 1`, [role]);
}
async function access(user) {
  if (user.is_admin) return null;
  const lim_ = await db.setting('limits', { daily: 50 });
  // دسترسی اشتراکی حذف شده است؛ سقف روزانه و Rate Limit برای کنترل سوءاستفاده حفظ می‌شوند.
  const u = await db.one('SELECT count FROM usage WHERE user_id=$1 AND day=current_date', [user.id]);
  if (u && u.count >= lim_.daily) return { code: 429, msg: 'سقف مصرف روزانه شما تمام شده است' };
  await db.q('INSERT INTO usage(user_id,day,count) VALUES($1,current_date,1) ON CONFLICT(user_id,day) DO UPDATE SET count=usage.count+1', [user.id]);
  return null;
}
const logErr = (pid, e) => db.q('INSERT INTO api_errors(provider_id,message) VALUES($1,$2)', [pid, String(e.raw || e.message).slice(0, 500)]).catch(() => {});
// مدلی که واقعاً وجود ندارد/کار نمی‌کند خودکار از دسترس خارج می‌شود (خطای اعتبار و محدودیت نرخ شامل نمی‌شود)
async function maybeFail(m, e) {
  if (e && e.quota) { await db.q("UPDATE models SET status='nocredit',enabled=false,last_error=$1 WHERE provider_id=$2 AND status='ok'", [String(e.message).slice(0, 200), m.p.id]).catch(() => {}); return; }
  if (e && (e.status === 404 || (e.status === 400 && /model|does not exist|not supported|not found|unsupported/i.test(e.raw || '')))) {
    await db.q("UPDATE models SET status='failed',enabled=false,last_error=$1 WHERE id=$2", [String(e.raw || e.message).slice(0, 300), m.id]).catch(() => {});
  }
}

r.get('/models', A.requireAuth, ah(async (req, res) => {
  const m = await db.q(`SELECT m.id,m.label,m.kind,m.is_default,m.roles,p.name AS provider,p.key_hint,p.kind AS pkind FROM models m JOIN providers p ON p.id=m.provider_id
    WHERE m.enabled AND m.status='ok' AND p.enabled AND p.api_key_enc IS NOT NULL ORDER BY m.is_default DESC, p.name, m.label`);
  res.json({ models: m.rows });
}));

r.post('/chat', A.requireAuth, lim(30), ah(async (req, res) => {
  const b = req.body || {};
  const content = str(b.content, 1, 20000);
  if (!content) return res.status(400).json({ error: 'پیام خالی است' });
  let chat = null;
  const cid = int(b.chat_id);
  if (cid) {
    chat = await db.one('SELECT id,section,grade FROM chats WHERE id=$1 AND user_id=$2', [cid, req.user.id]);
    if (!chat) return res.status(404).json({ error: 'گفت‌وگو یافت نشد' });
  }
  let section = chat ? chat.section : null, grade = chat ? chat.grade : null;
  if (!chat && b.ctx && b.ctx.section) {
    const sc = E.SECTIONS[b.ctx.section];
    if (!sc) return res.status(400).json({ error: 'بخش آموزشی نامعتبر است' });
    section = b.ctx.section;
    grade = sc.grades.indexOf(b.ctx.grade) > -1 ? b.ctx.grade : null;
    if (sc.grades.length && !grade) return res.status(400).json({ error: 'پایه را انتخاب کنید' });
  }
  const atts = [];
  if (b.attachments !== undefined) {
    if (!Array.isArray(b.attachments) || b.attachments.length > 3) return res.status(400).json({ error: 'حداکثر ۳ پیوست مجاز است' });
    let totalBytes = 0;
    const sniff = (buf, declared) => {
      if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
      if (buf.length >= 8 && buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'image/png';
      if (buf.length >= 6 && ['GIF87a','GIF89a'].includes(buf.subarray(0,6).toString('ascii'))) return 'image/gif';
      if (buf.length >= 12 && buf.toString('ascii',0,4)==='RIFF' && buf.toString('ascii',8,12)==='WEBP') return 'image/webp';
      if (buf.length >= 5 && buf.toString('ascii',0,5)==='%PDF-') return 'application/pdf';
      if (buf.length >= 12 && buf.toString('ascii',4,8)==='ftyp') return declared === 'audio/mp4' ? 'audio/mp4' : 'video/mp4';
      if (buf.length >= 4 && buf.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3]))) return declared === 'audio/webm' ? 'audio/webm' : 'video/webm';
      if (buf.length >= 12 && buf.toString('ascii',0,4)==='RIFF' && buf.toString('ascii',8,12)==='WAVE') return 'audio/wav';
      if (buf.length >= 4 && buf.toString('ascii',0,4)==='OggS') return 'audio/ogg';
      if (buf.length >= 4 && buf.toString('ascii',0,4)==='fLaC') return 'audio/flac';
      if (buf.length >= 3 && buf.toString('ascii',0,3)==='ID3') return 'audio/mpeg';
      if (buf.length >= 2 && buf[0]===0xff && (buf[1]&0xe0)===0xe0) return 'audio/mpeg';
      return '';
    };
    for (const a of b.attachments) {
      const mm = /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/i.exec(String(a && a.data || ''));
      if (!mm) return res.status(400).json({ error: 'ساختار پیوست نامعتبر است' });
      const buf = Buffer.from(mm[2].replace(/\s/g,''), 'base64');
      if (!buf.length || buf.length > 6 * 1024 * 1024) return res.status(413).json({ error: 'حجم هر فایل حداکثر ۶ مگابایت است' });
      totalBytes += buf.length;
      if (totalBytes > 8 * 1024 * 1024) return res.status(413).json({ error: 'مجموع حجم پیوست‌ها حداکثر ۸ مگابایت است' });
      const mime = sniff(buf, mm[1].toLowerCase());
      if (!mime || mime !== mm[1].toLowerCase()) return res.status(415).json({ error: 'نوع واقعی فایل با نوع اعلام‌شده سازگار نیست یا پشتیبانی نمی‌شود' });
      const kind = mime.startsWith('image/') ? 'image' : mime === 'application/pdf' ? 'pdf' : mime.startsWith('video/') ? 'video' : 'audio';
      const name = path.basename(String(a.name || 'file').replace(/[\\/\x00-\x1f]/g, '_')).slice(0, 100) || 'file';
      atts.push({ kind, mime, b64: buf.toString('base64'), buffer: buf, size: buf.length, name, dataUrl: 'data:' + mime + ';base64,' + buf.toString('base64') });
    }
  }
  const hasImg = atts.some((a) => a.kind === 'image'), hasPdf = atts.some((a) => a.kind === 'pdf');
  const hasAudioVideo = atts.some((a) => a.kind === 'audio' || a.kind === 'video');
  let mid = int(b.model_id);
  if (!mid) {
    const pm = (await pickModel(hasImg ? 'vision' : hasPdf ? 'pdf' : section ? 'teach' : 'chat')) || (section ? await pickModel('chat') : null);
    if (!pm) return res.status(400).json({ error: 'برای این بخش هنوز مدلی فعال نشده است' });
    mid = pm.id;
  }
  const m = await resolve(mid, 'text');
  if (m.error) return res.status(400).json({ error: m.error, refresh: !!m.stale });
  if (hasImg && (m.roles || []).indexOf('vision') < 0) return res.status(400).json({ error: 'این مدل تصویر را نمی‌پذیرد؛ مدلی با برچسب «بینایی» انتخاب کنید' });
  if (hasPdf && !(m.p.kind === 'anthropic' || m.p.kind === 'gemini' || (m.p.id === 'openai' && (m.roles || []).indexOf('pdf') > -1))) return res.status(400).json({ error: 'این مدل فایل PDF را نمی‌پذیرد (Claude، Gemini یا OpenAI را انتخاب کنید)' });
  const deny = await access(req.user);
  if (deny) return res.status(deny.code).json({ error: deny.msg });
  let chatId;
  if (chat) chatId = chat.id;
  else chatId = (await db.one('INSERT INTO chats(user_id,title,section,grade) VALUES($1,$2,$3,$4) RETURNING id', [req.user.id, (section ? E.SECTIONS[section].name + ' · ' : '') + content.slice(0, 40), section, grade])).id;
  const from = int(b.edit_from);
  if (from) await db.q('DELETE FROM messages WHERE chat_id=$1 AND id>=$2', [chatId, from]);
  const saved = await db.transaction(async (tx) => {
    const um = await tx.one("INSERT INTO messages(chat_id,role,content) VALUES($1,'user',$2) RETURNING id", [chatId, atts.length ? content + '\n[پیوست: ' + atts.map((a) => a.name).join('، ') + ']' : content]);
    const mediaMeta = [];
    for (const a of atts) {
      const f = await tx.one('INSERT INTO media_files(user_id,message_id,filename,mime,size_bytes,data) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',
        [req.user.id, um.id, a.name, a.mime, a.size, a.buffer]);
      mediaMeta.push({ id: Number(f.id), name: a.name, mime: a.mime, kind: a.kind, size: a.size });
    }
    if (mediaMeta.length) await tx.q('UPDATE messages SET attachments=$1 WHERE id=$2', [JSON.stringify(mediaMeta), um.id]);
    return { um, mediaMeta };
  });
  const um = saved.um, mediaMeta = saved.mediaMeta;
  const hist = (await db.q('SELECT role,content FROM (SELECT id,role,content FROM messages WHERE chat_id=$1 ORDER BY id DESC LIMIT 30) t ORDER BY id', [chatId])).rows;

  // زمینه: منابع آماده + (در صورت نیاز) جستجوی اینترنت و ویدیو
  let system = STYLE + persona(req.user.prefs) + (section ? E.teachPrompt(section, grade) : '') + (await resCtx(section, grade)) + (hasAudioVideo ? '\nفایل صوتی یا ویدیویی پیوست‌شده برای پخش و نگهداری در تاریخچه ذخیره شده است، اما در این مسیر به مدل چت ارسال نشده؛ این محدودیت را صادقانه به کاربر بگو.' : '');
  const sources = [], cands = [], imgs = [];
  const q = content.slice(0, 200);
  try {
    const wantImg = /عکس|تصویر|تصاویر|image|photo|picture/i.test(content);
    if (b.web === true || wantImg || /جستجو|آخرین|امروز|اخبار/.test(content)) {
      const wantVid0 = /ویدی|ویدئو|یوتیوب|youtube|آپارات|فیلم/i.test(content);
      const sr = await W.search(q, wantImg, wantVid0);
      const ws = sr && sr.results;
      const vc = W.videoCodes(((sr && sr.videos) || []).concat(ws || []));
      if (vc.length) { vc.slice(0, 5).forEach((x) => cands.push(x.code)); system += '\nویدیوهای یافت‌شده (فقط با [[ویدیو: کد]] نشان بده):\n' + vc.slice(0, 5).map((x) => x.code + ' — ' + (x.title || 'ویدیو')).join('\n'); }
      if (sr && sr.images && sr.images.length) {
        sr.images.forEach((x) => imgs.push(x));
        system += '\nتصاویر یافت‌شده (فقط با [[تصویر: img:شماره]] نشان بده):\n' + imgs.map((x, i) => 'img:' + (i + 1) + ' — ' + (x.title || 'تصویر')).join('\n');
      }
      if (ws && ws.length) {
        ws.forEach((x) => sources.push({ title: x.title, url: x.url }));
        system += '\nنتایج جستجوی اینترنت (تاریخ امروز: ' + new Date().toISOString().slice(0, 10) + '):\n' + ws.map((x, i) => (i + 1) + '. ' + x.title + ' — ' + x.snippet + ' — ' + x.url).join('\n') + '\nاز این نتایج برای پاسخ استفاده کن و در پایان با عبارت «منابع:» شماره‌های استفاده‌شده را بنویس.';
      }
    }
    if (/ویدی|ویدئو|یوتیوب|youtube|فیلم آموزشی/i.test(content)) {
      const yt = await W.ytSearch(q + (section ? ' آموزش' : ''));
      if (yt && yt.length) {
        yt.forEach((x) => { if (cands.indexOf('yt:' + x.id) < 0) cands.push('yt:' + x.id); });
        system += '\nویدیوهای یافت‌شده (فقط از همین‌ها):\n' + yt.map((x) => 'yt:' + x.id + ' — ' + x.title).join('\n');
      }
    }
  } catch (e) { await logErr('web', e); }

  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  const send = (o) => res.write('data: ' + JSON.stringify(o) + '\n\n');
  let closed = false;
  res.on('close', () => { closed = true; });
  send({ chat_id: chatId, user_msg_id: um.id, attachments: mediaMeta, cands, sources, images: imgs.map((x) => ({ url: x.url, title: x.title })) });
  let full = '';
  try {
    for await (const t of P.streamChat(m.p, m.key, m.model, hist, system, atts.filter((a) => a.kind === 'image' || a.kind === 'pdf'))) {
      if (closed) break;
      if (typeof t === 'object') { if (t.truncated) send({ truncated: true }); continue; }
      full += t; send({ t });
    }
  } catch (e) { await logErr(m.p.id, e); await maybeFail(m, e); send({ error: e.message }); }
  // فقط ویدیوهای یافت‌شده توسط خود سرور معتبرند؛ شناسه ساختگی از متن ذخیره‌شده حذف می‌شود
  full = full.replace(/\[\[\s*(?:ویدیو|ویدئو|video)\s*[:：]\s*((?:yt|ap):[\w-]{4,12})\s*\]\]/gi, function (mm, code) { return cands.indexOf(code) > -1 ? mm : ''; });
  // نشانه‌های تصویر به Markdown تبدیل می‌شود و تصویر غیرمعتبر (خارج از نتایج جستجو/ویکی‌مدیا) حذف می‌شود
  full = full.replace(/\[\[\s*(?:تصویر|image)\s*[:：]\s*img:(\d{1,2})\s*\]\]/gi, function (mm, n) { const x = imgs[+n - 1]; return x ? '![' + String(x.title || 'تصویر').replace(/[\[\]()]/g, '') + '](' + x.url + ')' : ''; })
    .replace(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/g, function (mm, u) { return imgs.some(function (i) { return i.url === u; }) || /^https:\/\/upload\.wikimedia\.org\//.test(u) ? mm : ''; });
  let aid = null;
  if (full) aid = (await db.one("INSERT INTO messages(chat_id,role,content,model) VALUES($1,'assistant',$2,$3) RETURNING id", [chatId, full, m.model])).id;
  send({ done: true, assistant_msg_id: aid });
  res.end();
}));

r.post('/image', A.requireAuth, lim(10), ah(async (req, res) => {
  const b = req.body || {};
  const prompt = str(b.prompt, 3, 4000);
  if (!prompt) return res.status(400).json({ error: 'توضیحات نامعتبر است' });
  const m = await resolve(b.model_id, 'image');
  if (m.error) return res.status(400).json({ error: m.error, refresh: !!m.stale });
  const ratio = ['1:1', '16:9', '9:16'].indexOf(b.ratio) > -1 ? b.ratio : '1:1';
  const deny = await access(req.user);
  if (deny) return res.status(deny.code).json({ error: deny.msg });
  try { res.json(await P.genImage(m.p, m.key, m.model, prompt, ratio)); }
  catch (e) { await logErr(m.p.id, e); await maybeFail(m, e); res.status(502).json({ error: e.message }); }
}));

// ویدئو/تصویر/صدا از طریق Replicate (کار ناهمگام)
const EXTRA = ['aspect_ratio', 'duration', 'resolution'];
r.post('/media/start', A.requireAuth, lim(10), ah(async (req, res) => {
  const b = req.body || {};
  const prompt = str(b.prompt, 3, 4000);
  const mid = int(b.model_id);
  const row = mid && await db.one('SELECT kind FROM models WHERE id=$1', [mid]);
  const m = row ? await resolve(mid, row.kind) : { error: 'مدل یافت نشد', stale: true };
  if (!prompt) return res.status(400).json({ error: 'توضیحات نامعتبر است' });
  if (m.error) return res.status(400).json({ error: m.error, refresh: !!m.stale });
  if (m.p.kind !== 'replicate') return res.status(400).json({ error: 'ویدئو فقط با مدل‌های Replicate پشتیبانی می‌شود' });
  const deny = await access(req.user);
  if (deny) return res.status(deny.code).json({ error: deny.msg });
  const input = {};
  input[m.txtField || 'prompt'] = prompt;
  EXTRA.forEach((k) => {
    const v = b.extra && b.extra[k];
    if (typeof v !== 'string' || v.length > 20) return;
    input[k] = k === 'duration' && /^\d+$/.test(v) ? Number(v) : v; // بیشتر مدل‌ها مدت را عدد می‌خواهند
  });
  if (b.extra && typeof b.extra.image === 'string' && /^data:image\/(png|jpe?g|webp);base64,/.test(b.extra.image) && b.extra.image.length < 3000000) input[m.imgField || 'image'] = b.extra.image;
  try { res.json(await P.replicateStart(m.p, m.key, m.model, input)); }
  catch (e) { await logErr(m.p.id, e); await maybeFail(m, e); res.status(502).json({ error: e.message }); }
}));
r.get('/media/status', A.requireAuth, ah(async (req, res) => {
  const mid = int(req.query.model_id), id = String(req.query.id || '');
  const row = mid && await db.one('SELECT kind FROM models WHERE id=$1', [mid]);
  const m = row ? await resolve(mid, row.kind) : { error: 'مدل یافت نشد' };
  if (m.error || !/^[a-z0-9]+$/i.test(id)) return res.status(400).json({ error: m.error || 'درخواست نامعتبر' });
  try { res.json(await P.replicateStatus(m.p, m.key, id)); }
  catch (e) { await logErr(m.p.id, e); res.status(502).json({ error: e.message }); }
}));
r.get('/media/fetch', A.requireAuth, ah(async (req, res) => {
  let u;
  try { u = new URL(String(req.query.url || '')); } catch (e) { return res.status(400).end(); }
  if (u.protocol !== 'https:' || !/(^|\.)replicate\.delivery$/.test(u.hostname)) return res.status(400).json({ error: 'آدرس مجاز نیست' });
  const up = await fetch(u.href);
  if (!up.ok) return res.status(502).end();
  res.set('Content-Type', up.headers.get('content-type') || 'application/octet-stream');
  Readable.fromWeb(up.body).pipe(res);
}));
// ---- صدا: متن به گفتار و گفتار به متن ----
r.post('/audio/tts', A.requireAuth, lim(15), ah(async (req, res) => {
  const text = str(req.body && req.body.text, 1, 2000);
  if (!text) return res.status(400).json({ error: 'متن را وارد کنید' });
  const m = await resolve(req.body.model_id, 'audio');
  if (m.error) return res.status(400).json({ error: m.error, refresh: !!m.stale });
  const deny = await access(req.user);
  if (deny) return res.status(deny.code).json({ error: deny.msg });
  try { res.json(await P.tts(m.p, m.key, m.model, text, typeof req.body.voice === 'string' && /^[a-z]{3,20}$/.test(req.body.voice) ? req.body.voice : undefined)); }
  catch (e) { await logErr(m.p.id, e); await maybeFail(m, e); res.status(502).json({ error: e.message }); }
}));
r.post('/audio/stt', A.requireAuth, lim(15), ah(async (req, res) => {
  const mm = /^data:(audio\/[\w.+-]+)(?:;[^,]*)?;base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body && req.body.audio || ''));
  if (!mm) return res.status(400).json({ error: 'فایل صوتی نامعتبر است' });
  const buf = Buffer.from(mm[2], 'base64');
  if (buf.length < 800 || buf.length > 4 * 1024 * 1024) return res.status(400).json({ error: 'حجم صدا نامعتبر است (حداکثر حدود ۲ دقیقه)' });
  const m = await resolve(req.body.model_id, 'audio');
  if (m.error) return res.status(400).json({ error: m.error, refresh: !!m.stale });
  const deny = await access(req.user);
  if (deny) return res.status(deny.code).json({ error: deny.msg });
  try { res.json(await P.stt(m.p, m.key, m.model, buf, mm[1], 'fa', req.body.fmt === 'srt' ? 'srt' : 'json')); }
  catch (e) { await logErr(m.p.id, e); await maybeFail(m, e); res.status(502).json({ error: e.message }); }
}));
// تصویر آموزشی برای نمایش داخل چت (Wikimedia Commons)
r.get('/edu/image', A.requireAuth, lim(40), ah(async (req, res) => {
  const q = str(String(req.query.q || ''), 2, 100);
  if (!q) return res.status(400).json({ error: 'عبارت نامعتبر' });
  try { const x = await W.commonsImage(q); res.json({ image: x }); }
  catch (e) { res.json({ image: null }); }
}));
module.exports = r;
