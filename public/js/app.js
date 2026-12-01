/* کوکو - منطق اپلیکیشن (اتصال به Backend). ES5 برای سازگاری بیشتر. */
var ME = null, SUB = null, CFG = {}, MODELS = [], CH = { id: null, busy: false, editFrom: null }, LAST = null;
I.sun = 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5';
I.moon = 'M20 14A8 8 0 0110 4a8 8 0 1010 10z';
I.chev = 'M6 9l6 6 6-6';
I.newc = 'M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z';
var PICK = {}, EDU = { on: false, section: null, grade: null }, EDS = [], RES = {}, EXT = null;
var RL = { chat: 'گفت‌وگو', teach: 'تدریس (استاد/معلم)', code: 'برنامه‌نویسی', image: 'تصویرسازی', video: 'ویدئو', audio: 'صوت' };

/* ---------- ابزارها ---------- */
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function api(m, u, b) {
  var o = { method: m, credentials: 'same-origin', headers: {} };
  if (b !== undefined) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(b); }
  return fetch(u, o).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var er = new Error(j.error || ('خطا ' + r.status)); er.refresh = j.refresh; throw er; } return j; });
  }, function () { throw new Error('اتصال به سرور برقرار نشد'); });
}
function fdate(d) { if (!d) return '—'; try { return new Date(d).toLocaleDateString('fa-IR'); } catch (e) { return String(d).slice(0, 10); } }
function fmoney(n) { try { return Number(n).toLocaleString('fa-IR') + ' تومان'; } catch (e) { return n + ' تومان'; } }
function modelsOf(k) { return MODELS.filter(function (m) { return m.kind === k; }); }
function badge(m) { return m.is_free ? '<span class="bd fr">رایگان</span>' : '<span class="bd pro">PRO</span>'; }
function roleFor(t) { if (/برنامه|کد/.test(t)) return 'code'; if (/آموزش|ریاضی/.test(t)) return 'teach'; return 'chat'; }
function mById(id) { var i; for (i = 0; i < MODELS.length; i++) if (MODELS[i].id === +id) return MODELS[i]; return null; }
function edsOf(id) { var i; for (i = 0; i < EDS.length; i++) if (EDS[i].id === id) return EDS[i]; return { name: '', grades: [] }; }
// انتخاب‌گر کوچک مدل؛ مدل پیش‌فرض بر اساس «کاربرد» خودکار انتخاب می‌شود
function mp(kind, id, role) {
  var a = modelsOf(kind), cur = PICK[id] && mById(PICK[id]);
  if (!a.length) { delete PICK[id]; return '<div class="mp off" id="' + id + '">مدلی فعال نیست</div>'; }
  if (!cur || cur.kind !== kind) {
    var c = role ? a.filter(function (m) { return (m.roles || []).indexOf(role) > -1; }) : a;
    if (!c.length) c = a;
    cur = c.filter(function (m) { return m.is_default; })[0] || c[0]; PICK[id] = cur.id;
  }
  return '<button class="mp" id="' + id + '" data-b data-c="#6c5cff" data-do="mpopen" data-kind="' + kind + '"><span class="mpn">' + esc(cur.label) + '</span>' + badge(cur) + ic('chev') + '</button>';
}
function getPick(id) { return PICK[id] ? String(PICK[id]) : ''; }
function openSheet(kind, pid) {
  var h = '<div class="sh-t">انتخاب مدل</div>';
  modelsOf(kind).forEach(function (m) {
    h += '<button class="sh-i' + (+getPick(pid) === m.id ? ' on' : '') + '" data-do="mppick" data-id="' + m.id + '" data-pid="' + pid + '"><span class="l1"><b>' + esc(m.label) + '</b>' + badge(m) + '</span><span class="l2">' + esc(m.provider) + ' · کلید ' + (m.key_hint ? '••••' + esc(m.key_hint) : '—') + '</span><span class="l3">' + (m.roles || []).map(function (r) { return '<i class="rl">' + esc(RL[r] || r) + '</i>'; }).join('') + '</span></button>';
  });
  $('sh').innerHTML = '<div class="sh-bg" data-do="shclose"></div><div class="sh-b">' + h + '</div>'; $('sh').className = 'open';
}
function copyText(t) {
  var done = function () { toast('کپی شد'); };
  var fb = function () { var x = document.createElement('textarea'); x.value = t; document.body.appendChild(x); x.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('کپی ممکن نشد'); } document.body.removeChild(x); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, fb); else fb();
}
function b64blob(b64, type) { var bin = atob(b64), n = bin.length, u = new Uint8Array(n), i; for (i = 0; i < n; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: type || 'image/png' }); }
function dl(blob, name) { var u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(u); }, 5000); }
function saveAs(blob, name) { // در صورت پشتیبانی مرورگر، محل ذخیره قابل انتخاب است
  if (window.showSaveFilePicker) {
    return window.showSaveFilePicker({ suggestedName: name }).then(function (h) { return h.createWritable(); })
      .then(function (w) { return w.write(blob).then(function () { return w.close(); }); })
      .catch(function (e) { if (e && e.name !== 'AbortError') dl(blob, name); });
  }
  dl(blob, name); return Promise.resolve();
}

/* ---------- IndexedDB: فایل‌ها فقط روی دستگاه کاربر ---------- */
function idb() { return new Promise(function (res, rej) { if (!window.indexedDB) return rej(new Error('IndexedDB پشتیبانی نمی‌شود')); var r = indexedDB.open('coco', 1); r.onupgradeneeded = function () { r.result.createObjectStore('files', { keyPath: 'id', autoIncrement: true }); }; r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); }
function idbTx(mode, fn) { return idb().then(function (d) { return new Promise(function (res, rej) { var t = d.transaction('files', mode), out = fn(t.objectStore('files')); t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); }; t.onerror = function () { rej(t.error); }; }); }); }
function idbPut(o) { return idbTx('readwrite', function (s) { s.add(o); }); }
function idbDel(id) { return idbTx('readwrite', function (s) { s.delete(id); }); }
function idbGet(id) { return idb().then(function (d) { return new Promise(function (res) { var q = d.transaction('files').objectStore('files').get(id); q.onsuccess = function () { res(q.result); }; }); }); }
function idbAll() { return idb().then(function (d) { return new Promise(function (res) { var a = [], c = d.transaction('files').objectStore('files').openCursor(); c.onsuccess = function () { var x = c.result; if (x) { a.push(x.value); x.continue(); } else res(a.reverse()); }; }); }); }

