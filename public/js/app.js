/* کوکو - منطق اپلیکیشن (اتصال به Backend). ES5 برای سازگاری بیشتر. */
var ME = null, CFG = {}, MODELS = [], CH = { id: null, busy: false, editFrom: null }, LAST = null;
I.sun = 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5';
I.moon = 'M20 14A8 8 0 0110 4a8 8 0 1010 10z';
I.chev = 'M6 9l6 6 6-6';
I.newc = 'M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z';
I.full = 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5';
var WEB = false, GT = null, SEARCH = false, NTFT = null, RES2 = {};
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
function badge(m) { return '<span class="bd fr">رایگان</span>'; }
function roleFor(t) { if (/برنامه|کد/.test(t)) return 'code'; if (/آموزش|ریاضی/.test(t)) return 'teach'; return 'chat'; }
function mById(id) { var i; for (i = 0; i < MODELS.length; i++) if (MODELS[i].id === +id) return MODELS[i]; return null; }
function edsOf(id) { var i; for (i = 0; i < EDS.length; i++) if (EDS[i].id === id) return EDS[i]; return { name: '', grades: [] }; }
// انتخاب‌گر کوچک مدل؛ مدل پیش‌فرض بر اساس «کاربرد» خودکار انتخاب می‌شود
var ROLEF = {};
function lst(kind, id) { var a = modelsOf(kind); if (ROLEF[id]) a = a.filter(function (m) { return (m.roles || []).indexOf(ROLEF[id]) > -1; }); return a; }
function mp(kind, id, role, strict) {
  if (strict) ROLEF[id] = role; else delete ROLEF[id];
  var a = lst(kind, id), cur = PICK[id] && mById(PICK[id]);
  if (!a.length) { delete PICK[id]; return '<div class="mp off" id="' + id + '">مدلی فعال نیست</div>'; }
  if (!cur || cur.kind !== kind || a.indexOf(cur) < 0) {
    var c = role ? a.filter(function (m) { return (m.roles || []).indexOf(role) > -1; }) : a;
    if (!c.length) c = a;
    cur = c.filter(function (m) { return m.is_default; })[0] || c[0]; PICK[id] = cur.id;
  }
  return '<button class="mp" id="' + id + '" data-b data-c="#6c5cff" data-do="mpopen" data-kind="' + kind + '"><span class="mpn">' + esc(cur.label) + '</span>' + badge(cur) + ic('chev') + '</button>';
}
function getPick(id) { return PICK[id] ? String(PICK[id]) : ''; }
function openSheet(kind, pid) {
  var h = '<div class="sh-t">انتخاب مدل</div>';
  lst(kind, pid).forEach(function (m) {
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
    ME = j.user;
    if (!ME) { MODELS = []; return; }
    return api('GET', '/api/models').then(function (m) { MODELS = m.models || []; }, function () { MODELS = []; })
      .then(function () { return api('GET', '/api/edu/sections'); }).then(function (e) { EDS = e.sections || []; }, function () { EDS = []; });
  });
}
var GLOGO = '<svg viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
function afterLogin() { return refresh().then(function () { drawer(); home(); go(ME && ME.profile_done ? 'msg' : 'acc'); if (window.CocoAndroid && window.CocoAndroid.postMessage) { try { window.CocoAndroid.postMessage('syncPushToken'); } catch (e) { } } }); }
function inWebView() { var u = navigator.userAgent; return /Android/.test(u) && (/; wv\)/.test(u) || /Version\/\d+\.\d+/.test(u)); }
// دکمه Google: داخل WebView/مرورگر داخلی، Chrome باز می‌شود و نتیجه با شناسه یک‌بارمصرف به برنامه برمی‌گردد

var EXT_LID = null, EXT_BUSY = false;

function extLoginClear() {
  if (EXT) clearInterval(EXT);
  EXT = null;
  EXT_LID = null;
  EXT_BUSY = false;
  try { sessionStorage.removeItem('coco_ext_login_lid'); } catch (e) {}
}

function extLoginPoll() {
  if (!EXT_LID || EXT_BUSY) return;
  EXT_BUSY = true;
  api('GET', '/api/ext-login/poll?lid=' + encodeURIComponent(EXT_LID))
    .then(function (p) {
      if (p.ok) {
        extLoginClear();
        return afterLogin().then(function () {
          if (!ME) toast('ورود تأیید شد، اما نشست حساب دریافت نشد. دوباره تلاش کنید.');
        });
      }
    })
    .catch(function () {})
    .then(function () { EXT_BUSY = false; });
}

function extLoginResume() {
  var lid = EXT_LID;
  if (!lid) {
    try { lid = sessionStorage.getItem('coco_ext_login_lid'); } catch (e) {}
  }
  if (!/^[a-f0-9]{64}$/.test(String(lid || ''))) return;
  EXT_LID = lid;
  if (!EXT) EXT = setInterval(extLoginPoll, 2000);
  extLoginPoll();
}

document.addEventListener('visibilitychange', function () {
  if (!document.hidden) extLoginResume();
});
window.addEventListener('focus', extLoginResume);
window.addEventListener('pageshow', extLoginResume);

function googleLogin() {
  if (!inWebView()) {
    location.href = '/api/auth/google/start';
    return;
  }

  if (!CFG.googleClientId) {
    toast('شناسه ورود گوگل در تنظیمات سرور موجود نیست');
    return;
  }

  $('lw').innerHTML = '<div class="note">در حال آماده‌سازی ورود امن گوگل...</div>';

  import('/js/social-login.bundle.js')
    .then(function (mod) {
      if (!mod || !mod.SocialLogin)
        throw new Error('افزونه ورود گوگل در برنامه بارگذاری نشد');

      return mod.SocialLogin.initialize({
        google: {
          webClientId: CFG.googleClientId,
          mode: 'online'
        }
      }).then(function () {
        $('lw').innerHTML = '<div class="note">حساب گوگل خود را انتخاب کنید...</div>';
        return mod.SocialLogin.login({
          provider: 'google',
          options: {}
        });
      });
    })
    .then(function (r) {
      var token = r && r.result && r.result.idToken;
      if (!token) throw new Error('توکن تأیید گوگل دریافت نشد');
      return api('POST', '/api/auth/google/native', {
        credential: token
      });
    })
    .then(afterLogin)
    .catch(function (e) {
      toast(e.message || 'ورود گوگل ناموفق بود');
    });
}

extLoginResume();

function emailAuth(kind) {
  var e = $('le').value.trim(), p = $('lp').value;
  if (!e || !p) { toast('ایمیل و رمز عبور را وارد کنید'); return; }
  api('POST', '/api/auth/' + kind, { email: e, password: p }).then(afterLogin).catch(function (x) { toast(x.message); });
}
function logoutNow() { api('POST', '/api/auth/logout', {}).then(function () { ME = null; MODELS = []; drawer(); go('acc'); }); }
window.cocoFinishLogout = logoutNow;
function logout() {
  if (window.CocoAndroid && window.CocoAndroid.postMessage) { try { window.CocoAndroid.postMessage('unregisterPushToken'); return; } catch (e) { } }
  logoutNow();
}

/* ---------- کارت‌ها و وضعیت واقعی قابلیت‌ها ---------- */
var TP = { 'پرسش و پاسخ تخصصی': 'به‌عنوان متخصص، به سؤال زیر دقیق و مستند پاسخ بده:', 'تولید مقاله': 'یک مقاله کامل و ساختاریافته فارسی درباره موضوع زیر بنویس:', 'تولید داستان': 'یک داستان خلاقانه فارسی با موضوع زیر بنویس:', 'تولید شعر': 'یک شعر فارسی با موضوع زیر بسرای:', 'متن تبلیغاتی': 'یک متن تبلیغاتی جذاب فارسی برای زیر بنویس:', 'ترجمه متون': 'متن زیر را ترجمه کن (فارسی به انگلیسی، و غیر آن به فارسی):', 'خلاصه‌سازی': 'متن زیر را مختصر و دقیق خلاصه کن:', 'بازنویسی': 'متن زیر را روان‌تر بازنویسی کن بدون تغییر معنی:', 'اصلاح گرامر': 'غلط‌های نگارشی و گرامری متن زیر را اصلاح کن و تغییرات را توضیح بده:', 'برنامه‌نویسی': 'کد درخواستی زیر را بنویس و کوتاه توضیح بده:', 'رفع خطای کد': 'خطای کد زیر را پیدا کن، علت را بگو و نسخه اصلاح‌شده بده:', 'تحلیل فایل متنی': 'متن/فایل زیر را تحلیل کن و نکات مهم را استخراج کن:', 'دستیار تحقیقاتی': 'درباره موضوع زیر یک گزارش پژوهشی منظم بنویس (بدون ادعای دسترسی به اینترنت):', 'تحلیل داده': 'داده‌های زیر را تحلیل کن و الگوها و نتیجه‌گیری را بنویس:', 'تولید جدول': 'اطلاعات زیر را در قالب جدول مرتب ارائه کن:', 'دستیار آموزشی': 'موضوع زیر را گام‌به‌گام و ساده آموزش بده:', 'حل مسئله ریاضی': 'مسئله زیر را گام‌به‌گام حل کن:', 'دستیار برنامه‌نویسی': 'به‌عنوان همکار برنامه‌نویس به درخواست زیر کمک کن:', 'تحلیل اسناد': 'سند زیر را بررسی کن و نکات کلیدی و ریسک‌ها را فهرست کن:', 'دستیار شخصی': 'به‌عنوان دستیار شخصی به درخواست زیر کمک کن:' };
function kindOf(i, k) {
  var t = CT[i].f[k][0];
  if (t === 'چت هوش مصنوعی') return 'chat';
  if (t === 'ساخت تصویر از متن') return 'image';
  if (t === 'ویدئو از متن' || t === 'ویدئو از تصویر') return 'video';
  if (t === 'متن به گفتار' || t === 'تولید صدا') return 'tts';
  if (t === 'گفتار به متن') return 'stt';
  if (TP[t]) return 'text';
  return 'pending';
}
var SRC = window.SpeechRecognition || window.webkitSpeechRecognition;
function audioHas(r) { return MODELS.some(function (m) { return m.kind === 'audio' && (m.roles || []).indexOf(r) > -1; }); }
function live(i, k) {
  var d = kindOf(i, k); if (d === 'pending' || !ME) return false;
  if (d === 'tts') return !!window.speechSynthesis || audioHas('tts');
  if (d === 'stt') return !!SRC || audioHas('stt');
  return modelsOf(d === 'chat' ? 'text' : d).length > 0;
}
cards = function (i) {
  var h = '<div class="grid">', k, c = CT[i];
  for (k = 0; k < c.f.length; k++) {
    var f = c.f[k], on = live(i, k);
    h += '<button class="card" data-b data-c="' + c.c + '" data-i="' + i + '" data-k="' + k + '"><span class="ic" style="background:' + c.c + '">' + ic(f[2]) + '</span><b>' + f[0] + '</b><small>' + f[1] + '</small><em' + (on ? ' class="ok">آماده' : '>در انتظار اتصال سرویس') + '</em></button>';
  }
  return h + '</div>';
};
home = function () {
  var chip = !ME ? 'برای شروع وارد شوید' : (ME.is_admin ? 'حساب مدیر' : 'دسترسی رایگان');
  var nm = ME && ME.name ? '، ' + esc(ME.name) : '';
  $('p-home').innerHTML = '<div class="hero"><h2>سلام' + nm + '، به ' + esc((CFG.app && CFG.app.name) || 'کوکو') + ' خوش آمدید</h2><span class="chip">' + chip + '</span></div>' +
    seasonBanner() + (CFG.app && CFG.app.notice ? '<div class="note">' + esc(CFG.app.notice) + '</div>' : '') + ((ME && pushOk() && Notification.permission === 'default') ? '<button class="sm" style="margin-bottom:10px" data-b data-c="#4c8dff" data-do="pushon">فعال‌سازی اعلان‌ها</button>' : '') + tabs(cur) + cards(cur);
};