/* ---------- وضعیت ورود ---------- */
function loadModels(cb) { // فهرست مدل‌ها را هر بار از سرور می‌گیرد تا تغییرات مدیر فوراً دیده شود
  if (!ME) { MODELS = []; return cb(); }
  api('GET', '/api/models').then(function (m) { MODELS = m.models || []; }, function () { }).then(cb);
}
function refresh() {
  return api('GET', '/api/auth/me').then(function (j) {
    ME = j.user; SUB = j.subscription || null;
    if (!ME) { MODELS = []; return; }
    return api('GET', '/api/models').then(function (m) { MODELS = m.models || []; }, function () { MODELS = []; })
      .then(function () { return api('GET', '/api/edu/sections'); }).then(function (e) { EDS = e.sections || []; }, function () { EDS = []; });
  });
}
var GLOGO = '<svg viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
function afterLogin() { return refresh().then(function () { drawer(); home(); go(ME && ME.profile_done ? 'home' : 'acc'); }); }
function inWebView() { var u = navigator.userAgent; return /Android/.test(u) && (/; wv\)/.test(u) || /Version\/\d+\.\d+/.test(u)); }
// دکمه Google: داخل WebView/مرورگر داخلی، Chrome باز می‌شود و نتیجه با شناسه یک‌بارمصرف به برنامه برمی‌گردد
function googleLogin() {
  if (!inWebView()) { location.href = '/api/auth/google/start'; return; }
  api('POST', '/api/ext-login/start', {}).then(function (j) {
    var u = j.url, intent = 'intent://' + u.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(u) + ';end';
    $('lw').innerHTML = '<div class="note">حساب Google را در Chrome انتخاب کنید و سپس به این برنامه برگردید...</div><button class="btn g" data-do="extcancel">لغو</button>';
    location.href = intent;
    var tries = 0; clearInterval(EXT);
    EXT = setInterval(function () {
      if (++tries > 300) { clearInterval(EXT); $('lw').innerHTML = '<div class="note">زمان انتظار تمام شد؛ دوباره تلاش کنید.</div>'; return; }
      api('GET', '/api/ext-login/poll?lid=' + j.lid).then(function (p) { if (p.ok) { clearInterval(EXT); afterLogin(); } }).catch(function () { });
    }, 2000);
  }).catch(function (e) { toast(e.message); });
}
function emailAuth(kind) {
  var e = $('le').value.trim(), p = $('lp').value;
  if (!e || !p) { toast('ایمیل و رمز عبور را وارد کنید'); return; }
  api('POST', '/api/auth/' + kind, { email: e, password: p }).then(afterLogin).catch(function (x) { toast(x.message); });
}
function logout() { api('POST', '/api/auth/logout', {}).then(function () { ME = null; SUB = null; MODELS = []; drawer(); go('acc'); }); }

/* ---------- کارت‌ها و وضعیت واقعی قابلیت‌ها ---------- */
var TP = { 'پرسش و پاسخ تخصصی': 'به‌عنوان متخصص، به سؤال زیر دقیق و مستند پاسخ بده:', 'تولید مقاله': 'یک مقاله کامل و ساختاریافته فارسی درباره موضوع زیر بنویس:', 'تولید داستان': 'یک داستان خلاقانه فارسی با موضوع زیر بنویس:', 'تولید شعر': 'یک شعر فارسی با موضوع زیر بسرای:', 'متن تبلیغاتی': 'یک متن تبلیغاتی جذاب فارسی برای زیر بنویس:', 'ترجمه متون': 'متن زیر را ترجمه کن (فارسی به انگلیسی، و غیر آن به فارسی):', 'خلاصه‌سازی': 'متن زیر را مختصر و دقیق خلاصه کن:', 'بازنویسی': 'متن زیر را روان‌تر بازنویسی کن بدون تغییر معنی:', 'اصلاح گرامر': 'غلط‌های نگارشی و گرامری متن زیر را اصلاح کن و تغییرات را توضیح بده:', 'برنامه‌نویسی': 'کد درخواستی زیر را بنویس و کوتاه توضیح بده:', 'رفع خطای کد': 'خطای کد زیر را پیدا کن، علت را بگو و نسخه اصلاح‌شده بده:', 'تحلیل فایل متنی': 'متن/فایل زیر را تحلیل کن و نکات مهم را استخراج کن:', 'دستیار تحقیقاتی': 'درباره موضوع زیر یک گزارش پژوهشی منظم بنویس (بدون ادعای دسترسی به اینترنت):', 'تحلیل داده': 'داده‌های زیر را تحلیل کن و الگوها و نتیجه‌گیری را بنویس:', 'تولید جدول': 'اطلاعات زیر را در قالب جدول مرتب ارائه کن:', 'دستیار آموزشی': 'موضوع زیر را گام‌به‌گام و ساده آموزش بده:', 'حل مسئله ریاضی': 'مسئله زیر را گام‌به‌گام حل کن:', 'دستیار برنامه‌نویسی': 'به‌عنوان همکار برنامه‌نویس به درخواست زیر کمک کن:', 'تحلیل اسناد': 'سند زیر را بررسی کن و نکات کلیدی و ریسک‌ها را فهرست کن:', 'دستیار شخصی': 'به‌عنوان دستیار شخصی به درخواست زیر کمک کن:' };
function kindOf(i, k) {
  var t = CT[i].f[k][0];
  if (t === 'چت هوش مصنوعی') return 'chat';
  if (t === 'ساخت تصویر از متن') return 'image';
  if (t === 'ویدئو از متن' || t === 'ویدئو از تصویر') return 'video';
  if (TP[t]) return 'text';
  return 'pending';
}
function live(i, k) { var d = kindOf(i, k); if (d === 'pending') return false; return modelsOf(d === 'chat' ? 'text' : d).length > 0 && !!ME; }
cards = function (i) {
  var h = '<div class="grid">', k, c = CT[i];
  for (k = 0; k < c.f.length; k++) {
    var f = c.f[k], on = live(i, k);
    h += '<button class="card" data-b data-c="' + c.c + '" data-i="' + i + '" data-k="' + k + '"><span class="ic" style="background:' + c.c + '">' + ic(f[2]) + '</span><b>' + f[0] + '</b><small>' + f[1] + '</small><em' + (on ? ' class="ok">آماده' : '>در انتظار اتصال سرویس') + '</em></button>';
  }
  return h + '</div>';
};
home = function () {
  var chip = !ME ? 'برای شروع وارد شوید' : (SUB ? 'اشتراک ' + esc(SUB.plan_name || '') + ' تا ' + fdate(SUB.ends_at) : (ME.is_admin ? 'حساب توسعه‌دهنده' : 'اشتراک فعال ندارید'));
  var nm = ME && ME.name ? '، ' + esc(ME.name) : '';
  $('p-home').innerHTML = '<div class="hero"><h2>سلام' + nm + '، به ' + esc((CFG.app && CFG.app.name) || 'کوکو') + ' خوش آمدید</h2><span class="chip">' + chip + '</span></div>' +
    (CFG.app && CFG.app.notice ? '<div class="note">' + esc(CFG.app.notice) + '</div>' : '') + tabs(cur) + cards(cur);
};

/* ---------- چت ---------- */
function addMsg(role, text, id) {
  var box = $('msgs'), e = box.querySelector('.empty'); if (e) box.removeChild(e);
  var m = document.createElement('div'); m.className = 'm ' + role; if (id) m.setAttribute('data-id', id);
  var t = document.createElement('span'); t.className = 't'; t.textContent = text; m.appendChild(t);
  box.appendChild(m); box.scrollTop = box.scrollHeight; return m;
}
function addActs(m, role) {
  if (!m.parentNode || m.querySelector('.act')) return;
  var a = document.createElement('span'); a.className = 'act';
  a.innerHTML = role === 'u' ? '<button data-do="edit">ویرایش</button>' : '<button data-do="copy">کپی پاسخ</button>';
  m.appendChild(a);
}
function loadMsgs() {
  var box = $('msgs');
  if (!CH.id) { box.innerHTML = '<div class="empty">گفت‌وگو را شروع کنید.<br>پاسخ‌ها به‌صورت زنده (Streaming) نمایش داده می‌شوند.</div>'; return; }
  api('GET', '/api/chats/' + CH.id + '/messages').then(function (j) {
    box.innerHTML = ''; (j.messages || []).forEach(function (x) { var r = x.role === 'user' ? 'u' : 'a'; addActs(addMsg(r, x.content, x.id), r); });
  }).catch(function (e) { toast(e.message); });
}
function drawChat() {
  var mo = modelsOf('text'), hd = '';
  var nb = '<button class="ib nc" data-b data-c="#6c5cff" data-do="newchat" aria-label="گفت‌وگوی جدید">' + ic('newc') + '</button>';
  if (EDU.on) {
    var sc = edsOf(EDU.section), g = '';
    if (sc.grades.length) g = '<div class="chips">' + sc.grades.map(function (x) { return '<button class="opt' + (x === EDU.grade ? ' on' : '') + '" data-b data-c="#4c8dff" data-do="edugrade" data-v="' + esc(x) + '">پایه ' + esc(x) + '</button>'; }).join('') + '</div>';
    hd = '<div class="box bar"><div class="bt"><b>' + esc(sc.name) + '</b><span class="pill">مدل: خودکار</span>' + nb + '</div>' + g + '<div class="pair" style="margin-top:6px"><button class="sm" data-b data-c="#ff9a3c" data-do="edures" data-v="video">ویدئوهای آموزشی</button><button class="sm" data-b data-c="#2ec4b6" data-do="edures" data-v="podcast">پادکست‌های آموزشی</button></div></div>';
  } else hd = '<div class="box bar"><div class="bt">' + mp('text', 'cm', 'chat') + nb + '</div></div>';
  $('p-chat').innerHTML = hd + (mo.length ? '' : '<div class="note">هیچ مدل متنی فعال نیست: «در انتظار اتصال سرویس». توسعه‌دهنده باید از پنل مدیریت کلید را آزمایش و مدل‌ها را دریافت کند.</div>') +
    '<div id="msgs"></div><div class="inp"><button class="ib" data-b data-c="#2ec4b6" data-do="attach" aria-label="پیوست">' + ic('clip') + '</button><textarea id="ci" placeholder="' + (EDU.on ? 'درس یا سؤال خود را بنویسید' : 'پیام خود را بنویسید') + '"></textarea><button class="ib" data-b data-c="#6c5cff" data-do="send" aria-label="ارسال" style="background:var(--pr);color:#fff">' + ic('send') + '</button></div>';
  loadMsgs();
}
chat = function () { loadModels(drawChat); };
function sse(payload, on) {
  var buf = '';
  function feed(t) { buf += t; var p; while ((p = buf.indexOf('\n\n')) > -1) { var ev = buf.slice(0, p); buf = buf.slice(p + 2); if (ev.indexOf('data: ') === 0) { try { on(JSON.parse(ev.slice(6))); } catch (e) { } } } }
  return fetch('/api/chat', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }).then(function (r) {
    if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { var er = new Error(j.error || ('خطا ' + r.status)); er.refresh = j.refresh; throw er; });
    if (!r.body || !r.body.getReader) return r.text().then(feed);
    var rd = r.body.getReader(), dec = window.TextDecoder ? new TextDecoder() : null;
    function pump() { return rd.read().then(function (x) { if (x.done) return; feed(dec ? dec.decode(x.value, { stream: true }) : String.fromCharCode.apply(null, x.value)); return pump(); }); }
    return pump();
  });
}
function sendChat() {
  if (CH.busy) return;
  var ta = $('ci'), mid = EDU.on ? '0' : getPick('cm'), txt = ta.value.trim();
  if (!txt) return;
  if (!mid) { toast('مدلی در دسترس نیست'); return; }
  if (EDU.on && edsOf(EDU.section).grades.length && !EDU.grade) { toast('پایه را انتخاب کنید'); return; }
  CH.busy = true; ta.value = '';
  var um = addMsg('u', txt), am = addMsg('a', ''), out = am.querySelector('.t'), first = true;
  out.innerHTML = '<span class="dots"><span></span><span></span><span></span></span>';
  var p = { content: txt };
  if (!EDU.on) p.model_id = +mid;
  if (CH.id) p.chat_id = CH.id; else if (EDU.on) p.ctx = { section: EDU.section, grade: EDU.grade };
  if (CH.editFrom) { p.edit_from = CH.editFrom; CH.editFrom = null; }
  sse(p, function (o) {
    if (o.chat_id) CH.id = o.chat_id;
    if (o.user_msg_id) um.setAttribute('data-id', o.user_msg_id);
    if (o.t) { if (first) { out.textContent = ''; first = false; } out.textContent += o.t; var b = $('msgs'); b.scrollTop = b.scrollHeight; }
    if (o.error) { am.className = 'm e'; out.textContent = o.error; first = false; }
    if (o.assistant_msg_id) am.setAttribute('data-id', o.assistant_msg_id);
  }).catch(function (e) {
    am.className = 'm e'; out.textContent = e.message; first = false;
    if (e.refresh) loadModels(function () { delete PICK.cm; var s = $('cm'); if (s) s.outerHTML = mp('text', 'cm', 'chat'); });
  })
    .then(function () { CH.busy = false; if (first && am.parentNode) am.parentNode.removeChild(am); addActs(um, 'u'); if (am.className === 'm a') addActs(am, 'a'); });
}
function startEdit(m) {
  var id = m.getAttribute('data-id'); if (!id) { toast('این پیام هنوز ذخیره نشده'); return; }
  var txt = m.querySelector('.t').textContent, box = $('msgs'), n = m.nextSibling;
  while (n) { var x = n.nextSibling; box.removeChild(n); n = x; }
  box.removeChild(m); CH.editFrom = +id; $('ci').value = txt; $('ci').focus();
  toast('پیام را ویرایش و دوباره ارسال کنید');
}
function readTextFile(f, done) {
  if (f.size > 150000) { toast('حجم فایل متنی حداکثر ۱۵۰ کیلوبایت'); return; }
  var r = new FileReader(); r.onload = function () { done('[فایل: ' + f.name + ']\n' + r.result); }; r.readAsText(f);
}