/* ---------- چت ---------- */
function renderMessageAttachments(node, attachments) {
  if (!node || !attachments || !attachments.length) return;
  var wrap = document.createElement('div'); wrap.className = 'message-media';
  attachments.forEach(function (a) {
    if (!a || !a.id) return;
    var url = '/api/media/' + encodeURIComponent(a.id), item = document.createElement('div');
    item.className = 'message-media-item';
    if (a.kind === 'image') {
      var im = document.createElement('img'); im.src = url; im.alt = a.name || 'تصویر'; im.loading = 'lazy'; im.onerror = function () { im.replaceWith(document.createTextNode('نمایش این تصویر در این دستگاه ممکن نیست.')); };
      im.addEventListener('click', function () { fsToggle(item); }); item.appendChild(im);
    } else if (a.kind === 'video') {
      var vd = document.createElement('video'); vd.src = url; vd.controls = true; vd.playsInline = true; vd.preload = 'metadata'; vd.onerror = function () { vd.replaceWith(document.createTextNode('این فرمت ویدئو در WebView دستگاه پشتیبانی نمی‌شود.')); }; item.appendChild(vd);
    } else if (a.kind === 'audio') {
      var au = document.createElement('audio'); au.src = url; au.controls = true; au.preload = 'metadata'; au.onerror = function () { au.replaceWith(document.createTextNode('این فرمت صوتی در WebView دستگاه پشتیبانی نمی‌شود.')); }; item.appendChild(au);
    } else {
      var link = document.createElement('a'); link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = 'مشاهده PDF: ' + (a.name || 'فایل PDF'); item.appendChild(link);
    }
    var cap = document.createElement('small'); cap.textContent = (a.name || 'پیوست') + ' · ' + (a.size ? (a.size / 1048576).toFixed(2) + ' MB' : ''); item.appendChild(cap);
    wrap.appendChild(item);
  });
  if (wrap.children.length) node.appendChild(wrap);
}
function addMsg(role, text, id) {
  var box = $('msgs'), e = box.querySelector('.empty'); if (e) box.removeChild(e);
  var m = document.createElement('div'); m.className = 'm ' + role; if (id) m.setAttribute('data-id', id);
  var t = document.createElement('span'); t.className = 't'; m.appendChild(t);
  if (role === 'a' && text) { renderMd(t, text, true); m.setAttribute('data-raw', text); resolveMedia(t, null); } else t.textContent = text;
  box.appendChild(m); box.scrollTop = box.scrollHeight; return m;
}
function addActs(m, role) {
  if (!m.parentNode || m.querySelector('.act')) return;
  var a = document.createElement('span'); a.className = 'act';
  a.innerHTML = role === 'u' ? '<button data-do="edit">ویرایش</button><button data-do="copy">کپی</button>' : '<button data-do="copy">کپی پاسخ</button><button data-do="mrep">گزارش</button>';
  m.appendChild(a);
}
function loadMsgs() {
  var box = $('msgs');
  if (!CH.id) { box.innerHTML = '<div class="empty">گفت‌وگو را شروع کنید.<br>پاسخ‌ها به‌صورت زنده (Streaming) نمایش داده می‌شوند.</div>'; return; }
  api('GET', '/api/chats/' + CH.id + '/messages').then(function (j) {
    box.innerHTML = ''; (j.messages || []).forEach(function (x) { var r = x.role === 'user' ? 'u' : 'a'; var msg = addMsg(r, x.content, x.id); renderMessageAttachments(msg, x.attachments || []); addActs(msg, r); });
  }).catch(function (e) { toast(e.message); });
}
function drawChat() {
  var mo = modelsOf('text'), hd = '';
  var nb = '<button class="ib nc" data-b data-c="#6c5cff" data-do="newchat" aria-label="گفت‌وگوی جدید">' + ic('newc') + '</button>';
  if (EDU.on) {
    var sc = edsOf(EDU.section), g = '';
    if (sc.grades.length) g = '<div class="chips">' + sc.grades.map(function (x) { return '<button class="opt' + (x === EDU.grade ? ' on' : '') + '" data-b data-c="#4c8dff" data-do="edugrade" data-v="' + esc(x) + '">پایه ' + esc(x) + '</button>'; }).join('') + '</div>';
    hd = '<div class="box bar"><div class="bt"><b>' + esc(sc.name) + '</b><span class="pill">مدل: خودکار</span>' + nb + '</div>' + g + '<div class="pair" style="margin-top:6px"><button class="sm" data-b data-c="#ff9a3c" data-do="edures" data-v="video">ویدئوهای آموزشی</button><button class="sm" data-b data-c="#2ec4b6" data-do="edures" data-v="podcast">پادکست‌ها</button><button class="sm" data-b data-c="#4c8dff" data-do="edures" data-v="pdf">جزوه‌ها (PDF)</button></div></div>';
  } else hd = '<div class="box bar"><div class="bt">' + mp('text', 'cm', 'chat') + nb + '</div></div>';
  $('p-chat').innerHTML = hd + (mo.length ? '' : '<div class="note">هیچ مدل متنی فعال نیست: «در انتظار اتصال سرویس». توسعه‌دهنده باید از پنل مدیریت کلید را آزمایش و مدل‌ها را دریافت کند.</div>') +
    '<div id="msgs"></div><div class="upload-meter" id="upload-meter" hidden><div class="upload-track"><i id="upload-fill"></i></div><small id="upload-label">در حال ارسال فایل...</small></div><div class="inp"><button class="ib" data-b data-c="#2ec4b6" data-do="attach" aria-label="پیوست">' + ic('clip') + '</button>' + (SEARCH ? '<button class="ib' + (WEB ? ' wb' : '') + '" id="wbtn" data-b data-c="#4c8dff" data-do="web" aria-label="جستجوی اینترنت">' + ic('globe') + '</button>' : '') + '<textarea id="ci" placeholder="' + (EDU.on ? 'درس یا سؤال خود را بنویسید' : 'پیام خود را بنویسید') + '"></textarea><button class="ib" data-b data-c="#6c5cff" data-do="send" aria-label="ارسال" style="background:var(--pr);color:#fff">' + ic('send') + '</button></div>';
  loadMsgs();
}
chat = function () { loadModels(drawChat); };
function sse(payload, on, onProgress) {
  return new Promise(function (resolve, reject) {
    var xhr = new XMLHttpRequest(), seen = 0, buf = '', failed = false;
    function feed(t) {
      buf += t;
      var p;
      while ((p = buf.indexOf('\n\n')) > -1) {
        var ev = buf.slice(0, p); buf = buf.slice(p + 2);
        if (ev.indexOf('data: ') === 0) { try { on(JSON.parse(ev.slice(6))); } catch (e) { } }
      }
    }
    xhr.open('POST', '/api/chat', true);
    xhr.withCredentials = true;
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.upload.onprogress = function (e) {
      if (onProgress && e.lengthComputable) onProgress(Math.round(e.loaded / e.total * 100), e.loaded, e.total);
      else if (onProgress) onProgress(null, e.loaded, e.total || 0);
    };
    xhr.onprogress = function () {
      var t = xhr.responseText.slice(seen); seen = xhr.responseText.length; feed(t);
    };
    xhr.onerror = function () { if (!failed) { failed = true; reject(new Error('اتصال به سرور برقرار نشد')); } };
    xhr.onload = function () {
      if (failed) return;
      var rest = xhr.responseText.slice(seen); if (rest) feed(rest);
      if (xhr.status < 200 || xhr.status >= 300) {
        var j = {}; try { j = JSON.parse(xhr.responseText); } catch (e) { }
        var er = new Error(j.error || ('خطا ' + xhr.status)); er.refresh = j.refresh; reject(er); return;
      }
      resolve();
    };
    xhr.send(JSON.stringify(payload));
  });
}