/* ---------- صفحه قابلیت‌ها ---------- */
function head(i, k) {
  var f = CT[i].f[k];
  return '<div class="box"><div style="display:flex;align-items:center"><span class="ic" style="width:44px;height:44px;border-radius:13px;display:flex;align-items:center;justify-content:center;color:#fff;margin-left:12px;background:' + CT[i].c + '">' + ic(f[2]) + '</span><div><b>' + f[0] + '</b><br><small style="color:var(--mu)">' + f[1] + '</small></div></div></div>';
}
var CUR = null;
function drawFeat(i, k) {
  var kd = kindOf(i, k); CUR = { i: i, k: k };
  if (kd === 'chat') { go('chat'); return; }
  var h = head(i, k);
  if (kd === 'pending') { $('p-feat').innerHTML = h + '<div class="note">این قابلیت هنوز پیاده‌سازی/متصل نشده است: «در انتظار اتصال سرویس». فعال‌نما نشده است.</div>'; show('feat'); return; }
  var mk = kd === 'text' ? 'text' : kd, none = !modelsOf(mk).length;
  if (none) h += '<div class="note">مدل فعالی برای این قابلیت وجود ندارد: «در انتظار اتصال سرویس».' + (kd === 'video' ? ' (ویدئو از طریق Replicate)' : '') + '</div>';
  h += '<div class="box">' + mp(mk, 'fm', kd === 'text' ? roleFor(CT[i].f[k][0]) : null);
  if (kd === 'text') h += '<textarea id="fp" placeholder="متن یا درخواست خود را بنویسید"></textarea><div class="pair"><button class="btn g" data-b data-c="#2ec4b6" data-do="attach2">پیوست فایل متنی</button><button class="btn" data-b data-c="' + CT[i].c + '" data-do="textrun">اجرا</button></div>';
  if (kd === 'image') h += '<textarea id="fp" placeholder="تصویر را توصیف کنید"></textarea><h3>نسبت تصویر</h3>' + opts(['1:1', '16:9', '9:16'], 0).replace(/data-o/g, 'data-o data-g="size"') + '<button class="btn" data-b data-c="' + CT[i].c + '" data-do="imggen">تولید</button>';
  if (kd === 'video') h += '<textarea id="fp" placeholder="ویدئو را توصیف کنید"></textarea><h3>نسبت تصویر</h3>' + opts(['16:9', '9:16', '1:1'], 0).replace(/data-o/g, 'data-o data-g="size"') + '<h3>مدت (ثانیه؛ بسته به مدل)</h3>' + opts(['5', '10'], 0).replace(/data-o/g, 'data-o data-g="dur"') +
    '<button class="btn g" style="margin-bottom:10px" data-b data-c="#ff9a3c" data-do="refpick" id="refb">' + (kd === 'video' && CT[i].f[k][0] === 'ویدئو از تصویر' ? 'آپلود تصویر مرجع (لازم)' : 'آپلود تصویر مرجع (اختیاری)') + '</button><button class="btn" data-b data-c="' + CT[i].c + '" data-do="vidgen">تولید</button>';
  h += '</div><div class="box" id="out" style="display:none"></div>';
  $('p-feat').innerHTML = h; show('feat'); REF = null;
}
feat = function (i, k) { loadModels(function () { drawFeat(i, k); }); };
var REF = null;
function sel(g) { var e = document.querySelector('#p-feat .opt.on[data-g="' + g + '"]'); return e ? e.textContent : ''; }
function outBox(html) { var o = $('out'); o.style.display = 'block'; o.innerHTML = html; return o; }
function textRun() {
  var t = CT[CUR.i].f[CUR.k][0], txt = $('fp').value.trim(), mid = getPick('fm');
  if (!txt || !mid) { toast(mid ? 'متن را وارد کنید' : 'مدلی در دسترس نیست'); return; }
  var o = outBox('<div class="dots"><span></span><span></span><span></span></div>'); var first = true, acc_ = '';
  sse({ model_id: +mid, content: TP[t] + '\n\n' + txt }, function (e) {
    if (e.t) { if (first) { o.innerHTML = '<span id="tr" style="white-space:pre-wrap;line-height:26px;display:block"></span><button class="btn g" style="margin-top:10px" data-b data-c="#6c5cff" data-do="textcopy">کپی نتیجه</button>'; first = false; } acc_ += e.t; $('tr').textContent = acc_; }
    if (e.error) { o.innerHTML = '<div class="note">' + esc(e.error) + '</div>'; first = false; }
  }).catch(function (e) { o.innerHTML = '<div class="note">' + esc(e.message) + '</div>'; });
}
function showResult(blob, kind, name) {
  LAST = { blob: blob, name: name, kind: kind };
  var u = URL.createObjectURL(blob);
  outBox((kind === 'video' ? '<video controls playsinline src="' + u + '" style="width:100%;border-radius:12px"></video>' : '<div class="res" style="border:0;padding:0"><img src="' + u + '" alt=""></div>') +
    '<div class="pair" style="margin-top:10px"><button class="btn g" data-b data-c="#2ec4b6" data-do="rsave">ذخیره در دستگاه</button><button class="btn g" data-b data-c="#4c8dff" data-do="rdl">دانلود</button><button class="btn g" data-b data-c="#ff5c8a" data-do="rregen">تولید مجدد</button></div>');
}
function imgGen() {
  var p = $('fp').value.trim(), mid = getPick('fm'); if (!p || !mid) { toast(mid ? 'توضیحات را بنویسید' : 'مدلی در دسترس نیست'); return; }
  var map = { '1:1': '1024x1024', '16:9': '1792x1024', '9:16': '1024x1792' };
  outBox('<div>در حال تولید تصویر...</div><div class="prog"><i></i></div>');
  api('POST', '/api/image', { model_id: +mid, prompt: p, size: map[sel('size')] }).then(function (j) { showResult(b64blob(j.b64, 'image/png'), 'image', 'coco-' + Date.now() + '.png'); }).catch(function (e) { outBox('<div class="note">' + esc(e.message) + '</div>'); });
}
function vidGen() {
  var p = $('fp').value.trim(), mid = getPick('fm'); if (!p || !mid) { toast(mid ? 'توضیحات را بنویسید' : 'مدلی در دسترس نیست'); return; }
  if (CT[CUR.i].f[CUR.k][0] === 'ویدئو از تصویر' && !REF) { toast('تصویر مرجع را انتخاب کنید'); return; }
  var ex = { aspect_ratio: sel('size'), duration: sel('dur') }; if (REF) ex.image = REF;
  outBox('<div id="vs">در حال ارسال درخواست...</div><div class="prog"><i></i></div>');
  api('POST', '/api/media/start', { model_id: +mid, prompt: p, extra: ex }).then(function (j) {
    var tries = 0;
    (function poll() {
      if (++tries > 200) { outBox('<div class="note">زمان انتظار تمام شد</div>'); return; }
      setTimeout(function () {
        api('GET', '/api/media/status?model_id=' + mid + '&id=' + encodeURIComponent(j.id)).then(function (s) {
          if (s.status === 'succeeded' && s.output) {
            if ($('vs')) $('vs').textContent = 'در حال دریافت ویدئو...';
            return fetch('/api/media/fetch?url=' + encodeURIComponent(s.output), { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('دریافت فایل ناموفق بود'); return r.blob(); }).then(function (b) { showResult(b, 'video', 'coco-' + Date.now() + '.mp4'); });
          }
          if (s.status === 'failed' || s.status === 'canceled') { outBox('<div class="note">تولید ناموفق بود' + (s.error ? ': ' + esc(s.error) : '') + '</div>'); return; }
          if ($('vs')) $('vs').textContent = 'در حال پردازش (' + esc(s.status) + ')...';
          poll();
        }).catch(function (e) { outBox('<div class="note">' + esc(e.message) + '</div>'); });
      }, 3000);
    })();
  }).catch(function (e) { outBox('<div class="note">' + esc(e.message) + '</div>'); });
}

/* ---------- حساب کاربری، اشتراک، فایل‌ها ---------- */
acc = function () {
  var el = $('p-acc');
  if (!ME) {
    el.innerHTML = '<div class="box"><h3>ورود به حساب</h3><button class="gb" data-b data-c="#4c8dff" data-do="googlelogin">' + GLOGO + 'ورود با Google</button><div class="dv"><span>یا با ایمیل و رمز عبور</span></div><input id="le" type="email" placeholder="ایمیل" dir="ltr" autocomplete="username"><input id="lp" type="password" placeholder="رمز عبور (حداقل ۸ نویسه)" dir="ltr" autocomplete="current-password"><div class="pair"><button class="btn" data-b data-c="#6c5cff" data-do="emaillogin">ورود</button><button class="btn g" data-b data-c="#6c5cff" data-do="emailreg">ساخت حساب</button></div><div id="lw" style="margin-top:12px"></div></div>';
    return;
  }
  if (!ME.profile_done) {
    el.innerHTML = '<div class="box"><h3>تکمیل پروفایل</h3><input id="pn" placeholder="نام" value="' + esc(ME.name || '') + '"><input id="pu" placeholder="شناسه کاربری (انگلیسی)" dir="ltr"><label style="font-size:12px;color:var(--mu)">تاریخ تولد (اختیاری)</label><input id="pb" type="date"><button class="btn" data-b data-c="#6c5cff" data-do="saveprofile">ذخیره</button></div>'; return;
  }
  el.innerHTML = '<div class="box"><h3>پروفایل</h3><table class="tbl"><tr><td>ایمیل</td><td dir="ltr">' + esc(ME.email) + '</td></tr><tr><td>نام</td><td>' + esc(ME.name) + '</td></tr><tr><td>شناسه کاربری</td><td dir="ltr">' + esc(ME.username) + '</td></tr><tr><td>تاریخ تولد</td><td>' + fdate(ME.birth_date) + '</td></tr><tr><td>تاریخ عضویت</td><td>' + fdate(ME.created_at) + '</td></tr><tr><td>اشتراک فعلی</td><td>' + (SUB ? esc(SUB.plan_name || '—') : (ME.is_admin ? 'توسعه‌دهنده' : 'ندارد')) + '</td></tr><tr><td>تاریخ شروع</td><td>' + (SUB ? fdate(SUB.starts_at) : '—') + '</td></tr><tr><td>تاریخ انقضا</td><td>' + (SUB ? fdate(SUB.ends_at) : '—') + '</td></tr></table></div>' +
    '<button class="btn" style="margin-bottom:10px" data-b data-c="#6c5cff" data-act="plans">خرید / تمدید اشتراک</button><button class="btn g" style="margin-bottom:10px" data-b data-c="#4c8dff" data-do="payhist">تاریخچه خرید</button><button class="btn g" style="margin-bottom:10px" data-b data-c="#6c5cff" data-act="set">تنظیمات</button><button class="btn g" data-b data-c="#ff5c8a" data-do="logout">خروج</button><div id="ph"></div>';
};
plans = function () {
  $('p-plans').innerHTML = '<div class="note" id="pn">در حال دریافت قیمت‌ها از سرور...</div><div id="pl"></div>';
  api('GET', '/api/plans').then(function (j) {
    $('pn').textContent = SUB ? 'اشتراک شما تا ' + fdate(SUB.ends_at) + ' فعال است؛ خرید جدید به انتهای آن اضافه می‌شود.' : 'یکی از پلن‌ها را انتخاب کنید.';
    $('pl').innerHTML = (j.plans || []).map(function (p) { return '<div class="box plan"><div><b>اشتراک ' + esc(p.name) + '</b><small>' + p.days + ' روز · ' + fmoney(p.price) + (p.features && p.features.length ? '<br>' + esc(p.features.join('، ')) : '') + '</small></div><button class="btn" data-b data-c="#6c5cff" data-do="buy" data-id="' + p.id + '">خرید</button></div>'; }).join('') || '<div class="empty">پلنی فعال نیست</div>';
  }).catch(function (e) { $('pn').textContent = e.message; });
};
function infoPage(t, h) { $('p-info').innerHTML = '<div class="box"><h3>' + t + '</h3>' + h + '</div>'; show('info'); }
function modelsPage() {
  var ks = { text: 'متنی', image: 'تصویری', video: 'ویدئویی', audio: 'صوتی' }, h = '';
  Object.keys(ks).forEach(function (k) {
    var a = modelsOf(k); if (!a.length) return;
    h += '<h3>' + ks[k] + '</h3>' + a.map(function (m) { return '<div class="lsel" style="display:block"><div style="display:flex;align-items:center"><b dir="ltr" style="font-size:12.5px;overflow:hidden;text-overflow:ellipsis">' + esc(m.label) + '</b>' + badge(m) + (m.is_default ? '<span class="pill">پیش‌فرض</span>' : '') + '</div><small style="color:var(--mu)">' + esc(m.provider) + ' · کلید ' + (m.key_hint ? '••••' + esc(m.key_hint) : '—') + '</small><div style="margin-top:4px">' + (m.roles || []).map(function (r) { return '<i class="rl">' + esc(RL[r] || r) + '</i>'; }).join('') + '</div></div>'; }).join('');
  });
  infoPage('مدل‌های هوش مصنوعی', h || '<div class="empty">هنوز مدلی فعال نشده است: «در انتظار اتصال سرویس».</div>');
}
function histPage() {
  infoPage('تاریخچه فعالیت‌ها', '<div id="hl">در حال دریافت...</div>');
  api('GET', '/api/chats').then(function (j) {
    $('hl').innerHTML = (j.chats || []).map(function (c) { return '<div class="lsel"><button style="flex:1;text-align:right" data-do="hopen" data-id="' + c.id + '">' + esc(c.title) + '<br><small style="color:var(--mu)">' + fdate(c.created_at) + '</small></button><button class="sm bad" data-do="hdel" data-id="' + c.id + '">حذف</button></div>'; }).join('') || '<div class="empty">گفت‌وگویی ثبت نشده است.</div>';
  }).catch(function (e) { $('hl').textContent = e.message; });
}
function filesPage() {
  infoPage('فایل‌های من', '<p style="color:var(--mu);font-size:12px;line-height:22px;margin-bottom:10px">این فایل‌ها فقط روی همین دستگاه ذخیره‌اند، نه روی سرور.</p><div id="fl">در حال خواندن...</div>');
  idbAll().then(function (a) {
    $('fl').innerHTML = a.map(function (f) { return '<div class="lsel"><span style="flex:1;direction:ltr;text-align:left;overflow:hidden;text-overflow:ellipsis">' + esc(f.name) + '</span><button class="sm" data-do="fdl" data-id="' + f.id + '">دانلود</button><button class="sm bad" data-do="fdel" data-id="' + f.id + '">حذف</button></div>'; }).join('') || '<div class="empty">فایلی ذخیره نشده است.</div>';
  }, function (e) { $('fl').textContent = e.message; });
}