function sendChat() {
  if (CH.busy) return;
  var ta = $('ci'), mid = EDU.on ? '0' : getPick('cm'), txt = ta.value.trim();
  if (!txt) return;
  if (!mid) { toast('مدلی در دسترس نیست'); return; }
  if (EDU.on && edsOf(EDU.section).grades.length && !EDU.grade) { toast('پایه را انتخاب کنید'); return; }
  CH.busy = true; ta.value = '';
  var um = addMsg('u', txt), am = addMsg('a', ''), out = am.querySelector('.t');
  var raw = '', cands = [], srcs = [], imgs = [], trunc = false, ferr = '', tm = null;
  out.innerHTML = '<span class="dots"><span></span><span></span><span></span></span>';
  var p = { content: txt };
  if (!EDU.on) p.model_id = +mid;
  if (WEB) p.web = true;
  if (CH.id) p.chat_id = CH.id; else if (EDU.on) p.ctx = { section: EDU.section, grade: EDU.grade };
  if (CH.editFrom) { p.edit_from = CH.editFrom; CH.editFrom = null; }
  function paint() { tm = null; renderMd(out, raw, false); var b = $('msgs'); b.scrollTop = b.scrollHeight; }
  sse(p, function (o) {
    if (o.chat_id) CH.id = o.chat_id;
    if (o.user_msg_id) um.setAttribute('data-id', o.user_msg_id); if (o.attachments) renderMessageAttachments(um, o.attachments);
    if (o.cands) cands = o.cands;
    if (o.sources) srcs = o.sources;
    if (o.images) imgs = o.images;
    if (o.t) { raw += o.t; if (!tm) tm = setTimeout(paint, 90); }
    if (o.truncated) trunc = true;
    if (o.error) ferr = o.error;
    if (o.assistant_msg_id) am.setAttribute('data-id', o.assistant_msg_id);
  }, function (pct) {
    var meter = $('upload-meter'), fill = $('upload-fill'), label = $('upload-label');
    if (!meter) return;
    meter.hidden = false;
    if (pct !== null && fill) fill.style.width = pct + '%';
    if (label) label.textContent = pct === null ? 'در حال ارسال فایل...' : 'ارسال پیوست: ' + pct + '٪';
  }).catch(function (e) {
    ferr = e.message;
    if (e.refresh) loadModels(function () { delete PICK.cm; var s2 = $('cm'); if (s2) s2.outerHTML = mp('text', 'cm', 'chat'); });
  }).then(function () {
    CH.busy = false; if (tm) clearTimeout(tm); var umeter = $('upload-meter'); if (umeter) umeter.hidden = true;
    if (raw) { renderMd(out, raw, true); am.setAttribute('data-raw', raw); resolveMedia(out, cands, imgs); extras(am, srcs, trunc || !!ferr, ferr); }
    else if (ferr) { am.className = 'm e'; out.textContent = ferr; }
    else if (am.parentNode) am.parentNode.removeChild(am);
    addActs(um, 'u'); if (am.className === 'm a') addActs(am, 'a');
    var b = $('msgs'); if (b) b.scrollTop = b.scrollHeight;
  });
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
  return '<button class="sm page-back" data-do="backpage">‹ بازگشت</button><div class="box"><div style="display:flex;align-items:center"><span class="ic" style="width:44px;height:44px;border-radius:13px;display:flex;align-items:center;justify-content:center;color:#fff;margin-left:12px;background:' + CT[i].c + '">' + ic(f[2]) + '</span><div><b>' + f[0] + '</b><br><small style="color:var(--mu)">' + f[1] + '</small></div></div></div>';
}
var CUR = null;
function drawFeat(i, k) {
  var kd = kindOf(i, k); CUR = { i: i, k: k };
  if (kd === 'chat') { go('chat'); return; }
  var h = head(i, k);
  if (kd === 'pending') { $('p-feat').innerHTML = h + '<div class="note">این قابلیت هنوز پیاده‌سازی/متصل نشده است: «در انتظار اتصال سرویس». فعال‌نما نشده است.</div>'; show('feat'); return; }
  var vo = kd === 'tts' || kd === 'stt', mk = kd === 'text' ? 'text' : vo ? 'audio' : kd, none = !modelsOf(mk).length && !vo;
  if (none) h += '<div class="note">مدل فعالی برای این قابلیت وجود ندارد: «در انتظار اتصال سرویس».' + (kd === 'video' ? ' (ویدئو از طریق Replicate)' : '') + '</div>';
  h += '<div class="box">' + (vo ? '<small style="color:var(--mu);display:block;margin-bottom:6px">می‌توانید بدون مدل، با امکانات رایگان خود دستگاه کار کنید.</small>' : '') + mp(mk, 'fm', kd === 'text' ? roleFor(CT[i].f[k][0]) : (vo ? kd : null), vo);
  if (kd === 'text') h += '<textarea id="fp" placeholder="متن یا درخواست خود را بنویسید"></textarea><div class="pair"><button class="btn g" data-b data-c="#2ec4b6" data-do="attach2">پیوست فایل متنی</button><button class="btn" data-b data-c="' + CT[i].c + '" data-do="textrun">اجرا</button></div>';
  if (kd === 'image') h += '<textarea id="fp" placeholder="تصویر را توصیف کنید"></textarea><h3>نسبت تصویر</h3>' + opts(['1:1', '16:9', '9:16'], 0).replace(/data-o/g, 'data-o data-g="size"') + '<button class="btn" data-b data-c="' + CT[i].c + '" data-do="imggen">تولید</button>';
  if (kd === 'video') h += '<textarea id="fp" placeholder="ویدئو را توصیف کنید"></textarea><h3>نسبت تصویر</h3>' + opts(['16:9', '9:16', '1:1'], 0).replace(/data-o/g, 'data-o data-g="size"') + '<h3>مدت (ثانیه؛ بسته به مدل)</h3>' + opts(['5', '10'], 0).replace(/data-o/g, 'data-o data-g="dur"') +
    '<button class="btn g" style="margin-bottom:10px" data-b data-c="#ff9a3c" data-do="refpick" id="refb">' + (kd === 'video' && CT[i].f[k][0] === 'ویدئو از تصویر' ? 'آپلود تصویر مرجع (لازم)' : 'آپلود تصویر مرجع (اختیاری)') + '</button><button class="btn" data-b data-c="' + CT[i].c + '" data-do="vidgen">تولید</button>';
  if (kd === 'tts') h += '<textarea id="fp" placeholder="متنی که می‌خواهید خوانده شود"></textarea><div class="pair"><button class="btn g" data-b data-c="#2ec4b6" data-do="ttsdev">با صدای دستگاه (رایگان)</button><button class="btn" data-b data-c="#2ec4b6" data-do="ttsgen">ساخت فایل صوتی</button></div>';
  if (kd === 'stt') h += '<div class="pair"><button class="btn" id="recb" data-b data-c="#2ec4b6" data-do="sttstart">شروع ضبط</button><button class="btn g" id="srb" data-b data-c="#4c8dff" data-do="srstart">تشخیص با دستگاه (رایگان)</button></div><textarea id="sttout" placeholder="متن تشخیص‌داده‌شده اینجا می‌آید" style="margin-top:10px"></textarea><button class="btn g" data-b data-c="#6c5cff" data-do="sttcopy">کپی متن</button>';
  h += '</div><div class="box" id="out" style="display:none"></div>';
  $('p-feat').innerHTML = h; show('feat'); REF = null;
}
feat = function (i, k) { loadModels(function () { drawFeat(i, k); }); };
var REF = null;
function sel(g) { var e = document.querySelector('#p-feat .opt.on[data-g="' + g + '"]'); return e ? e.textContent : ''; }
function outBox(html) { clearInterval(GT); var o = $('out'); o.style.display = 'block'; o.innerHTML = html; return o; }
function textRun() {
  var t = CT[CUR.i].f[CUR.k][0], txt = $('fp').value.trim(), mid = getPick('fm');
  if (!txt || !mid) { toast(mid ? 'متن را وارد کنید' : 'مدلی در دسترس نیست'); return; }
  var o = outBox('<div class="dots"><span></span><span></span><span></span></div>'); var first = true, acc_ = '';
  sse({ model_id: +mid, content: TP[t] + '\n\n' + txt }, function (e) {
    if (e.t) { if (first) { o.innerHTML = '<span id="tr" style="white-space:pre-wrap;line-height:26px;display:block"></span><button class="btn g" style="margin-top:10px" data-b data-c="#6c5cff" data-do="textcopy">کپی نتیجه</button>'; first = false; } acc_ += e.t; $('tr').textContent = acc_; }
    if (e.error) { o.innerHTML = '<div class="note">' + esc(e.error) + '</div>'; first = false; }
  }).catch(function (e) { o.innerHTML = '<div class="note">' + esc(e.message) + '</div>'; });
}
function genLoader(m0) { return '<div class="gen"><div class="shapes"><i class="s1"></i><i class="s2"></i><i class="s3"></i><i class="s4"></i></div><div class="gt" id="gt">' + m0 + '</div><div class="prog"><i></i></div></div>'; }
function outLoad(msgs) {
  outBox(genLoader(msgs[0])); var k = 0;
  GT = setInterval(function () { var e = $('gt'); if (!e) { clearInterval(GT); return; } e.textContent = msgs[++k % msgs.length]; }, 2600);
}
function showResult(blob, kind, name) {
  LAST = { blob: blob, name: name, kind: kind };
  var u = URL.createObjectURL(blob);
  if (kind === 'audio') { outBox('<audio class="aud" controls src="' + u + '"></audio><div class="pair" style="margin-top:10px"><button class="btn g" data-b data-c="#2ec4b6" data-do="rsave">ذخیره در دستگاه</button><button class="btn g" data-b data-c="#4c8dff" data-do="rdl">دانلود</button><button class="btn g" data-b data-c="#ff5c8a" data-do="rregen">تولید مجدد</button></div>'); return; }
  outBox((kind === 'video' ? '<div class="pw"><video class="vid" controls playsinline src="' + u + '"></video><button class="fsb" data-do="fs" aria-label="تمام‌صفحه">' + ic('full') + '</button></div>' : '<div class="res" style="border:0;padding:0"><img src="' + u + '" alt=""></div>') +
    '<div class="pair" style="margin-top:10px"><button class="btn g" data-b data-c="#2ec4b6" data-do="rsave">ذخیره در دستگاه</button><button class="btn g" data-b data-c="#4c8dff" data-do="rdl">دانلود</button><button class="btn g" data-b data-c="#ff5c8a" data-do="rregen">تولید مجدد</button></div>');
}
function repGen(mid, prompt, extra, kind, name, msgs) { // Replicate: شروع ← پیگیری ← دریافت فایل
  outLoad(msgs);
  var fail = function (e) { outBox('<div class="note">' + esc(e.message) + '</div>'); };
  api('POST', '/api/media/start', { model_id: +mid, prompt: prompt, extra: extra }).then(function (j) {
    var tries = 0;
    (function poll() {
      if (++tries > 240) { outBox('<div class="note">زمان انتظار تمام شد</div>'); return; }
      setTimeout(function () {
        api('GET', '/api/media/status?model_id=' + mid + '&id=' + encodeURIComponent(j.id)).then(function (s2) {
          if (s2.status === 'succeeded' && s2.output) {
            return fetch('/api/media/fetch?url=' + encodeURIComponent(s2.output), { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('دریافت فایل ناموفق بود'); return r.blob(); }).then(function (b) { showResult(b, kind, name); });
          }
          if (s2.status === 'failed' || s2.status === 'canceled') { outBox('<div class="note">تولید ناموفق بود' + (s2.error ? ': ' + esc(s2.error) : '') + '</div>'); return; }
          poll();
        }).catch(fail);
      }, 3000);
    })();
  }).catch(fail);
}
function imgGen() {
  var p = $('fp').value.trim(), mid = getPick('fm'); if (!p || !mid) { toast(mid ? 'توضیحات را بنویسید' : 'مدلی در دسترس نیست'); return; }
  var m = mById(mid), msgs = ['در حال ساخت تصویر...', 'رنگ‌ها و نورها ترکیب می‌شوند', 'جزئیات اضافه می‌شود', 'لمس نهایی...'];
  if (m && m.pkind === 'replicate') { repGen(mid, p, { aspect_ratio: sel('size') }, 'image', 'coco-' + Date.now() + '.png', msgs); return; }
  outLoad(msgs);
  api('POST', '/api/image', { model_id: +mid, prompt: p, ratio: sel('size') }).then(function (j) { showResult(b64blob(j.b64, j.mime || 'image/png'), 'image', 'coco-' + Date.now() + (/jpe?g/.test(j.mime || '') ? '.jpg' : '.png')); }).catch(function (e) { outBox('<div class="note">' + esc(e.message) + '</div>'); });
}
function vidGen() {
  var p = $('fp').value.trim(), mid = getPick('fm'); if (!p || !mid) { toast(mid ? 'توضیحات را بنویسید' : 'مدلی در دسترس نیست'); return; }
  if (CT[CUR.i].f[CUR.k][0] === 'ویدئو از تصویر' && !REF) { toast('تصویر مرجع را انتخاب کنید'); return; }
  var ex = { aspect_ratio: sel('size'), duration: sel('dur') }; if (REF) ex.image = REF;
  repGen(mid, p, ex, 'video', 'coco-' + Date.now() + '.mp4', ['درخواست ارسال شد...', 'صحنه‌ها آماده می‌شوند', 'فریم‌ها ساخته می‌شوند (ممکن است چند دقیقه طول بکشد)', 'در حال کنار هم چیدن ویدئو']);
}
function ttsGen() {
  var t = $('fp').value.trim(), mid = getPick('fm');
  if (!t) { toast('متن را بنویسید'); return; }
  if (!mid) { toast('مدل صوتی فعال نیست؛ از «با صدای دستگاه» استفاده کنید'); return; }
  var m = mById(mid), msgs = ['در حال ساخت صدا...', 'گفتار آماده می‌شود', 'لمس نهایی...'];
  if (m && m.pkind === 'replicate') { repGen(mid, t, {}, 'audio', 'coco-' + Date.now() + '.mp3', msgs); return; }
  outLoad(msgs);
  api('POST', '/api/audio/tts', { model_id: +mid, text: t }).then(function (j) { showResult(b64blob(j.b64, j.mime || 'audio/mpeg'), 'audio', 'coco-' + Date.now() + '.mp3'); }).catch(function (e) { outBox('<div class="note">' + esc(e.message) + '</div>'); });
}
function regen() { var k = CUR && kindOf(CUR.i, CUR.k); if (k === 'image') imgGen(); else if (k === 'video') vidGen(); else if (k === 'tts') ttsGen(); }
function speakDev(txt) { // صدای رایگان خود دستگاه (بدون سرور)
  if (!window.speechSynthesis) { toast('خواندن متن در این دستگاه پشتیبانی نمی‌شود'); return; }
  var u = new SpeechSynthesisUtterance(txt), v = speechSynthesis.getVoices().filter(function (x) { return /^fa/i.test(x.lang); })[0];
  u.lang = 'fa-IR'; if (v) u.voice = v; else toast('صدای فارسی روی دستگاه نصب نیست؛ در تنظیمات گوشی «Google Text-to-speech» و زبان فارسی را نصب کنید');
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
var REC = null, SRI = null;
function sttStart() {
  var mid = getPick('fm');
  if (!mid) { toast('مدل گفتار به متن فعال نیست؛ از «تشخیص با دستگاه» استفاده کنید'); return; }
  if (!navigator.mediaDevices || !window.MediaRecorder) { toast('ضبط صدا در این مرورگر پشتیبانی نمی‌شود'); return; }
  navigator.mediaDevices.getUserMedia({ audio: true }).then(function (st) {
    var ch = [], mr = new MediaRecorder(st);
    REC = { mr: mr, t: setTimeout(sttStop, 90000) };
    mr.ondataavailable = function (e) { if (e.data && e.data.size) ch.push(e.data); };
    mr.onstop = function () {
      st.getTracks().forEach(function (t) { t.stop(); }); if (REC) clearTimeout(REC.t); REC = null;
      var rb = $('recb'); if (rb) { rb.textContent = 'شروع ضبط'; rb.setAttribute('data-do', 'sttstart'); }
      var fr = new FileReader(); fr.onload = function () { sttSend(fr.result, mid); }; fr.readAsDataURL(new Blob(ch, { type: mr.mimeType || 'audio/webm' }));
    };
    mr.start(); $('recb').textContent = 'توقف ضبط'; $('recb').setAttribute('data-do', 'sttstop');
  }).catch(function () { toast('اجازه استفاده از میکروفن داده نشد'); });
}
function sttStop() { if (REC && REC.mr && REC.mr.state !== 'inactive') REC.mr.stop(); }
function sttSend(dataUrl, mid) {
  outLoad(['در حال تبدیل صدا به متن...', 'گوش می‌دهم', 'لمس نهایی...']);
  api('POST', '/api/audio/stt', { model_id: +mid, audio: dataUrl }).then(function (j) { clearInterval(GT); $('out').style.display = 'none'; $('sttout').value = j.text || ''; if (!j.text) toast('صدایی تشخیص داده نشد'); }).catch(function (e) { outBox('<div class="note">' + esc(e.message) + '</div>'); });
}
function srStart() { // تشخیص گفتار رایگان خود دستگاه
  if (SRI) { SRI.stop(); return; }
  if (!SRC) { toast('تشخیص گفتار در این دستگاه پشتیبانی نمی‌شود'); return; }
  var r = new SRC(); r.lang = 'fa-IR'; r.interimResults = true; r.continuous = true;
  r.onresult = function (e) { var t = '', i; for (i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; $('sttout').value = t; };
  r.onerror = function () { toast('تشخیص گفتار متوقف شد'); };
  r.onend = function () { SRI = null; var b = $('srb'); if (b) b.textContent = 'تشخیص با دستگاه (رایگان)'; };
  r.start(); SRI = r; $('srb').textContent = 'توقف تشخیص';
}

/* ---------- حساب کاربری و فایل‌ها ---------- */
acc = function () {
  var el = $('p-acc');
  if (!ME) {
    el.innerHTML = '<div class="box"><h3>ورود به حساب</h3><button class="gb" data-b data-c="#4c8dff" data-do="googlelogin">' + GLOGO + 'ورود با Google</button><div class="dv"><span>یا با ایمیل و رمز عبور</span></div><input id="le" type="email" placeholder="ایمیل" dir="ltr" autocomplete="username"><input id="lp" type="password" placeholder="رمز عبور (حداقل ۸ نویسه)" dir="ltr" autocomplete="current-password"><div class="pair"><button class="btn" data-b data-c="#6c5cff" data-do="emaillogin">ورود</button><button class="btn g" data-b data-c="#6c5cff" data-do="emailreg">ساخت حساب</button></div><div id="lw" style="margin-top:12px"></div></div>';
    return;
  }
  if (!ME.profile_done) {
    el.innerHTML = '<div class="box"><h3>تکمیل پروفایل</h3><input id="pn" placeholder="نام" value="' + esc(ME.name || '') + '"><input id="pu" placeholder="شناسه کاربری (انگلیسی)" dir="ltr"><label style="font-size:12px;color:var(--mu)">تاریخ تولد (اختیاری)</label><input id="pb" type="date"><button class="btn" data-b data-c="#6c5cff" data-do="saveprofile">ذخیره</button></div>'; return;
  }
  el.innerHTML = '<div class="box"><h3>پروفایل</h3><table class="tbl"><tr><td>ایمیل</td><td dir="ltr">' + esc(ME.email) + '</td></tr><tr><td>نام</td><td>' + esc(ME.name) + '</td></tr><tr><td>شناسه کاربری</td><td dir="ltr">' + esc(ME.username) + '</td></tr><tr><td>تاریخ تولد</td><td>' + fdate(ME.birth_date) + '</td></tr><tr><td>تاریخ عضویت</td><td>' + fdate(ME.created_at) + '</td></tr><tr><td>نوع دسترسی</td><td>' + (ME.is_admin ? 'مدیر' : 'رایگان') + '</td></tr></table></div>' +
    '<div class="note" style="margin-bottom:10px">تمام امکانات کوکو برای همه کاربران رایگان است.</div><button class="btn g" style="margin-bottom:10px" data-b data-c="#6c5cff" data-act="set">تنظیمات</button><button class="btn g" data-b data-c="#ff5c8a" data-do="logout">خروج</button>';
 };
function infoPage(t, h) { $('p-info').innerHTML = '<button class="sm page-back" data-do="backpage">‹ بازگشت</button><div class="box"><h3>' + t + '</h3>' + h + '</div>'; show('info'); }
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
  h += '<h3>به‌زودی</h3><div class="grid"><button class="card" data-b data-c="#e9a319" data-do="soon"><span class="ic" style="background:#e9a319">' + ic('chart') + '</span><b>ارز</b><small>قیمت و تبدیل ارز</small><em>بزودی</em></button><button class="card" data-b data-c="#d4a017" data-do="soon"><span class="ic" style="background:#d4a017">' + ic('star') + '</span><b>خرید و فروش طلا</b><small>قیمت لحظه‌ای و معامله</small><em>بزودی</em></button></div>';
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
function fsReq(el) { var f = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen; if (f) { try { var p = f.call(el); if (p && p.catch) p.catch(function () { }); } catch (e) { } } }
function fsToggle(w) { if (document.fullscreenElement || document.webkitFullscreenElement) { var x = document.exitFullscreen || document.webkitExitFullscreen; if (x) x.call(document); } else fsReq(w); }
// فقط پخش درون‌برنامه‌ای (بدون دکمه دانلود) و تمام‌صفحه؛ هیچ فایلی روی سرور ما نیست
function playIn(el, u, auto) {
  el.innerHTML = ''; var e = embedOf(u), x, w = document.createElement('div'); w.className = 'pw';
  if (!e) { x = document.createElement('a'); x.href = u; x.target = '_blank'; x.rel = 'noopener noreferrer'; x.textContent = 'باز کردن لینک پخش'; x.className = 'sm'; el.appendChild(x); return; }
  if (e.t === 'f') {
    x = document.createElement('iframe');
    var isYT = /youtube/.test(e.src);
    x.src = e.src + (auto && isYT ? '&autoplay=1' : '');
    x.className = 'ifr';
    x.setAttribute('allow', 'fullscreen; autoplay; encrypted-media; picture-in-picture');
    x.setAttribute('allowfullscreen', '');
    if (isYT) {
      x.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    } else {
      x.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
    }
    if (e.h) x.style.height = e.h + 'px';
  }
  else { x = document.createElement(e.t === 'v' ? 'video' : 'audio'); x.controls = true; x.preload = 'none'; x.setAttribute('controlsList', 'nodownload'); x.setAttribute('playsinline', ''); if (e.t === 'v') x.disablePictureInPicture = true; x.oncontextmenu = function () { return false; }; x.className = e.t === 'v' ? 'vid' : 'aud'; x.src = e.src; }
  w.appendChild(x);
  if (e.t !== 'a') {
    var fb = document.createElement('button'); fb.className = 'fsb'; fb.innerHTML = ic('full'); fb.setAttribute('data-do', 'fs'); fb.setAttribute('aria-label', 'تمام‌صفحه'); w.appendChild(fb);
    if (e.t === 'v') x.addEventListener('play', function () { if (!document.fullscreenElement && !document.webkitFullscreenElement) fsReq(w); });
  }
  el.appendChild(w); if (auto) fsReq(w);
}

/* ---------- نمایش خوانا: Markdown ساده و امن + رسانه داخل چت ---------- */
function cleanMath(t) {
  var m = /\\[a-zA-Z]+|\\\(|\\\[/.test(t);
  t = t.replace(/\*\*|__/g, '').replace(/\\\(|\\\)|\\\[|\\\]/g, '');
  if (m) t = t.replace(/\$\$?/g, '');
  return t.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)').replace(/\\sqrt\{([^{}]*)\}/g, '√($1)').replace(/\\text\{([^{}]*)\}/g, '$1').replace(/\\(left|right|,|;|!)/g, '')
    .replace(/\\times/g, '×').replace(/\\cdot/g, '·').replace(/\\div/g, '÷').replace(/\\pm/g, '±').replace(/\\leq?/g, '≤').replace(/\\geq?/g, '≥').replace(/\\neq/g, '≠').replace(/\\approx/g, '≈').replace(/\\infty/g, '∞').replace(/\\pi/g, 'π').replace(/\\theta/g, 'θ').replace(/\\(rightarrow|to)/g, '→').replace(/\\(circ|degree)/g, '°')
    .replace(/\^2/g, '²').replace(/\^3/g, '³').replace(/\{|\}/g, function (c) { return m ? '' : c; });
}
function mdInline(parent, t) {
  var re = /(\[[^\]]+\]\(https?:\/\/[^)\s]+\)|https?:\/\/[^\s)<>"]+|\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g, last = 0, m, n, tok, lm;
  while ((m = re.exec(t))) {
    if (m.index > last) parent.appendChild(document.createTextNode(cleanMath(t.slice(last, m.index))));
    tok = m[0];
    if ((lm = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(tok))) { n = document.createElement('a'); n.href = lm[2]; n.target = '_blank'; n.rel = 'noopener noreferrer'; n.textContent = lm[1]; }
    else if (/^https?:\/\//.test(tok)) { n = document.createElement('a'); n.href = tok; n.target = '_blank'; n.rel = 'noopener noreferrer'; n.textContent = tok.length > 45 ? tok.slice(0, 42) + '…' : tok; n.className = 'lk'; }
    else if (tok.charAt(0) === '`') { n = document.createElement('code'); n.textContent = tok.slice(1, -1); }
    else if (tok.indexOf('**') === 0) { n = document.createElement('b'); n.textContent = cleanMath(tok.slice(2, -2)); }
    else { n = document.createElement('i'); n.textContent = cleanMath(tok.slice(1, -1)); }
    parent.appendChild(n); last = m.index + tok.length;
  }
  if (last < t.length) parent.appendChild(document.createTextNode(cleanMath(t.slice(last))));
}
function mdBlock(cls, text) { var d = document.createElement('div'); d.className = cls; mdInline(d, text); return d; }
var MK = /^\s*\[\[\s*(تصویر|ویدیو|ویدئو|پادکست|پی‌دی‌اف|پی دی اف|pdf|image|video|podcast)\s*[:：]\s*(.+?)\s*\]\]\s*$/i;
function renderMd(el, text, final) {
  el.textContent = '';
  var lines = String(text).replace(/\r/g, '').split('\n'), i = 0, n = lines.length, L, mm, d;
  while (i < n) {
    L = lines[i];
    if (/^\s*```/.test(L)) { // کادر قابل‌کپی: متن‌های ادبی/نامه جدا، کد جداگانه
      var lang = ((/^\s*```\s*(\S*)/.exec(L) || [])[1] || '').replace(/[^\w\u0600-\u06FF-]/g, ''), buf = []; i++;
      while (i < n && !/^\s*```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      var tx = !lang || /^(متن|text|txt|lyrics|شعر|آهنگ|داستان|story|poem|نامه|ایمیل|email|مقاله)$/i.test(lang);
      var cc = document.createElement('div'); cc.className = 'cc ' + (tx ? 'tx' : 'cd');
      var hd = document.createElement('div'); hd.className = 'cch';
      var cb = document.createElement('button'); cb.setAttribute('data-do', 'cpblk'); cb.textContent = 'کپی';
      var lb = document.createElement('span'); lb.textContent = tx ? (lang || 'متن') : lang;
      hd.appendChild(cb); hd.appendChild(lb);
      var body = document.createElement(tx ? 'div' : 'pre'); body.className = 'ccb';
      if (tx) body.textContent = buf.join('\n'); else { var cd = document.createElement('code'); cd.textContent = buf.join('\n'); body.appendChild(cd); }
      cc.appendChild(hd); cc.appendChild(body); el.appendChild(cc); continue;
    }
    if (!L.trim() || /^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(L)) { i++; continue; }
    if ((mm = MK.exec(L))) { d = document.createElement('div'); d.className = 'mm'; d.setAttribute('data-k', mm[1]); d.setAttribute('data-a', mm[2]); d.innerHTML = '<div class="sk"></div>'; el.appendChild(d); i++; continue; }
    if ((mm = /^\s*!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)\s*$/.exec(L)) || (mm = /^\s*()(https?:\/\/\S+\.(?:jpe?g|png|webp|gif)(?:\?\S*)?)\s*$/i.exec(L))) { d = document.createElement('div'); d.className = 'mm'; d.setAttribute('data-k', 'mdimg'); d.setAttribute('data-a', mm[2]); d.setAttribute('data-alt', mm[1] || ''); d.innerHTML = '<div class="sk"></div>'; el.appendChild(d); i++; continue; }
    if (/^\s*\[\[/.test(L) && L.indexOf(']]') < 0) { i++; continue; }
    if (/^\s*\|/.test(L)) {
      var tb = document.createElement('table'); tb.className = 'tbl'; var first = true;
      while (i < n && /^\s*\|/.test(lines[i])) {
        var row = lines[i++];
        if (/^[\s|:\-]+$/.test(row) && row.indexOf('-') > -1) continue;
        var tr = document.createElement('tr'), cells = row.replace(/^\s*\||\|\s*$/g, '').split('|');
        cells.forEach(function (cx) { var td = document.createElement(first ? 'th' : 'td'); mdInline(td, cx.trim()); tr.appendChild(td); });
        tb.appendChild(tr); first = false;
      }
      var wrap = document.createElement('div'); wrap.style.overflowX = 'auto'; wrap.appendChild(tb); el.appendChild(wrap); continue;
    }
    if ((mm = /^\s{0,3}#{1,6}\s*(.+)$/.exec(L))) { el.appendChild(mdBlock('h', mm[1])); i++; continue; }
    if ((mm = /^\s*([-*•])\s+(.+)$/.exec(L))) { d = mdBlock('ln', mm[2]); var sp = document.createElement('span'); sp.className = 'n'; sp.textContent = '•'; d.insertBefore(sp, d.firstChild); el.appendChild(d); i++; continue; }
    if ((mm = /^\s*([0-9۰-۹]{1,3})\s*[.)\-]\s+(.+)$/.exec(L))) { d = mdBlock('ln', mm[2]); var sn = document.createElement('span'); sn.className = 'n'; sn.textContent = mm[1] + '.'; d.insertBefore(sn, d.firstChild); el.appendChild(d); i++; continue; }
    el.appendChild(mdBlock('p', L.replace(/^\s*>\s?/, ''))); i++;
  }
}
function libRes(d, id) {
  function show(x) {
    if (!/^https:\/\//.test(x.url)) { d.remove(); return; }
    d.innerHTML = ''; var t = document.createElement('b'); t.textContent = x.title; d.appendChild(t);
    var c = document.createElement('div'); d.appendChild(c);
    if (x.kind === 'pdf') { var a = document.createElement('a'); a.className = 'sm'; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.href = x.url; a.textContent = 'مشاهده جزوه (PDF)'; c.style.marginTop = '6px'; c.appendChild(a); }
    else playIn(c, x.url, false);
    if (x.has_download) { var bt = document.createElement('button'); bt.className = 'sm'; bt.setAttribute('data-do', 'resdl'); bt.setAttribute('data-id', x.id); bt.textContent = 'دریافت لینک دانلود'; d.appendChild(bt); }
  }
  if (RES2[id]) return show(RES2[id]);
  api('GET', '/api/edu/resource/' + id).then(function (j) { RES2[id] = j.resource; show(j.resource); }).catch(function () { d.remove(); });
}
function imgCard(d, q) {
  api('GET', '/api/edu/image?q=' + encodeURIComponent(q)).then(function (j) {
    var x = j.image; if (!x || !/^https:\/\//.test(x.url)) { d.remove(); return; }
    d.innerHTML = ''; var f = document.createElement('figure'), im = document.createElement('img'), c = document.createElement('figcaption');
    im.src = x.url; im.alt = q; im.setAttribute('loading', 'lazy'); im.addEventListener('click', function () { fsReq(f); });
    c.textContent = x.title + (x.license ? ' · ' + x.license : '');
    if (/^https:\/\/commons\.wikimedia\.org\//.test(x.page || '')) { c.appendChild(document.createTextNode(' · ')); var a = document.createElement('a'); a.href = x.page; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = 'منبع (Wikimedia)'; c.appendChild(a); }
    f.appendChild(im); f.appendChild(c); d.appendChild(f);
  }).catch(function () { d.remove(); });
}
// نشانه‌های هوش مصنوعی را به تصویر/ویدیو/پادکست/جزوه تبدیل می‌کند؛ ویدیوی یوتیوب فقط اگر در فهرست یافت‌شده باشد
function showImg(d, url, cap, page) {
  if (!/^https:\/\//.test(url)) { d.remove(); return; }
  d.innerHTML = ''; var f = document.createElement('figure'), im = document.createElement('img'), c = document.createElement('figcaption');
  im.setAttribute('referrerpolicy', 'no-referrer'); im.setAttribute('loading', 'lazy'); im.alt = cap || ''; im.src = url;
  im.onerror = function () { d.remove(); }; im.addEventListener('click', function () { fsReq(f); });
  c.textContent = cap || '';
  if (page && /^https:\/\//.test(page)) { c.appendChild(document.createTextNode(' · ')); var a = document.createElement('a'); a.href = page; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = 'منبع'; c.appendChild(a); }
  f.appendChild(im); if (cap) f.appendChild(c); d.appendChild(f);
}
function resolveMedia(root, cands, imgs) {
  [].forEach.call(root.querySelectorAll('.mm:not([data-done])'), function (d) {
    d.setAttribute('data-done', '1');
    var k = d.getAttribute('data-k'), a = d.getAttribute('data-a'), m;
    if (k === 'mdimg') { // در پخش زنده فقط تصاویر یافت‌شده توسط خود سرور؛ در تاریخچه، سرور قبلاً بررسی کرده
      var okU = imgs ? (imgs.some(function (x) { return x.url === a; }) || /^https:\/\/upload\.wikimedia\.org\//.test(a)) : true;
      if (okU) showImg(d, a, d.getAttribute('data-alt')); else d.remove();
      return;
    }
    if ((m = /^img:(\d{1,2})$/.exec(a)) && /تصویر|image/i.test(k)) { var x = imgs && imgs[+m[1] - 1]; if (x) showImg(d, x.url, x.title); else d.remove(); return; }
    if (/تصویر|image/i.test(k)) { imgCard(d, a.slice(0, 100)); return; }
    if ((m = /^(yt|ap):([\w-]{4,12})$/.exec(a))) { if (cands && cands.indexOf(a) < 0) d.remove(); else { d.innerHTML = ''; playIn(d, m[1] === 'yt' ? 'https://youtu.be/' + m[2] : 'https://www.aparat.com/v/' + m[2], false); } return; }
    if (/^\d{1,9}$/.test(a)) libRes(d, +a); else d.remove();
  });
}
function extras(am, srcs, trunc, err) {
  if (srcs && srcs.length) {
    var s = document.createElement('div'); s.className = 'src'; s.appendChild(document.createTextNode('منابع: '));
    srcs.forEach(function (x, i) { if (!/^https?:\/\//.test(x.url)) return; var a = document.createElement('a'); a.href = x.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = '[' + (i + 1) + '] ' + String(x.title).slice(0, 40); s.appendChild(a); s.appendChild(document.createTextNode('  ')); });
    am.appendChild(s);
  }
  if (err) { var e = document.createElement('div'); e.className = 'src er'; e.textContent = err; am.appendChild(e); }
  if (trunc) { var b = document.createElement('button'); b.className = 'sm'; b.setAttribute('data-do', 'cont'); b.textContent = 'ادامه پاسخ'; am.appendChild(b); }
}
function resPage(kind) {
  infoPage(kind === 'video' ? 'ویدئوهای آموزشی' : kind === 'pdf' ? 'جزوه‌های PDF' : 'پادکست‌های آموزشی', '<button class="sm" data-b data-c="#6c5cff" data-do="edubackchat" style="margin-bottom:8px">بازگشت به معلم</button><div id="rl">در حال دریافت...</div>');
  api('GET', '/api/edu/resources?section=' + encodeURIComponent(EDU.section) + '&kind=' + kind + (EDU.grade ? '&grade=' + encodeURIComponent(EDU.grade) : '')).then(function (j) {
    RES = {}; j.resources.forEach(function (x) { RES[x.id] = x; });
    $('rl').innerHTML = j.resources.map(function (x) { return '<div class="lsel" style="display:block"><b>' + esc(x.title) + '</b>' + (x.grade ? ' <span class="pill">پایه ' + esc(x.grade) + '</span>' : '') + '<div class="row" style="margin-top:8px"><button class="sm" data-b data-c="#2ec4b6" data-do="resplay" data-id="' + x.id + '">' + (x.kind === 'pdf' ? 'مشاهده' : 'پخش') + '</button>' + (x.has_download ? '<button class="sm" data-b data-c="#4c8dff" data-do="resdl" data-id="' + x.id + '">دریافت لینک دانلود</button>' : '') + '</div><div id="pl' + x.id + '"></div></div>'; }).join('') || '<div class="empty">هنوز منبعی ثبت نشده است.</div>';
  }).catch(function (e) { $('rl').textContent = e.message; });
}

/* ---------- اعلان‌ها، پشتیبانی، تنظیمات، حالت سبک ---------- */
function urlB64(b) { var p = '', k = (4 - b.length % 4) % 4, i; for (i = 0; i < k; i++) p += '='; var r = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')), o = new Uint8Array(r.length); for (i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; }
function pushOk() { return 'serviceWorker' in navigator && 'PushManager' in window && window.Notification; }
window.cocoRegisterFcmToken = function (token) {
  if (!ME) return Promise.reject(new Error('ابتدا کاربر باید وارد حساب شود'));
  if (typeof token !== 'string' || token.length < 40 || token.length > 4096) return Promise.reject(new Error('توکن دستگاه معتبر نیست'));
  return api('POST', '/api/push/fcm-token', { token: token, platform: 'android' });
};
window.cocoRemoveFcmToken = function (token) {
  if (!ME || typeof token !== 'string') return Promise.resolve();
  return api('DELETE', '/api/push/fcm-token', { token: token }).catch(function () {}).then(function () { logoutNow(); });
};
window.cocoDisableFcmToken = function (token) {
  if (!ME || typeof token !== 'string') return Promise.resolve();
  return api('DELETE', '/api/push/fcm-token', { token: token }).then(function () { settingsPage(); });
};
function pushOff() {
  var native = false;
  if (window.CocoAndroid && window.CocoAndroid.postMessage) {
    try { window.CocoAndroid.postMessage('disablePushToken'); native = true; } catch (e) { }
  }
  var webTask = Promise.resolve();
  if (pushOk()) webTask = navigator.serviceWorker.getRegistration('/').then(function (reg) {
    return reg && reg.pushManager ? reg.pushManager.getSubscription() : null;
  }).then(function (sub) {
    if (!sub) return;
    return api('POST', '/api/push/unsubscribe', { endpoint: sub.endpoint })
      .then(function () { return sub.unsubscribe(); });
  });
  webTask.then(function () { toast(native ? 'درخواست غیرفعال‌سازی اعلان‌ها ارسال شد' : 'اعلان‌های وب غیرفعال شدند'); settingsPage(); })
    .catch(function (e) { toast(e.message || 'غیرفعال‌سازی اعلان‌ها ناموفق بود'); });
}
function pushSub(ask) {
  if (!pushOk()) { if (ask) toast('این WebView از Web Push پشتیبانی نمی‌کند. برای اعلان بومی باید برنامه Android با Firebase Cloud Messaging توکن دستگاه را به window.cocoRegisterFcmToken ارسال کند. اطلاعیه‌ها از زنگوله هم قابل دیدن است.'); return Promise.resolve(); }
  return api('GET', '/api/push/key').then(function (k) {
    if (!k.key) { if (ask) toast('سرور هنوز اعلان Push را آماده نکرده؛ چند ثانیه بعد دوباره امتحان کنید'); return; }
    var perm = Notification.permission === 'granted' ? Promise.resolve('granted') : (ask ? Notification.requestPermission() : Promise.resolve('default'));
    return perm.then(function (p) {
      if (p !== 'granted') { if (ask) toast('اجازه اعلان داده نشد'); return; }
      return navigator.serviceWorker.register('/sw.js').then(function () { return navigator.serviceWorker.ready; })
        .then(function (reg) { return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64(k.key) }); })
        .then(function (sub) { return api('POST', '/api/push/subscribe', { subscription: sub.toJSON() }); })
        .then(function () { if (ask) toast('اعلان‌ها فعال شد'); });
    });
  }).catch(function (e) { if (ask) toast(e.message || 'فعال‌سازی اعلان ناموفق بود'); });
}
function ntfBadge(n) { var b = $('bell'), x = b.querySelector('.bdg'); if (x) b.removeChild(x); if (n > 0) { x = document.createElement('span'); x.className = 'bdg'; x.textContent = n > 9 ? '9+' : n; b.appendChild(x); } }
function pollNtf() { if (!ME) return ntfBadge(0); api('GET', '/api/notifications').then(function (j) { ntfBadge(j.unread); }).catch(function () { }); }
function ntfPage() {
  if (!ME) { toast('ابتدا وارد شوید'); return; }
  infoPage('اعلانات', '<div id="nl">در حال دریافت...</div>');
  api('GET', '/api/notifications').then(function (j) {
    $('nl').innerHTML = j.items.map(function (x) { return '<div class="lsel" style="display:block"><b>' + esc(x.title) + '</b> <small style="color:var(--mu)">' + fdate(x.created_at) + '</small><div style="margin-top:4px;line-height:24px;font-size:13px">' + esc(x.body) + '</div></div>'; }).join('') || '<div class="empty">اعلانی وجود ندارد.</div>';
    api('POST', '/api/notifications/seen', {}).then(function () { ntfBadge(0); }).catch(function () { });
  }).catch(function (e) { $('nl').textContent = e.message; });
}
function supportPage() {
  infoPage('پشتیبانی', '<p style="color:var(--mu);font-size:12.5px;line-height:22px;margin-bottom:10px">مشکل یا پیشنهادتان را بنویسید؛ پاسخ مدیر در بخش اعلانات و همین صفحه نمایش داده می‌شود.</p><input id="ss" placeholder="موضوع"><textarea id="sb" placeholder="شرح مشکل"></textarea><button class="btn" data-b data-c="#6c5cff" data-do="supsend">ارسال برای پشتیبانی</button><h3 style="margin-top:16px">پیام‌های من</h3><div id="st"></div>');
  if (!ME) { $('st').innerHTML = '<div class="empty">برای ارسال پیام وارد شوید.</div>'; return; }
  loadTix();
}
function loadTix() {
  api('GET', '/api/support').then(function (j) {
    $('st').innerHTML = j.tickets.map(function (x) { return '<div class="lsel" style="display:block"><b>' + esc(x.subject) + '</b> <span class="pill">' + (x.status === 'open' ? 'در انتظار پاسخ' : x.status === 'answered' ? 'پاسخ داده شد' : 'بسته') + '</span><div style="color:var(--mu);font-size:12.5px;margin-top:4px;line-height:22px">' + esc(x.body) + '</div>' + (x.reply ? '<div class="note" style="margin:8px 0 0;background:#1a9d5a18;color:#1a9d5a">پاسخ: ' + esc(x.reply) + '</div>' : '') + '</div>'; }).join('') || '<div class="empty">پیامی ارسال نشده است.</div>';
  }).catch(function () { });
}
function isLite() { return document.body.className.indexOf('lite') > -1; }
try { var _ac=JSON.parse(localStorage.getItem('coco-accent')||'null'); if(_ac&&_ac.length===2){document.documentElement.style.setProperty('--g1',_ac[0]);document.documentElement.style.setProperty('--g2',_ac[1]);document.documentElement.style.setProperty('--pr',_ac[0]);} if(localStorage.getItem('coco-hide-preview')==='1')document.body.classList.add('hide-msg-preview'); } catch(e) {}
function applyLite(on) { var c = document.body.className.replace(/\s*\blite\b/g, ''); document.body.className = on ? c + ' lite' : c; }
function settingsPage() {
  var u = ME || {}, avatar = '<div class="set-avatar">' + esc((u.name || u.email || 'ک').charAt(0).toUpperCase()) + '</div>';
  var profile = '<div class="set-profile">' + avatar + '<div class="set-profile-txt"><b>' + esc(u.name || 'کاربر کوکو') + '</b><small dir="ltr">' + esc(u.username ? '@' + u.username : (u.email || 'حساب مهمان')) + '</small></div><button class="sm" data-do="' + (ME ? 'settings-profile' : 'settings-login') + '">' + (ME ? 'ویرایش' : 'ورود') + '</button></div>'; 
  var row = function (id, icon, title, sub, color) { return '<button class="set-row" data-do="' + id + '"><i style="color:' + color + '">' + icon + '</i><span><b>' + title + '</b><small>' + sub + '</small></span><em>‹</em></button>'; };
  var h = '<button class="btn g set-home" data-do="settings-home">↩ بازگشت به صفحه اصلی هوش مصنوعی</button>' + profile + '<div class="set-group">' +
    row('settings-notifications','♧','اعلان‌ها و صداها','فعال‌سازی، وضعیت و مدیریت اعلان‌ها','#fb7185') +
    row('settings-privacy','▣','حریم خصوصی و امنیت','پیش‌نمایش پیام‌ها و وضعیت نشست','#34d399') +
    row('settings-storage','▤','داده‌ها و ذخیره‌سازی','مدیریت فایل‌های ذخیره‌شده روی دستگاه','#38bdf8') +
    row('settings-appearance','◈','ظاهر و پوسته شیشه‌ای','رنگ‌بندی، حالت سبک و حالت روشن/تیره','#a78bfa') +
    '</div><div class="set-foot">Coco AI · نسخه ' + esc((CFG.app && CFG.app.version) || '7.1') + '<br>زبان رابط: فارسی · راست‌چین</div>';
  infoPage('تنظیمات', h);
}
function settingsProfilePage() {
  if(!ME){go('acc');return;}
  var u=ME||{};
  infoPage('حساب و پروفایل','<button class="btn g set-home" data-do="settings-home">بازگشت به صفحه اصلی هوش مصنوعی</button><label>نام نمایشی</label><input id="sp-name" maxlength=60 value="'+esc(u.name||'')+'"><label>شناسه کاربری</label><input id="sp-user" dir="ltr" maxlength=24 value="'+esc(u.username||'')+'"><label>تاریخ تولد (اختیاری)</label><input id="sp-birth" type="date" value="'+esc(u.birth_date||'')+'"><div class="note">ایمیل حساب: '+esc(u.email||'—')+'</div><button class="btn" data-do="settings-save-profile">ذخیره تغییرات پروفایل</button>');
}
function settingsNotificationsPage() {
  infoPage('اعلان‌ها و صداها','<button class="btn g set-home" data-do="settings-home">بازگشت به صفحه اصلی هوش مصنوعی</button><div id="push-state" class="note">در حال بررسی وضعیت سرویس اعلان...</div><button class="btn" data-do="pushon">فعال‌سازی / ثبت اعلان وب</button><button class="btn g" style="margin-top:8px" data-do="pushoff">غیرفعال‌سازی اعلان این دستگاه</button><button class="btn g" style="margin-top:8px" data-do="pushnative">همگام‌سازی اعلان بومی Android</button><p class="set-help">دریافت اعلان پس‌زمینه به مجوز سیستم‌عامل، پشتیبانی Web Push یا اتصال FCM در Wrapper اندروید وابسته است.</p>');
  api('GET','/api/push/status').then(function(j){var e=$('push-state');if(e)e.textContent='وضعیت سرور: '+(j.web_push?'Web Push آماده':'Web Push پیکربندی نیست')+' · اشتراک این حساب: '+(j.web_subscribed?'فعال':'ثبت نشده')+' · FCM: '+(j.native_fcm?(j.native_registered?'توکن ثبت شده':'کلیدها آماده، توکن ثبت نشده'):'تنظیم نشده');}).catch(function(e){var x=$('push-state');if(x)x.textContent='دریافت وضعیت اعلان ناموفق بود: '+e.message;});
}
function settingsAppearancePage() {
  var accents=[['#6c5cff','#18d4c4','بنفش کوکو'],['#7c3aed','#6366f1','بنفش آبی'],['#0f9d8a','#38bdf8','فیروزه‌ای'],['#e64980','#9775fa','صورتی'],['#d97706','#f59e0b','کهربایی']];
  var h='<button class="btn g set-home" data-do="settings-home">بازگشت به صفحه اصلی هوش مصنوعی</button><h3>رنگ پوسته</h3><div class="set-colors">'+accents.map(function(a,i){return '<button data-do="settings-accent" data-id="'+i+'" style="--sw1:'+a[0]+';--sw2:'+a[1]+'"><i></i><small>'+a[2]+'</small></button>';}).join('')+'</div><button class="btn g" style="margin-top:10px" data-act="theme">تغییر حالت روشن / تیره</button><button class="btn g" style="margin-top:8px" data-do="lite" id="litebtn">حالت سبک: '+(isLite()?'روشن':'خاموش')+'</button><p class="set-help">تغییر رنگ و حالت سبک بلافاصله اعمال و روی همین دستگاه ذخیره می‌شود.</p>';
  infoPage('ظاهر و پوسته شیشه‌ای',h);
}
function settingsPrivacyPage() {
  var on=false;try{on=localStorage.getItem('coco-hide-preview')==='1';}catch(e){}
  infoPage('حریم خصوصی و امنیت','<button class="btn g set-home" data-do="settings-home">بازگشت به صفحه اصلی هوش مصنوعی</button><div class="set-row-static"><b>پیش‌نمایش متن گفتگوها</b><small>مخفی‌سازی متن آخرین پیام در فهرست گفتگوهای همین دستگاه</small><button class="sm '+(on?'on':'')+'" data-do="settings-preview">'+(on?'مخفی است':'نمایش داده می‌شود')+'</button></div><div class="set-row-static"><b>نشست فعلی</b><small>حساب: '+esc(ME&&ME.email||'—')+' · ورود امن با نشست سمت سرور</small></div><p class="set-help">این گزینه فقط پیش‌نمایش محلی را کنترل می‌کند و پیام‌های ذخیره‌شده روی سرور یا وضعیت تحویل را تغییر نمی‌دهد.</p>');
}
function settingsStoragePage() {
  infoPage('داده‌ها و ذخیره‌سازی','<button class="btn g set-home" data-do="settings-home">بازگشت به صفحه اصلی هوش مصنوعی</button><div id="storage-info" class="note">در حال محاسبه فایل‌های ذخیره‌شده...</div><button class="btn g" data-do="settings-clear-files">پاک کردن فایل‌های تولیدشده از این دستگاه</button><p class="set-help">این عملیات فقط فایل‌های محلی تولیدشده را پاک می‌کند؛ پیام‌رسان، تاریخچه چت هوش مصنوعی و اطلاعات دیتابیس حذف نمی‌شوند.</p>');
  idbAll().then(function(a){var e=$('storage-info');if(e)e.textContent='تعداد فایل‌های محلی: '+a.length+' · مجموع حجم: '+(a.reduce(function(n,x){return n+(x.blob&&x.blob.size||0);},0)/1048576).toFixed(2)+' مگابایت';}).catch(function(e){var x=$('storage-info');if(x)x.textContent='خواندن فضای ذخیره‌سازی ممکن نیست: '+e.message;});
}



/* ---------- تم‌های مناسبتی متحرک ---------- */
// هر مناسبت: نام، بازه، رنگ حباب، ذرات متحرک (نوع، تعداد)، بنر، پالت و شرط تاریخ (میلادی/شمسی/قمری). مدیر هر تم را از پنل فعال/غیرفعال می‌کند
function PAL(pr, g1, g2, bg, ln, dbg, dcd, dln, glow) {
  return { pr: pr, g1: g1, g2: g2, bg: bg, ln: ln, dbg: dbg, dcd: dcd, dln: dln, edge: 'rgba(' + glow + ',.3)',
    bgi: 'radial-gradient(circle at 85% -5%,rgba(' + glow + ',.26),transparent 42%),radial-gradient(circle at 0% 100%,rgba(' + glow + ',.12),transparent 40%)',
    dbgi: 'radial-gradient(circle at 85% -5%,rgba(' + glow + ',.2),transparent 42%),radial-gradient(circle at 0% 100%,rgba(' + glow + ',.1),transparent 45%)' };
}
var SEASONS = {
  yalda: { name: 'شب یلدا', hint: '۱۰ آذر تا ۵ دی', c: '#ff4d5e', fx: [['p', 7], ['w', 3], ['s', 6]], ban: { t: 'شب یلدا مبارک ✦', s: 'بلندترین شب سال را با انار، هندوانه و کوکو جشن بگیرید', g: 'candle' }, pal: PAL('#d62839', '#8f1230', '#ff7b54', '#fff4f1', '#f1d3d0', '#150812', '#241022', '#3a1c34', '255,123,84'), match: function (d, p) { return p ? (p.m === 9 && p.d >= 10) || (p.m === 10 && p.d <= 5) : (d.getMonth() === 11 && d.getDate() <= 27); } },
  newyear: { name: 'سال نو میلادی', hint: '۲۸ دسامبر تا ۳ ژانویه', c: '#7ec8ff', fx: [['snow', 14], ['s', 4]], ban: { t: 'سال نو مبارک ✦', s: 'سالی پر از موفقیت و شادی', g: '✦' }, pal: PAL('#1d6fd6', '#0b3d91', '#7ec8ff', '#f1f7ff', '#d5e3f5', '#060d1a', '#0f1b30', '#1d2f4d', '126,200,255'), match: function (d) { return (d.getMonth() === 11 && d.getDate() >= 28) || (d.getMonth() === 0 && d.getDate() <= 3); } },
  chaharshanbe: { name: 'چهارشنبه‌سوری', hint: '۲۲ تا ۲۷ اسفند', c: '#ffa200', fx: [['spark', 14], ['s', 3]], ban: { t: 'چهارشنبه‌سوری مبارک', s: 'آتش شادی و روشنایی', g: '✹' }, pal: PAL('#e8590c', '#b02a00', '#ffb703', '#fff6ee', '#f4dcc8', '#160b05', '#24130a', '#3b2415', '255,150,40'), match: function (d, p) { return !!p && p.m === 12 && p.d >= 22 && p.d <= 27; } },
  nowruz: { name: 'نوروز', hint: '۲۸ اسفند تا ۱۳ فروردین', c: '#ff8fb8', fx: [['pet', 12], ['dot', 3], ['s', 3]], ban: { t: 'نوروزتان پیروز ❀', s: 'سال نو مبارک؛ بهار با کوکو شروع می‌شود', g: '❀' }, pal: PAL('#2a9d4a', '#1f8a4c', '#f4b942', '#f3fbf3', '#d7ecd9', '#07130b', '#0f2216', '#1c3a26', '244,185,66'), match: function (d, p) { return !!p && ((p.m === 12 && p.d >= 28) || (p.m === 1 && p.d <= 13)); } },
  muharram: { name: 'ماه محرم', hint: '۱ تا ۱۰ محرم', c: '#8a8a95', fx: [], ban: { t: 'ایام سوگواری', s: 'ماه محرم‌الحرام', g: '◆' }, pal: PAL('#4a4a55', '#18181c', '#6b2d2d', '#f2f2f4', '#dcdce0', '#0b0b0d', '#17171a', '#2a2a30', '90,90,100'), match: function (d, p, h) { return !!h && h.m === 1 && h.d <= 10; } },
  ramadan: { name: 'ماه رمضان', hint: 'ماه ۹ قمری', c: '#ffd166', fx: [['lant', 4], ['s', 8]], ban: { t: 'ماه رمضان مبارک', s: 'ماه مهمانی خدا', g: 'moon' }, pal: PAL('#0f766e', '#134e4a', '#d4a017', '#f1fbf9', '#cfe9e5', '#04100f', '#0a1d1b', '#16322f', '212,160,23'), match: function (d, p, h) { return !!h && h.m === 9; } },
  eid_fitr: { name: 'عید فطر', hint: '۱ تا ۳ شوال', c: '#ffc83d', fx: [['conf', 14], ['s', 3]], ban: { t: 'عید سعید فطر مبارک', s: 'شادی و برکت', g: 'moon' }, pal: PAL('#0f9d58', '#0b6b3a', '#ffc83d', '#f2fbf5', '#d2ebd9', '#05110a', '#0c1f13', '#183a25', '255,200,61'), match: function (d, p, h) { return !!h && h.m === 10 && h.d <= 3; } },
  eid_adha: { name: 'عید قربان', hint: '۹ تا ۱۲ ذی‌الحجه', c: '#e9c46a', fx: [['conf', 10], ['dot', 4]], ban: { t: 'عید سعید قربان مبارک', s: 'قرب و بخشش', g: 'moon' }, pal: PAL('#1b7f5c', '#0f5a40', '#e9c46a', '#f2faf6', '#d2e8de', '#05110d', '#0b1f18', '#17382d', '233,196,106'), match: function (d, p, h) { return !!h && h.m === 12 && h.d >= 9 && h.d <= 12; } },
  ghadir: { name: 'عید غدیر', hint: '۱۷ تا ۱۹ ذی‌الحجه', c: '#7bd88f', fx: [['dot', 8], ['s', 5]], ban: { t: 'عید غدیر خم مبارک', s: 'جشن ولایت', g: '✦' }, pal: PAL('#2d9d78', '#146c52', '#ffd166', '#f1fbf7', '#d0eadf', '#04120d', '#0a2018', '#143a2c', '255,209,102'), match: function (d, p, h) { return !!h && h.m === 12 && h.d >= 17 && h.d <= 19; } },
  nimeshaban: { name: 'نیمه شعبان', hint: '۱۴ تا ۱۶ شعبان', c: '#b197fc', fx: [['dot', 10], ['s', 6]], ban: { t: 'میلاد امام زمان (عج) مبارک', s: 'نیمه شعبان، جشن چراغانی', g: '✦' }, pal: PAL('#7048e8', '#4527b3', '#ffd166', '#f6f2ff', '#ddd3f5', '#0a0614', '#150e26', '#291d47', '177,151,252'), match: function (d, p, h) { return !!h && h.m === 8 && h.d >= 14 && h.d <= 16; } },
  mother: { name: 'روز مادر', hint: '۱۹ تا ۲۱ جمادی‌الثانی', c: '#ff8fb8', fx: [['fl', 10], ['pet', 6]], ban: { t: 'روز مادر مبارک', s: 'مادر، مهربان‌ترین هدیه', g: '❀' }, pal: PAL('#e64980', '#c2255c', '#ffa8c5', '#fff3f8', '#f5d5e3', '#14070d', '#240f19', '#3c1b2b', '255,143,184'), match: function (d, p, h) { return !!h && h.m === 6 && h.d >= 19 && h.d <= 21; } },
  father: { name: 'روز پدر', hint: '۱۲ تا ۱۴ رجب', c: '#74c0fc', fx: [['dot', 8], ['s', 6]], ban: { t: 'روز پدر مبارک', s: 'پدر، تکیه‌گاه خانه', g: '✦' }, pal: PAL('#1971c2', '#0b4f9c', '#74c0fc', '#f1f7ff', '#d5e3f5', '#060d1a', '#0f1b30', '#1d2f4d', '116,192,252'), match: function (d, p, h) { return !!h && h.m === 7 && h.d >= 12 && h.d <= 14; } },
  autumn: { name: 'پاییز', hint: 'مهر تا ۹ آذر', c: '#ffa94d', fx: [['leaf', 14]], ban: { t: 'پاییزتان زیبا', s: 'فصل برگ‌های رنگی', g: '❦' }, pal: PAL('#d9480f', '#a63d00', '#ffa94d', '#fff6ee', '#f4dcc8', '#160b05', '#24130a', '#3b2415', '255,169,77'), match: function (d, p) { return !!p && (p.m === 7 || p.m === 8 || (p.m === 9 && p.d < 10)); } },
  winter: { name: 'زمستان', hint: 'بعد از یلدا تا ۲۱ اسفند', c: '#a5d8ff', fx: [['snow', 14]], ban: { t: 'زمستان مهربان', s: 'گرم بمانید', g: '❄' }, pal: PAL('#1c7ed6', '#0b4f9c', '#a5d8ff', '#f1f7ff', '#d5e3f5', '#060d1a', '#0f1b30', '#1d2f4d', '165,216,255'), match: function (d, p) { return !!p && ((p.m === 10 && p.d > 5) || p.m === 11 || (p.m === 12 && p.d <= 21)); } }
};
var ACT_SEASON = null, PREVIEW = null;
function calParts(d, cal) { try { var o = {}; new Intl.DateTimeFormat('en-US-u-ca-' + cal + '-nu-latn', { month: 'numeric', day: 'numeric' }).formatToParts(d).forEach(function (x) { o[x.type] = +x.value; }); return o.month && o.day ? { m: o.month, d: o.day } : null; } catch (e) { return null; } }
function seasonFor(mode) {
  if (PREVIEW) return PREVIEW;
  if (mode === 'none') return null;
  if (mode && SEASONS[mode]) return mode;
  var d = new Date(), p = calParts(d, 'persian'), h = calParts(d, 'islamic-umalqura'), on = CFG.app && CFG.app.themes_on, k;
  for (k in SEASONS) { if (on && on.indexOf(k) < 0) continue; try { if (SEASONS[k].match(d, p, h)) return k; } catch (e) { } }
  return null;
}
function themeCss(t) {
  var p = t.pal;
  return 'body.th{--pr:' + p.pr + ';--g1:' + p.g1 + ';--g2:' + p.g2 + ';--bg:' + p.bg + ';--ln:' + p.ln + ';background:' + p.bgi + ',var(--bg)}body.th.dark{--bg:' + p.dbg + ';--cd:' + p.dcd + ';--ln:' + p.dln + ';--mu:#b3b6c8;--tx:#f4f4fa;background:' + p.dbgi + ',var(--bg)}body.th #top{border-bottom:2px solid ' + p.pr + '}body.th #nav button.on{color:' + p.pr + '}body.th .card{border-color:' + p.edge + '}';
}
function buildFx(list) { // ذرات متحرک پشت محتوا و بدون اثر روی لمس
  var fx = $('fx'), CO = ['#ff6b6b', '#ffd166', '#4dd4ac', '#4c8dff', '#c77dff'];
  fx.innerHTML = '';
  list.forEach(function (it) {
    var t = it[0], n = it[1], i, e;
    for (i = 0; i < n; i++) {
      e = document.createElement('i'); e.className = 'fx ' + t; e.style.left = (t === 'lant' ? ((i + 0.5) / n * 92) : Math.random() * 94) + '%';
      if (t === 's') { e.textContent = '✦'; e.style.top = (4 + Math.random() * 60) + '%'; e.style.fontSize = (10 + Math.random() * 10) + 'px'; e.style.animationDuration = (2 + Math.random() * 3) + 's'; e.style.animationDelay = (-Math.random() * 4) + 's'; }
      else if (t === 'lant') { e.style.animationDuration = (2.5 + Math.random() * 1.5) + 's'; e.style.animationDelay = (-Math.random() * 3) + 's'; }
      else { e.style.setProperty('--sc', (0.7 + Math.random() * 0.7).toFixed(2)); e.style.animationDuration = (9 + Math.random() * 10) + 's'; e.style.animationDelay = (-Math.random() * 18) + 's'; if (t === 'fl') e.textContent = '✿'; if (t === 'conf') e.style.background = CO[i % CO.length]; }
      fx.appendChild(e);
    }
  });
}
function applySeason() {
  var k = seasonFor((CFG.app && CFG.app.theme) || 'auto'), fx = $('fx'), st = $('thstyle');
  document.body.className = document.body.className.replace(/\s*\bth\b/g, '');
  fx.innerHTML = ''; window.THEME_C = null; ACT_SEASON = k;
  if (!st) { st = document.createElement('style'); st.id = 'thstyle'; document.head.appendChild(st); }
  st.textContent = '';
  if (!k) return;
  var t = SEASONS[k]; st.textContent = themeCss(t); document.body.className += ' th'; window.THEME_C = t.c;
  if (!isLite() && t.fx.length) buildFx(t.fx);
}
function seasonBanner() {
  if (!ACT_SEASON) return '';
  var b = SEASONS[ACT_SEASON].ban; if (!b) return '';
  var g = b.g === 'candle' ? '<span class="candle"><i></i></span>' : b.g === 'moon' ? '<span class="moon"></span>' : '<span class="gl">' + b.g + '</span>';
  return '<div class="yb">' + g + '<div><b>' + esc(b.t) + '</b><small>' + esc(b.s) + '</small></div>' + (b.g === 'candle' ? '<span class="moon"></span>' : '') + '</div>';
}
var _show = show;
show = function (p) { _show(p); document.body.className = document.body.className.replace(/\s*\bon-chat\b/, '') + (p === 'chat' ? ' on-chat' : ''); };
var COCO_NAV_BACK = false, _showWithHistory = show;
show = function (p) {
  var previousPage = hist.length ? hist[hist.length - 1] : null;
  _showWithHistory(p);
  if (!COCO_NAV_BACK && previousPage !== p && window.history && window.history.pushState) {
    try { window.history.pushState({ coco: true, page: p }, '', '#' + p); } catch (e) { }
  }
};
function cocoBack() {
  if (document.body.className.indexOf(' open') > -1) { document.body.className = document.body.className.replace(' open', ''); return; }
  if (window.history && hist.length > 1) window.history.back();
  else if (hist.length > 1) { hist.pop(); go(hist[hist.length - 1]); }
  else go('home');
}
window.addEventListener('popstate', function () {
  if (document.body.className.indexOf(' open') > -1) { document.body.className = document.body.className.replace(' open', ''); return; }
  if (hist.length > 1) {
    hist.pop();
    var target = hist[hist.length - 1];
    COCO_NAV_BACK = true;
    try { go(target); } finally { COCO_NAV_BACK = false; }
  } else {
    try { window.history.pushState({ coco: true, page: 'home' }, '', '#home'); } catch (e) { }
    toast('برای خروج دوباره بازگشت را بزنید');
  }
});
var _go = go;
go = function (m) {
  document.body.className = document.body.className.replace(' open', '');
  if (!ME && ['set', 'guide', 'sup'].indexOf(m) < 0) m = 'acc';
  if (m === 'models') return modelsPage();
  if (m === 'hist') return histPage();
  if (m === 'files') return filesPage();
  if (m === 'out') return logout();
  if (m === 'sup') return supportPage();
  if (m === 'msg') { infoPage('پیام‌رسان', '<div class="empty" style="padding:30px 10px"><b>بزودی</b><br><br>پیام‌رسان کوکو بزودی فعال می‌شود.</div>'); return; }
  if (m === 'set') return settingsPage();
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
  else if (d === 'backpage') cocoBack();
  else if (d === 'newchat') { CH.id = null; CH.editFrom = null; loadMsgs(); }
  else if (d === 'copy') { var cm = b.closest('.m'); copyText(cm.getAttribute('data-raw') || cm.querySelector('.t').textContent); }
  else if (d === 'edit') startEdit(b.closest('.m'));
  else if (d === 'attach') { $('cf').onchange = function () { var f = this.files[0]; this.value = ''; if (!f) return; if (!/^text\/|json|javascript|csv|markdown/.test(f.type) && !/\.(txt|md|csv|json|js|py|html|css)$/i.test(f.name)) { toast('فعلاً فقط فایل متنی پشتیبانی می‌شود؛ تصویر و PDF هنوز متصل نیست'); return; } readTextFile(f, function (t) { $('ci').value += (($('ci').value ? '\n' : '') + t); }); }; $('cf').click(); }
  else if (d === 'attach2') { $('cf').onchange = function () { var f = this.files[0]; this.value = ''; if (f) readTextFile(f, function (t) { $('fp').value += (($('fp').value ? '\n' : '') + t); }); }; $('cf').click(); }
  else if (d === 'textrun') textRun();
  else if (d === 'textcopy') copyText($('tr').textContent);
  else if (d === 'imggen') imgGen();
  else if (d === 'vidgen') vidGen();
  else if (d === 'rregen') regen();
  else if (d === 'ttsgen') ttsGen();
  else if (d === 'ttsdev') { var tt = $('fp').value.trim(); if (tt) speakDev(tt); else toast('متن را بنویسید'); }
  else if (d === 'sttstart') sttStart();
  else if (d === 'sttstop') sttStop();
  else if (d === 'srstart') srStart();
  else if (d === 'sttcopy') { var so = $('sttout'); if (so && so.value) copyText(so.value); }
  else if (d === 'soon') toast('این بخش بزودی فعال می‌شود');
  else if (d === 'refpick') { $('rf').onchange = function () { var f = this.files[0]; this.value = ''; if (!f) return; if (f.size > 2000000) { toast('حجم تصویر حداکثر ۲ مگابایت'); return; } var r = new FileReader(); r.onload = function () { REF = r.result; $('refb').textContent = 'تصویر مرجع انتخاب شد ✓'; }; r.readAsDataURL(f); }; $('rf').click(); }
  else if (d === 'rsave' && LAST) { idbPut({ name: LAST.name, type: LAST.blob.type, blob: LAST.blob, created: Date.now() }).then(function () { return saveAs(LAST.blob, LAST.name); }).then(function () { toast('ذخیره شد'); }, function (x) { toast(x.message); }); }
  else if (d === 'rdl' && LAST) dl(LAST.blob, LAST.name);
  else if (d === 'saveprofile') api('PUT', '/api/profile', { name: $('pn').value, username: $('pu').value, birth_date: $('pb').value || null }).then(refresh).then(function () { acc(); home(); toast('پروفایل ذخیره شد'); }).catch(function (x) { toast(x.message); });
  else if (d === 'logout') logout();
  else if (d === 'hopen') { CH.id = +id; go('chat'); }
  else if (d === 'hdel') api('DELETE', '/api/chats/' + id).then(function () { if (CH.id === +id) CH.id = null; histPage(); });
  else if (d === 'fdl') idbGet(+id).then(function (f) { if (f) dl(f.blob, f.name); });
  else if (d === 'fdel') idbDel(+id).then(filesPage);
  else if (d === 'fs') { var fw = b.closest('.pw') || b.closest('figure'); if (fw) fsToggle(fw); }
  else if (d === 'cont') { b.parentNode.removeChild(b); $('ci').value = 'لطفاً دقیقاً از همان‌جایی که پاسخ قطع شد، ادامه بده.'; sendChat(); }
  else if (d === 'web') { WEB = !WEB; b.className = WEB ? 'ib wb' : 'ib'; toast(WEB ? 'جستجوی اینترنت برای پیام بعدی فعال شد' : 'جستجوی اینترنت خاموش شد'); }
  else if (d === 'settings-home') go('home');
  else if (d === 'settings-login') go('acc');
  else if (d === 'settings-profile') settingsProfilePage();
  else if (d === 'settings-notifications') settingsNotificationsPage();
  else if (d === 'settings-privacy') settingsPrivacyPage();
  else if (d === 'settings-storage') settingsStoragePage();
  else if (d === 'settings-appearance') settingsAppearancePage();
  else if (d === 'settings-save-profile') api('PUT','/api/profile',{name:$('sp-name').value,username:$('sp-user').value,birth_date:$('sp-birth').value||null}).then(refresh).then(function(){settingsPage();toast('پروفایل ذخیره شد');}).catch(function(x){toast(x.message);});
  else if (d === 'settings-accent') { var ac=[['#6c5cff','#18d4c4'],['#7c3aed','#6366f1'],['#0f9d8a','#38bdf8'],['#e64980','#9775fa'],['#d97706','#f59e0b']][+id]; if(ac){document.documentElement.style.setProperty('--g1',ac[0]);document.documentElement.style.setProperty('--g2',ac[1]);document.documentElement.style.setProperty('--pr',ac[0]);try{localStorage.setItem('coco-accent',JSON.stringify(ac));}catch(e){} toast('رنگ پوسته اعمال شد');} }
  else if (d === 'settings-preview') { var v=false;try{v=localStorage.getItem('coco-hide-preview')==='1';localStorage.setItem('coco-hide-preview',v?'0':'1');}catch(e){} document.body.classList.toggle('hide-msg-preview',!v);settingsPrivacyPage(); }
  else if (d === 'settings-clear-files') { idbAll().then(function(a){return Promise.all(a.map(function(x){return idbDel(x.id);}));}).then(function(){settingsStoragePage();toast('فایل‌های محلی پاک شدند');}).catch(function(x){toast(x.message);}); }
  else if (d === 'lite') { applyLite(!isLite()); try { localStorage.setItem('nxl', isLite() ? '1' : '0'); } catch (e) { } applySeason(); $('litebtn').textContent = 'حالت سبک (گوشی‌های ضعیف): ' + (isLite() ? 'روشن' : 'خاموش'); }
  else if (d === 'pushon') pushSub(true);
  else if (d === 'pushnative') { if (window.CocoAndroid && window.CocoAndroid.postMessage) window.CocoAndroid.postMessage('syncPushToken'); else toast('اتصال FCM اندروید آماده نیست'); }
  else if (d === 'pushoff') pushOff();
  else if (d === 'supsend') api('POST', '/api/support', { subject: $('ss').value, body: $('sb').value }).then(function () { toast('برای پشتیبانی ارسال شد'); $('ss').value = ''; $('sb').value = ''; loadTix(); }).catch(function (x) { toast(x.message); });
  else if (d === 'mpopen') openSheet(b.getAttribute('data-kind'), b.id);
  else if (d === 'mppick') { var pid = b.getAttribute('data-pid'), mm = mById(id); PICK[pid] = +id; if (mm && $(pid)) $(pid).outerHTML = mp(mm.kind, pid, ROLEF[pid] || null, !!ROLEF[pid]); $('sh').className = ''; $('sh').innerHTML = ''; }
  else if (d === 'shclose') { $('sh').className = ''; $('sh').innerHTML = ''; }
  else if (d === 'googlelogin') googleLogin();
  else if (d === 'emaillogin') emailAuth('login');
  else if (d === 'emailreg') emailAuth('register');
  else if (d === 'extcancel') { extLoginClear(); $('lw').innerHTML = ''; }
  else if (d === 'eduopen') eduOpen(id);
  else if (d === 'edugrade') { EDU.grade = b.getAttribute('data-v'); CH.id = null; drawChat(); }
  else if (d === 'edures') resPage(b.getAttribute('data-v'));
  else if (d === 'edubackchat') { drawChat(); show('chat'); }
  else if (d === 'resplay') { var rr = RES[id]; if (rr && /^https:\/\//.test(rr.url)) { if (rr.kind === 'pdf') { var pa = document.createElement('a'); pa.href = rr.url; pa.target = '_blank'; pa.rel = 'noopener noreferrer'; document.body.appendChild(pa); pa.click(); document.body.removeChild(pa); } else playIn($('pl' + id), rr.url, true); } }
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
document.addEventListener('contextmenu', function (e) { if (!isField(e.target)) e.preventDefault(); });
// دکمه ارسال در WebView: فوکوس (و کیبورد) حفظ می‌شود تا صفحه زیر انگشت جابه‌جا نشود
document.addEventListener('mousedown', function (e) { if (e.target.closest('[data-do="send"],[data-mx="send"]')) e.preventDefault(); });
document.addEventListener('copy', function (e) { if (!isField(document.activeElement)) e.preventDefault(); });
document.addEventListener('cut', function (e) { if (!isField(document.activeElement)) e.preventDefault(); });
document.addEventListener('dragstart', function (e) { e.preventDefault(); });
document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
document.addEventListener('touchmove', function (e) { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
document.addEventListener('wheel', function (e) { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
var fsDone = false;
document.addEventListener('touchend', function () {
  if (fsDone || /; wv\)/.test(navigator.userAgent) || window.CocoAndroid) return; fsDone = true;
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
  try { var lt = localStorage.getItem('nxl'); if (lt === '1' || (lt === null && ((navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)))) applyLite(true); } catch (e) { }
  applyTheme(); fitVh();
  api('GET', '/api/config').then(function (c) {
    CFG = c; SEARCH = !!c.search; var n = (c.app && c.app.name) || 'کوکو';
    $('appname').textContent = n; document.title = n;
    if (c.app && c.app.color) document.documentElement.style.setProperty('--pr', c.app.color);
    var lg = document.querySelector('#top .lg i'); if (c.app && c.app.logo) { lg.innerHTML = ''; var im = document.createElement('img'); im.src = c.app.logo; im.alt = ''; im.style.cssText = 'width:100%;height:100%;border-radius:9px'; lg.appendChild(im); }
  }).catch(function () { }).then(refresh).catch(function () { }).then(function () {
    applySeason(); drawer(); home(); svc();
    pollNtf(); setInterval(function () { if (!document.hidden) pollNtf(); }, 90000);
    if (ME && pushOk() && Notification.permission === 'granted') pushSub(false);
    if (ME && window.CocoAndroid && window.CocoAndroid.postMessage) { try { window.CocoAndroid.postMessage('syncPushToken'); } catch (e) { } }
    go(!ME ? 'acc' : (!ME.profile_done ? 'acc' : 'home'));
  });
})();