var EC = { professor: '#7c5cff', tutor: '#ff9a3c', middle: '#2ec4b6', primary: '#ff5c8a' }, EI = { professor: 'book', tutor: 'user', middle: 'pen', primary: 'star' };
svc = function () {
  var h = '', i;
  if (EDS.length) {
    var ok = modelsOf('text').length > 0;
    h += '<h3>خدمات آموزشی</h3><div class="grid">' + EDS.map(function (e) { return '<button class="card" data-b data-c="' + EC[e.id] + '" data-do="eduopen" data-id="' + esc(e.id) + '"><span class="ic" style="background:' + EC[e.id] + '">' + ic(EI[e.id]) + '</span><b>' + esc(e.name) + '</b><small>' + esc(e.desc) + '</small><em' + (ok ? ' class="ok">آماده' : '>در انتظار اتصال سرویس') + '</em></button>'; }).join('') + '</div>';
  }
  for (i = 0; i < CT.length; i++) h += '<h3>' + CT[i].n + '</h3>' + cards(i);
  $('p-svc').innerHTML = h;
};
function eduOpen(id) {
  var sc = edsOf(id); EDU = { on: true, section: id, grade: sc.grades.length ? sc.grades[0] : null }; CH.id = null; CH.editFrom = null;
  loadModels(function () { drawChat(); show('chat'); });
}
function embedOf(u) {
  var m;
  if ((m = /(?:youtube\.com\/watch\?(?:[^#]*&)?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{11})/.exec(u))) return { t: 'f', src: 'https://www.youtube-nocookie.com/embed/' + m[1] + '?rel=0' };
  if ((m = /aparat\.com\/v\/(\w+)/.exec(u))) return { t: 'f', src: 'https://www.aparat.com/video/video/embed/videohash/' + m[1] + '/vt/frame' };
  if ((m = /open\.spotify\.com\/(episode|show)\/(\w+)/.exec(u))) return { t: 'f', src: 'https://open.spotify.com/embed/' + m[1] + '/' + m[2], h: 152 };
  if (/^https:\/\/[^\s]+\.(mp4|webm|m4v)(\?[^\s]*)?$/i.test(u)) return { t: 'v', src: u };
  if (/^https:\/\/[^\s]+\.(mp3|m4a|ogg|wav)(\?[^\s]*)?$/i.test(u)) return { t: 'a', src: u };
  return null;
}
// فقط پخش درون‌برنامه‌ای (بدون دکمه دانلود)؛ هیچ فایلی روی سرور ما نیست
function playIn(el, u) {
  el.innerHTML = ''; var e = embedOf(u), x;
  if (!e) { x = document.createElement('a'); x.href = u; x.target = '_blank'; x.rel = 'noopener noreferrer'; x.textContent = 'باز کردن لینک پخش'; x.className = 'sm'; el.appendChild(x); return; }
  if (e.t === 'f') { x = document.createElement('iframe'); x.src = e.src; x.className = 'ifr'; x.setAttribute('allow', 'fullscreen; autoplay'); x.setAttribute('allowfullscreen', ''); x.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation'); if (e.h) x.style.height = e.h + 'px'; }
  else { x = document.createElement(e.t === 'v' ? 'video' : 'audio'); x.controls = true; x.preload = 'none'; x.setAttribute('controlsList', 'nodownload'); x.setAttribute('playsinline', ''); if (e.t === 'v') x.disablePictureInPicture = true; x.oncontextmenu = function () { return false; }; x.className = e.t === 'v' ? 'vid' : 'aud'; x.src = e.src; }
  el.appendChild(x);
}
function resPage(kind) {
  infoPage(kind === 'video' ? 'ویدئوهای آموزشی' : 'پادکست‌های آموزشی', '<button class="sm" data-b data-c="#6c5cff" data-do="edubackchat" style="margin-bottom:8px">بازگشت به معلم</button><div id="rl">در حال دریافت...</div>');
  api('GET', '/api/edu/resources?section=' + encodeURIComponent(EDU.section) + '&kind=' + kind + (EDU.grade ? '&grade=' + encodeURIComponent(EDU.grade) : '')).then(function (j) {
    RES = {}; j.resources.forEach(function (x) { RES[x.id] = x; });
    $('rl').innerHTML = j.resources.map(function (x) { return '<div class="lsel" style="display:block"><b>' + esc(x.title) + '</b>' + (x.grade ? ' <span class="pill">پایه ' + esc(x.grade) + '</span>' : '') + '<div class="row" style="margin-top:8px"><button class="sm" data-b data-c="#2ec4b6" data-do="resplay" data-id="' + x.id + '">پخش</button>' + (x.has_download ? '<button class="sm" data-b data-c="#4c8dff" data-do="resdl" data-id="' + x.id + '">دریافت لینک دانلود</button>' : '') + '</div><div id="pl' + x.id + '"></div></div>'; }).join('') || '<div class="empty">هنوز منبعی ثبت نشده است.</div>';
  }).catch(function (e) { $('rl').textContent = e.message; });
}
var _go = go;
go = function (m) {
  document.body.className = document.body.className.replace(' open', '');
  if (!ME && ['set', 'guide', 'sup'].indexOf(m) < 0) m = 'acc';
  if (m === 'models') return modelsPage();
  if (m === 'hist') return histPage();
  if (m === 'files') return filesPage();
  if (m === 'out') return logout();
  if (m === 'adm') { admin(); return show('adm'); }
  if (m === 'chat') { EDU.on = false; _go('chat'); return; }
  _go(m);
  if (ME && (m === 'home' || m === 'svc')) loadModels(function () { if (m === 'home') home(); else svc(); });
};
drawer = function () {
  var h = '<div class="hd">' + esc((CFG.app && CFG.app.name) || 'کوکو') + '</div>', L = MENU.slice(), i;
  if (ME && ME.is_admin) L.splice(L.length - 1, 0, ['adm', 'پنل توسعه‌دهنده', 'lock']);
  for (i = 0; i < L.length; i++) h += '<button class="mi" data-b data-c="#6c5cff" data-m="' + L[i][0] + '">' + ic(L[i][2]) + L[i][1] + '</button>';
  $('dr').innerHTML = h;
};

/* ---------- رویدادها ---------- */
document.addEventListener('click', function (e) {
  var b = e.target.closest ? e.target.closest('[data-do]') : null; if (!b) return;
  var d = b.getAttribute('data-do'), id = b.getAttribute('data-id');
  if (d === 'send') sendChat();
  else if (d === 'newchat') { CH.id = null; CH.editFrom = null; loadMsgs(); }
  else if (d === 'copy') copyText(b.closest('.m').querySelector('.t').textContent);
  else if (d === 'edit') startEdit(b.closest('.m'));
  else if (d === 'attach') { $('cf').onchange = function () { var f = this.files[0]; this.value = ''; if (!f) return; if (!/^text\/|json|javascript|csv|markdown/.test(f.type) && !/\.(txt|md|csv|json|js|py|html|css)$/i.test(f.name)) { toast('فعلاً فقط فایل متنی پشتیبانی می‌شود؛ تصویر و PDF هنوز متصل نیست'); return; } readTextFile(f, function (t) { $('ci').value += (($('ci').value ? '\n' : '') + t); }); }; $('cf').click(); }
  else if (d === 'attach2') { $('cf').onchange = function () { var f = this.files[0]; this.value = ''; if (f) readTextFile(f, function (t) { $('fp').value += (($('fp').value ? '\n' : '') + t); }); }; $('cf').click(); }
  else if (d === 'textrun') textRun();
  else if (d === 'textcopy') copyText($('tr').textContent);
  else if (d === 'imggen' || d === 'rregen' && CUR && kindOf(CUR.i, CUR.k) === 'image') imgGen();
  else if (d === 'vidgen' || d === 'rregen') vidGen();
  else if (d === 'refpick') { $('rf').onchange = function () { var f = this.files[0]; this.value = ''; if (!f) return; if (f.size > 2000000) { toast('حجم تصویر حداکثر ۲ مگابایت'); return; } var r = new FileReader(); r.onload = function () { REF = r.result; $('refb').textContent = 'تصویر مرجع انتخاب شد ✓'; }; r.readAsDataURL(f); }; $('rf').click(); }
  else if (d === 'rsave' && LAST) { idbPut({ name: LAST.name, type: LAST.blob.type, blob: LAST.blob, created: Date.now() }).then(function () { return saveAs(LAST.blob, LAST.name); }).then(function () { toast('ذخیره شد'); }, function (x) { toast(x.message); }); }
  else if (d === 'rdl' && LAST) dl(LAST.blob, LAST.name);
  else if (d === 'saveprofile') api('PUT', '/api/profile', { name: $('pn').value, username: $('pu').value, birth_date: $('pb').value || null }).then(refresh).then(function () { acc(); home(); toast('پروفایل ذخیره شد'); }).catch(function (x) { toast(x.message); });
  else if (d === 'logout') logout();
  else if (d === 'payhist') api('GET', '/api/payments').then(function (j) { $('ph').innerHTML = '<div class="box" style="margin-top:12px"><h3>تاریخچه خرید</h3>' + ((j.payments || []).map(function (p) { return '<div class="lsel"><span>' + esc(p.plan || '—') + ' · ' + fmoney(p.amount) + '</span><span class="pill">' + esc(p.status === 'paid' ? 'پرداخت‌شده' : p.status === 'pending' ? 'در انتظار' : 'ناموفق') + '</span></div>'; }).join('') || '<div class="empty">خریدی ثبت نشده</div>') + '</div>'; }).catch(function (x) { toast(x.message); });
  else if (d === 'buy') api('POST', '/api/pay/start', { plan_id: +id }).then(function (j) { location.href = j.url; }).catch(function (x) { toast(x.message); });
  else if (d === 'hopen') { CH.id = +id; go('chat'); }
  else if (d === 'hdel') api('DELETE', '/api/chats/' + id).then(function () { if (CH.id === +id) CH.id = null; histPage(); });
  else if (d === 'fdl') idbGet(+id).then(function (f) { if (f) dl(f.blob, f.name); });
  else if (d === 'fdel') idbDel(+id).then(filesPage);
  else if (d === 'mpopen') openSheet(b.getAttribute('data-kind'), b.id);
  else if (d === 'mppick') { var pid = b.getAttribute('data-pid'), mm = mById(id); PICK[pid] = +id; if (mm && $(pid)) $(pid).outerHTML = mp(mm.kind, pid, null); $('sh').className = ''; $('sh').innerHTML = ''; }
  else if (d === 'shclose') { $('sh').className = ''; $('sh').innerHTML = ''; }
  else if (d === 'googlelogin') googleLogin();
  else if (d === 'emaillogin') emailAuth('login');
  else if (d === 'emailreg') emailAuth('register');
  else if (d === 'extcancel') { clearInterval(EXT); $('lw').innerHTML = ''; }
  else if (d === 'eduopen') eduOpen(id);
  else if (d === 'edugrade') { EDU.grade = b.getAttribute('data-v'); CH.id = null; drawChat(); }
  else if (d === 'edures') resPage(b.getAttribute('data-v'));
  else if (d === 'edubackchat') { drawChat(); show('chat'); }
  else if (d === 'resplay') { var rr = RES[id]; if (rr) playIn($('pl' + id), rr.url); }
  else if (d === 'resdl') api('POST', '/api/edu/resources/' + id + '/download', {}).then(function (j) { var a = document.createElement('a'); a.href = j.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; document.body.appendChild(a); a.click(); document.body.removeChild(a); toast('لینک مستقیم دانلود از منبع باز شد'); }).catch(function (x) { toast(x.message); });
  else if (typeof adminClick === 'function') adminClick(d, b, id);
});
document.addEventListener('keydown', function (e) {
  if (e.target && e.target.id === 'ci' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); sendChat(); }
  if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].indexOf(e.key) > -1) e.preventDefault();
});

/* ---------- حالت اپلیکیشن: تمام‌صفحه، بدون زوم، بدون انتخاب/کپی متن ---------- */
function isField(t) { return t && /^(INPUT|TEXTAREA)$/.test(t.tagName); }
document.addEventListener('selectstart', function (e) { if (!isField(e.target)) e.preventDefault(); });
document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
document.addEventListener('copy', function (e) { if (!isField(document.activeElement)) e.preventDefault(); });
document.addEventListener('cut', function (e) { if (!isField(document.activeElement)) e.preventDefault(); });
document.addEventListener('dragstart', function (e) { e.preventDefault(); });
document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
document.addEventListener('touchmove', function (e) { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
document.addEventListener('wheel', function (e) { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
var fsDone = false;
document.addEventListener('touchend', function () {
  if (fsDone) return; fsDone = true;
  var st = window.matchMedia && matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  var el = document.documentElement, rq = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!st && rq) { try { var p = rq.call(el); if (p && p.catch) p.catch(function () { }); } catch (e) { } }
}, { passive: true });
// ارتفاع واقعی صفحه (با کیبورد): کادر چت همیشه پایین و در دسترس می‌ماند
function fitVh() {
  var v = window.visualViewport, h = v ? v.height : window.innerHeight, a = $('app');
  document.documentElement.style.setProperty('--vh', h + 'px');
  a.style.top = (v ? v.offsetTop : 0) + 'px';
  if (!v) return; window.scrollTo(0, 0);
}
if (window.visualViewport) { visualViewport.addEventListener('resize', fitVh); visualViewport.addEventListener('scroll', fitVh); }
window.addEventListener('resize', fitVh);
document.addEventListener('focusin', function (e) { if (isField(e.target)) { document.body.className += ' kb'; setTimeout(function () { var m = $('msgs'); if (m) m.scrollTop = m.scrollHeight; }, 300); } });
document.addEventListener('focusout', function () { setTimeout(function () { if (!isField(document.activeElement)) document.body.className = document.body.className.replace(' kb', ''); }, 100); });

/* ---------- راه‌اندازی ---------- */
function applyTheme() {
  var d = document.body.className.indexOf('dark') > -1;
  $('th').innerHTML = ic(d ? 'sun' : 'moon');
}
new MutationObserver(applyTheme).observe(document.body, { attributes: true, attributeFilter: ['class'] });
(function boot() {
  try { if (!localStorage.getItem('nx') && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) document.body.className += ' dark'; } catch (e) { }
  applyTheme(); fitVh();
  api('GET', '/api/config').then(function (c) {
    CFG = c; var n = (c.app && c.app.name) || 'کوکو';
    $('appname').textContent = n; document.title = n;
    if (c.app && c.app.color) document.documentElement.style.setProperty('--pr', c.app.color);
    var lg = document.querySelector('#top .lg i'); if (c.app && c.app.logo) { lg.innerHTML = ''; var im = document.createElement('img'); im.src = c.app.logo; im.alt = ''; im.style.cssText = 'width:100%;height:100%;border-radius:9px'; lg.appendChild(im); }
  }).catch(function () { }).then(refresh).catch(function () { }).then(function () {
    drawer(); home(); svc();
    var pay = /[?&]pay=(\w+)/.exec(location.search);
    if (pay) { toast(pay[1] === 'ok' ? 'پرداخت با موفقیت انجام شد' : 'پرداخت ناموفق بود'); try { history.replaceState(null, '', '/'); } catch (e) { } }
    go(!ME ? 'acc' : (!ME.profile_done ? 'acc' : 'home'));
  });
})();
