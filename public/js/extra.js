/* طراحی شیشه‌ای کوکو: خانه، خدمات، چت جدید، پیوست فایل، تنظیمات، تم‌های بدون تاریخ */
I.arrow = 'M19 12H5M11 6l-6 6 6 6';
I.gold = 'M12 3l3 6 6 1-4.5 4.5 1 6.5-5.5-3-5.5 3 1-6.5L3 10l6-1z';
var ATT = [];
function isImg(a) { return a.kind === 'image'; }

/* ---------- انتخاب‌گر مدل با آیکون ---------- */
var _mp = mp;
mp = function () { return _mp.apply(this, arguments).replace('<span class="mpn">', ic('cpu') + '<span class="mpn">'); };

/* ---------- خدمات ---------- */
var NK = { 'فیلتر عکس': 'photofx', 'ساخت کلیپ': 'clipmk', 'ویرایش تگ موزیک': 'mp3tag', 'ارز': 'fx', 'طلا و نقره': 'gold', 'تولید زیرنویس': 'sub' };
var _kindOf = kindOf;
kindOf = function (i, k) { return NK[CT[i].f[k][0]] || _kindOf(i, k); };
var _live = live;
live = function (i, k) {
  var d = kindOf(i, k); if (!ME) return false;
  if (d === 'photofx' || d === 'clipmk' || d === 'mp3tag' || d === 'fx' || d === 'gold') return true;
  if (d === 'sub') return audioHas('stt');
  return _live(i, k);
};
var _feat = feat;
feat = function (i, k) {
  var kd = kindOf(i, k), fn = { photofx: 'photoPage', clipmk: 'clipPage', mp3tag: 'tagPage', fx: 'fxPage', gold: 'goldPage', sub: 'subPage' }[kd];
  if (fn) { CUR = { i: i, k: k }; if (typeof stopTimers === 'function') stopTimers(); loadModels(function () { window[fn](); }); return; }
  _feat(i, k);
};
cards = function (i) {
  var c = CT[i], h = '<div class="grid">', k, f, tag;
  for (k = 0; k < c.f.length; k++) {
    f = c.f[k];
    tag = c.fin ? '<em class="nw">جدید</em>' : c.noai ? '<em class="ok">بدون AI</em>' : (live(i, k) ? '<em class="ok">آماده</em>' : '<em>در انتظار اتصال</em>');
    h += '<button class="card" style="animation-delay:' + (k * 60) + 'ms" data-b data-c="' + c.c + '" data-i="' + i + '" data-k="' + k + '"><span class="ic" style="background:' + c.c + '">' + ic(f[2]) + '</span><b>' + f[0] + '</b><small>' + f[1] + '</small>' + tag + '</button>';
  }
  return h + '</div>';
};
svc = function () {
  var h = '', i, ok = modelsOf('text').length > 0;
  if (EDS.length) h += '<div class="h-t">خدمات آموزشی</div><div class="grid">' + EDS.map(function (e, n) { return '<button class="card" style="animation-delay:' + (n * 60) + 'ms" data-b data-c="' + EC[e.id] + '" data-do="eduopen" data-id="' + esc(e.id) + '"><span class="ic" style="background:' + EC[e.id] + '">' + ic(EI[e.id]) + '</span><b>' + esc(e.name) + '</b><small>' + esc(e.desc) + '</small><em' + (ok ? ' class="ok">آماده' : '>در انتظار اتصال') + '</em></button>'; }).join('') + '</div>';
  for (i = 0; i < CT.length; i++) h += '<div class="h-t">' + CT[i].n + '</div>' + cards(i);
  $('p-svc').innerHTML = h;
};

/* ---------- خانه ---------- */
home = function () {
  var nm = ME && ME.name ? esc(String(ME.name).split(' ')[0]) : '';
  var chip = !ME ? 'برای شروع وارد شوید' : (ME.is_admin ? 'حساب مدیر' : 'تمام امکانات رایگان');
  $('p-home').innerHTML = seasonBanner() +
    '<div class="hhero"><div class="hl"><b>' + (nm ? 'سلام ' + nm + '،<br>' : '') + 'با کوکو هوشمندتر چت کن</b><small>' + chip + '</small><button class="go" data-b data-c="#8b5cf6" data-do="gochat">شروع گفتگو</button></div><div class="bot"><i></i><i></i></div></div>' +
    (CFG.app && CFG.app.notice ? '<div class="note">' + esc(CFG.app.notice) + '</div>' : '') +
    ((ME && pushOk() && Notification.permission === 'default') ? '<button class="sm" style="margin-bottom:10px" data-b data-c="#4c8dff" data-do="pushon">فعال‌سازی اعلان‌ها</button>' : '') +
    '<div class="tiles"><button class="tile" data-b data-c="#8b5cf6" data-do="tile" data-v="tr"><span class="ic">' + ic('tr') + '</span><b>ترجمه هوشمند</b>' + ic('arrow').replace('<svg', '<svg class="ar"') + '</button><button class="tile" data-b data-c="#ec4899" data-do="tile" data-v="img"><span class="ic">' + ic('img') + '</span><b>ساخت تصویر با هوش مصنوعی</b>' + ic('arrow').replace('<svg', '<svg class="ar"') + '</button></div>' +
    '<div class="h-t">گفتگوهای اخیر</div><div class="hist" id="hh"><div class="empty" style="padding:14px">...</div></div><button class="btn g" data-b data-c="#8b5cf6" data-do="goservices" style="margin-top:4px">همه خدمات</button>';
  if (ME) api('GET', '/api/chats').then(function (j) {
    var h = ''; (j.chats || []).slice(0, 4).forEach(function (c, i) { h += '<button style="animation-delay:' + (i * 70) + 'ms" data-b data-c="#8b5cf6" data-do="hopen" data-id="' + c.id + '">' + ic('chat') + '<span>' + esc(c.title) + '</span>' + ic('arrow') + '</button>'; });
    if ($('hh')) $('hh').innerHTML = h || '<div class="empty" style="padding:14px">هنوز گفتگویی ندارید</div>';
  }).catch(function () { });
  else $('hh').innerHTML = '';
};

/* ---------- چت ---------- */
var _addMsg = addMsg;
addMsg = function (r, t, id) { var m = _addMsg(r, t, id), p = $('p-chat'); if (p) p.setAttribute('data-has', '1'); return m; };
addActs = function (m, role) {
  if (!m.parentNode || m.querySelector('.act')) return;
  var a = document.createElement('span'); a.className = 'act';
  a.innerHTML = role === 'u' ? '<button data-do="edit">ویرایش</button>' : '<button data-do="copy">کپی</button><button data-do="share">اشتراک</button>';
  m.appendChild(a);
};
loadMsgs = function () {
  var box = $('msgs'), p = $('p-chat'); if (!box) return;
  if (!CH.id) { box.innerHTML = ''; if (p) p.removeAttribute('data-has'); return; }
  api('GET', '/api/chats/' + CH.id + '/messages').then(function (j) {
    box.innerHTML = '';
    (j.messages || []).forEach(function (x) { var r = x.role === 'user' ? 'u' : 'a', m = addMsg(r, x.content, x.id); renderMessageAttachments(m, x.attachments || []); addActs(m, r); });
    box.scrollTop = box.scrollHeight;
  }).catch(function (e) { toast(e.message); });
};
function eduBar() {
  var sc = edsOf(EDU.section), g = '';
  if (sc.grades.length) g = '<div class="chips">' + sc.grades.map(function (x) { return '<button class="opt' + (x === EDU.grade ? ' on' : '') + '" data-b data-c="#4c8dff" data-do="edugrade" data-v="' + esc(x) + '">پایه ' + esc(x) + '</button>'; }).join('') + '</div>';
  return '<div class="box bar"><div class="bt"><b>' + esc(sc.name) + '</b><span class="pill">مدل: خودکار</span></div>' + g + '<div class="pair" style="margin-top:6px"><button class="sm" data-b data-c="#ff9a3c" data-do="edures" data-v="video">ویدئوها</button><button class="sm" data-b data-c="#2ec4b6" data-do="edures" data-v="podcast">پادکست‌ها</button><button class="sm" data-b data-c="#4c8dff" data-do="edures" data-v="pdf">جزوه‌ها</button></div></div>';
}
drawChat = function () {
  var mo = modelsOf('text'); ATT = [];
  $('p-chat').removeAttribute('data-has');
  $('p-chat').innerHTML = (EDU.on ? eduBar() : '') + (mo.length ? '' : '<div class="note">هیچ مدل متنی فعال نیست: «در انتظار اتصال سرویس». توسعه‌دهنده باید در پنل کلید را ذخیره کند.</div>') +
    '<div id="msgs"></div><div class="upload-meter" id="upload-meter" hidden><div class="upload-track"><i id="upload-fill"></i></div><small id="upload-label">در حال ارسال فایل...</small></div><div class="comp"><div class="greet">' + (EDU.on ? 'درس یا سؤالت را بپرس' : 'سلام! چطور می‌تونم کمکت کنم؟') + '</div><div class="cbox"><textarea id="ci" placeholder="پیامت رو اینجا بنویس..."></textarea><div id="atts"></div><div class="crow"><button class="snd" data-b data-c="#8b5cf6" data-do="send" aria-label="ارسال">' + ic('send') + '</button><span class="sp"></span>' +
    (SEARCH ? '<button class="ai' + (WEB ? ' wb' : '') + '" data-b data-c="#4c8dff" data-do="web2" aria-label="جستجوی اینترنت">' + ic('globe') + '</button>' : '') +
    '<button class="ai" data-b data-c="#2ec4b6" data-do="atti" aria-label="تصویر">' + ic('img') + '</button><button class="ai" data-b data-c="#2ec4b6" data-do="attf" aria-label="فایل">' + ic('clip') + '</button></div></div>' +
    '<div class="cfoot"><span class="brand">COCO AI</span><span style="display:flex;align-items:center"><button class="nc2" data-b data-c="#8b5cf6" data-do="newchat" aria-label="گفتگوی جدید">' + ic('newc') + '</button>' + (EDU.on ? '' : mp('text', 'cm', 'chat')) + '</span></div></div>';
  loadMsgs();
};
function refreshAtt() {
  var e = $('atts'); if (!e) return;
  e.innerHTML = ATT.map(function (a, i) {
    var preview = a.kind === 'image' ? '<img src="' + a.data + '" alt="">' :
      a.kind === 'video' ? '<video src="' + a.data + '" controls playsinline></video>' :
      a.kind === 'audio' ? '<audio src="' + a.data + '" controls></audio>' :
      '<b>' + (a.kind === 'pdf' ? 'PDF' : 'TXT') + '</b>';
    return '<span class="att">' + preview + '<i>' + esc(a.name.slice(0, 24)) + ' · ' + (a.size / 1048576).toFixed(2) + 'MB</i><button data-do="attdel" data-id="' + i + '" aria-label="حذف">×</button></span>';
  }).join('');
}
function pickFile(accept, cb) {
  var f = $('cf'); f.setAttribute('accept', accept); f.multiple = true;
  f.onchange = function () { var fl = [].slice.call(this.files || []); this.value = ''; if (fl.length) cb(fl); };
  f.click();
}
function addFile(f) {
  if (ATT.length >= 3) { toast('حداکثر ۳ پیوست مجاز است'); return; }
  if (f.size > 6 * 1024 * 1024) { toast('حجم هر فایل حداکثر ۶ مگابایت است'); return; }
  var total = ATT.reduce(function (n, a) { return n + (a.size || 0); }, 0);
  if (total + f.size > 8 * 1024 * 1024) { toast('مجموع پیوست‌ها حداکثر ۸ مگابایت است'); return; }
  var type = String(f.type || '').toLowerCase(), name = f.name || 'file';
  if (/^image\/(jpeg|png|webp|gif)$/.test(type)) {
    var img = new Image(), u = URL.createObjectURL(f);
    img.onload = function () {
      if (img.width > 12000 || img.height > 12000 || img.width * img.height > 40000000) { URL.revokeObjectURL(u); toast('ابعاد تصویر بیش از حد مجاز است'); return; }
      var scale = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      var data = c.toDataURL('image/jpeg', 0.82), sz = Math.floor((data.length - data.indexOf(',') - 1) * 0.75);
      if (sz + total > 8 * 1024 * 1024) { toast('حجم تصویر پس از آماده‌سازی بیش از حد مجاز است'); return; }
      ATT.push({ kind: 'image', name: name.replace(/[\\/]/g, '_'), mime: 'image/jpeg', data: data, size: sz }); refreshAtt();
    };
    img.onerror = function () { URL.revokeObjectURL(u); toast('خواندن تصویر ممکن نشد'); };
    img.src = u; return;
  }
  var ext = (name.split('.').pop() || '').toLowerCase();
  var kind = type === 'application/pdf' || ext === 'pdf' ? 'pdf' :
    (/^video\/(mp4|webm|quicktime)$/.test(type) ? 'video' :
    (/^audio\/(mpeg|mp4|wav|x-wav|ogg|webm|flac)$/.test(type) ? 'audio' :
    (/^text\//.test(type) || /^(txt|md|csv|json|js|py|html|css|log)$/.test(ext) ? 'text' : '')));
  if (!kind) { toast('این نوع فایل پشتیبانی نمی‌شود'); return; }
  if (kind === 'text') {
    if (f.size > 150000) { toast('فایل متنی حداکثر ۱۵۰ کیلوبایت'); return; }
    var tr = new FileReader(); tr.onload = function () { ATT.push({ kind: 'text', name: name, text: tr.result, size: f.size }); refreshAtt(); };
    tr.onerror = function () { toast('خواندن فایل متنی ناموفق بود'); }; tr.readAsText(f); return;
  }
  if (kind === 'pdf' && f.size > 5 * 1024 * 1024) { toast('حجم PDF حداکثر ۵ مگابایت است'); return; }
  var mime = type || (kind === 'pdf' ? 'application/pdf' : ''); if (mime === 'video/quicktime') mime = 'video/mp4'; if (mime === 'audio/x-wav') mime = 'audio/wav';
  if (!mime) { toast('نوع MIME فایل مشخص نیست؛ فایل را از فایل‌منیجر دیگری انتخاب کنید'); return; }
  var rd = new FileReader();
  rd.onload = function () { ATT.push({ kind: kind, name: name.replace(/[\\/]/g, '_'), mime: mime, data: rd.result, size: f.size }); refreshAtt(); };
  rd.onerror = function () { toast('خواندن فایل ناموفق بود'); };
  rd.readAsDataURL(f);
}

function bestModel(role) {
  var a = modelsOf('text').filter(function (m) { return (m.roles || []).indexOf(role) > -1; });
  return a[0] || null;
}
sendChat = function () {
  if (CH.busy) return;
  var ta = $('ci'), txt = ta.value.trim(), sent = ATT.slice(), bin = sent.filter(function (a) { return a.kind !== 'text'; }), tx = sent.filter(function (a) { return a.kind === 'text'; });
  if (!txt && !sent.length) return;
  if (!txt) txt = bin.some(isImg) ? 'این تصویر را توضیح بده.' : 'این فایل پیوست‌شده را بررسی کن.';
  var full = txt; tx.forEach(function (a) { full += '\n\n[فایل: ' + a.name + ']\n' + a.text; });
  var mid = EDU.on ? '0' : getPick('cm');
  if (!mid) { toast('مدلی در دسترس نیست'); return; }
  if (EDU.on && edsOf(EDU.section).grades.length && !EDU.grade) { toast('پایه را انتخاب کنید'); return; }
  if (!EDU.on && bin.some(function (a) { return a.kind === 'image' || a.kind === 'pdf'; })) {
    var need = bin.some(isImg) ? 'vision' : 'pdf', cm = mById(mid);
    if (!cm || (cm.roles || []).indexOf(need) < 0) {
      var bm = bestModel(need);
      if (!bm) { toast(need === 'vision' ? 'مدل بینایی فعال نیست؛ مدیر باید مدلی با برچسب «بینایی» فعال کند' : 'مدل PDF‌خوان فعال نیست'); return; }
      PICK.cm = bm.id; mid = String(bm.id); var pill = $('cm'); if (pill) pill.outerHTML = mp('text', 'cm', 'chat'); toast('مدل مناسب انتخاب شد: ' + bm.label);
    }
  }
  CH.busy = true; ta.value = ''; ATT = []; refreshAtt();
  var um = addMsg('u', txt), am = addMsg('a', ''), out = am.querySelector('.t');
  var raw = '', cands = [], srcs = [], imgs = [], trunc = false, ferr = '', tm = null;
  out.innerHTML = '<span class="dots"><span></span><span></span><span></span></span>';
  var p = { content: full };
  if (!EDU.on) p.model_id = +mid;
  if (WEB) p.web = true;
  if (bin.length) p.attachments = bin.map(function (a) { return { name: a.name, data: a.data }; });
  if (CH.id) p.chat_id = CH.id; else if (EDU.on) p.ctx = { section: EDU.section, grade: EDU.grade };
  if (CH.editFrom) { p.edit_from = CH.editFrom; CH.editFrom = null; }
  function paint() { tm = null; renderMd(out, raw, false); var b = $('msgs'); b.scrollTop = b.scrollHeight; }
  sse(p, function (o) {
    if (o.chat_id) CH.id = o.chat_id;
    if (o.user_msg_id) um.setAttribute('data-id', o.user_msg_id);
    if (o.attachments) renderMessageAttachments(um, o.attachments);
    if (o.cands) cands = o.cands;
    if (o.sources) srcs = o.sources;
    if (o.images) imgs = o.images;
    if (o.t) { raw += o.t; if (!tm) tm = setTimeout(paint, 90); }
    if (o.truncated) trunc = true;
    if (o.error) ferr = o.error;
    if (o.assistant_msg_id) am.setAttribute('data-id', o.assistant_msg_id);
  }, function (pct) {
    if (!sent.length) return;
    var meter = $('upload-meter'), fill = $('upload-fill'), label = $('upload-label');
    if (!meter) return;
    meter.hidden = false;
    if (pct !== null && fill) fill.style.width = pct + '%';
    if (label) label.textContent = pct === null ? 'در حال ارسال فایل...' : 'ارسال پیوست: ' + pct + '٪';
  }).catch(function (e) {
    ferr = e.message;
    if (e.refresh) loadModels(function () { delete PICK.cm; var s2 = $('cm'); if (s2) s2.outerHTML = mp('text', 'cm', 'chat'); });
  }).then(function () {
    CH.busy = false; if (tm) clearTimeout(tm);
    var meter = $('upload-meter'); if (meter) meter.hidden = true;
    if (raw) { renderMd(out, raw, true); am.setAttribute('data-raw', raw); resolveMedia(out, cands, imgs); extras(am, srcs, trunc || !!ferr, ferr); }
    else if (ferr) { am.className = 'm e'; out.textContent = ferr; }
    else if (am.parentNode) am.parentNode.removeChild(am);
    addActs(um, 'u'); if (am.className === 'm a') addActs(am, 'a');
    var b = $('msgs'); if (b) b.scrollTop = b.scrollHeight;
  });
};

/* ---------- فونت، شخصیت، تم‌های بدون تاریخ، تنظیمات ---------- */
function applyFont() { try { var v = localStorage.getItem('nxf'); if (v) document.documentElement.style.setProperty('--cf', v + 'px'); } catch (e) { } }
function GT(name, c, fx, pal) { return { name: name, hint: 'بدون تاریخ (انتخابی)', c: c, fx: fx, ban: null, pal: pal, match: function () { return false; } }; }
SEASONS.purple = GT('بنفش شب', '#a855f7', [['bub', 8]], PAL('#8b5cf6', '#7c3aed', '#c084fc', '#f4f0ff', '#e4dcf7', '#0a0615', '#150d27', '#2b1d47', '139,92,246'));
SEASONS.ocean = GT('اقیانوس', '#38bdf8', [['bub', 12]], PAL('#0ea5e9', '#0369a1', '#67e8f9', '#effaff', '#cfe9f5', '#031018', '#0a1f2c', '#173447', '14,165,233'));
SEASONS.forest = GT('جنگل', '#4ade80', [['dot', 6]], PAL('#16a34a', '#166534', '#86efac', '#f0fdf4', '#d1e9d8', '#04110a', '#0b2014', '#16382a', '34,197,94'));
SEASONS.sunset = GT('غروب', '#fb923c', [['dot', 6]], PAL('#f97316', '#c2410c', '#fbbf24', '#fff7ed', '#f4dcc3', '#160a04', '#25140a', '#3d2312', '249,115,22'));
SEASONS.rose = GT('رز', '#f472b6', [['fl', 8]], PAL('#ec4899', '#be185d', '#f9a8d4', '#fff1f7', '#f5d3e3', '#14060d', '#240e19', '#3b1a2b', '236,72,153'));
SEASONS.gold = GT('طلایی', '#facc15', [['s', 8]], PAL('#d4a017', '#92400e', '#fde68a', '#fffbeb', '#f1e3b8', '#120d03', '#201808', '#382b0f', '212,160,23'));
SEASONS.mint = GT('نعنایی', '#2dd4bf', [['bub', 8]], PAL('#14b8a6', '#0f766e', '#99f6e4', '#f0fdfa', '#cdebe6', '#03110f', '#09201c', '#143732', '20,184,166'));
SEASONS.graphite = GT('گرافیت', '#94a3b8', [], PAL('#64748b', '#1e293b', '#94a3b8', '#f1f5f9', '#d5dce6', '#05080d', '#0e141d', '#1d2836', '100,116,139'));
SEASONS.cherry = GT('آلبالویی', '#fb7185', [['pet', 8]], PAL('#e11d48', '#9f1239', '#fb7185', '#fff1f2', '#f5cdd3', '#14040a', '#240a12', '#3b1520', '225,29,72'));
SEASONS.sky = GT('آسمانی', '#60a5fa', [['snow', 8]], PAL('#3b82f6', '#1d4ed8', '#93c5fd', '#eff6ff', '#d3e0f5', '#040a16', '#0b1630', '#18284a', '59,130,246'));
var _sf = seasonFor;
seasonFor = function (mode) {
  try {
    var u = localStorage.getItem('nxt'), on = CFG.app && CFG.app.themes_on;
    if (u === 'none') mode = 'none';
    else if (u && u !== 'auto' && SEASONS[u] && (!on || on.indexOf(u) > -1)) mode = u;
  } catch (e) { }
  return _sf(mode);
};
function themeList() { var on = CFG.app && CFG.app.themes_on; return Object.keys(SEASONS).filter(function (k) { return !on || on.indexOf(k) > -1; }); }
settingsPage = function () {
  var fs = 14, tu = 'auto'; try { fs = +localStorage.getItem('nxf') || 14; tu = localStorage.getItem('nxt') || 'auto'; } catch (e) { }
  var sizes = [[13, 'کوچک'], [14, 'متوسط'], [16, 'بزرگ'], [18, 'خیلی بزرگ'], [20, 'درشت']];
  var th = '<button class="fl-b opt' + (tu === 'auto' ? ' on' : '') + '" data-b data-c="#8b5cf6" data-do="themepick" data-id="auto">خودکار</button><button class="opt' + (tu === 'none' ? ' on' : '') + '" data-b data-c="#8b5cf6" data-do="themepick" data-id="none">بدون تم</button>' + themeList().map(function (k) { return '<button class="opt' + (tu === k ? ' on' : '') + '" data-b data-c="' + SEASONS[k].c + '" data-do="themepick" data-id="' + k + '">' + esc(SEASONS[k].name) + '</button>'; }).join('');
  infoPage('تنظیمات',
    '<button class="btn" style="margin-bottom:12px" data-do="msup">ارتباط با پشتیبانی ✔</button><div class="h-t" style="margin-top:0">ظاهر</div><button class="btn g" style="margin-bottom:10px" data-b data-c="#ffb020" data-act="theme">تغییر حالت تیره / روشن</button><div class="row">' + th + '</div>' +
    '<div class="h-t">اندازه نوشته‌های چت</div><div class="row">' + sizes.map(function (s) { return '<button class="opt' + (fs === s[0] ? ' on' : '') + '" data-b data-c="#8b5cf6" data-do="fsz" data-v="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div><div class="m a" style="margin:8px 0 0"><span class="t">نمونه متن چت کوکو</span></div>' +
    '<div class="h-t">شخصیت کوکو</div><select id="ptone"><option value="">پیش‌فرض</option><option value="friendly">صمیمی</option><option value="formal">رسمی</option><option value="brief">کوتاه و مختصر</option><option value="teacher">معلم‌گونه</option><option value="funny">شوخ‌طبع</option></select><textarea id="pcustom" placeholder="توضیح دلخواه برای سبک پاسخ (مثلاً: ساده و با مثال توضیح بده)" maxlength="300"></textarea><button class="btn" data-b data-c="#8b5cf6" data-do="persave">ذخیره شخصیت</button>' +
    '<div class="h-t">عملکرد</div><button class="btn g" style="margin-bottom:10px" data-b data-c="#2ec4b6" data-do="lite" id="litebtn">حالت سبک (گوشی‌های ضعیف): ' + (isLite() ? 'روشن' : 'خاموش') + '</button><div id="push-state" class="note">در حال بررسی وضعیت اعلان‌ها...</div><div id="push-controls"></div>');
  api('GET', '/api/push/status').then(function (j) {
    var e = $('push-state'), c = $('push-controls'), html = '';
    if (pushOk()) {
      if (!j.web_push) { if (e) e.textContent = 'سرویس Web Push روی سرور آماده نیست.'; }
      else if (j.web_subscribed) { if (e) e.textContent = 'اعلان‌های وب برای این حساب فعال هستند.'; html = '<button class="btn g" data-b data-c="#ff9a3c" data-do="pushoff">غیرفعال‌سازی اعلان‌ها</button>'; }
      else { if (e) e.textContent = 'اعلان وب در این مرورگر هنوز فعال نشده است.'; html = '<button class="btn g" data-b data-c="#4c8dff" data-do="pushon">فعال‌سازی اعلان وب</button>'; }
    } else if (j.native_fcm) {
      if (j.native_registered) { if (e) e.textContent = 'اعلان بومی Android برای این حساب ثبت شده است.'; html = '<button class="btn g" data-b data-c="#ff9a3c" data-do="pushoff">غیرفعال‌سازی اعلان‌ها</button>'; }
      else { if (e) e.textContent = 'سرور FCM آماده است؛ برای ثبت توکن دستگاه دکمه زیر را بزنید.'; html = '<button class="btn g" data-b data-c="#4c8dff" data-do="pushnative">فعال‌سازی اعلان Android</button>'; }
    } else if (e) e.textContent = 'اعلان بومی WebView هنوز به تنظیم Firebase در سرور و پروژه Android نیاز دارد.';
    if (c) c.innerHTML = html;
  }).catch(function () { var e = $('push-state'); if (e) e.textContent = 'برای مدیریت اعلان‌ها ابتدا وارد حساب شوید.'; });
  if (ME) api('GET', '/api/me/prefs').then(function (j) { if ($('ptone')) { $('ptone').value = (j.prefs && j.prefs.tone) || ''; $('pcustom').value = (j.prefs && j.prefs.custom) || ''; } }).catch(function () { });
};

/* ---------- رویدادهای این بخش ---------- */
document.addEventListener('click', function (e) {
  var b = e.target.closest ? e.target.closest('[data-do]') : null; if (!b) return;
  var d = b.getAttribute('data-do'), id = b.getAttribute('data-id'), v = b.getAttribute('data-v');
  if (d === 'gochat') go('chat');
  else if (d === 'goservices') go('svc');
  else if (d === 'tile') { if (v === 'tr') feat(0, 2); else feat(1, 0); }
  else if (d === 'atti') pickFile('image/*,video/mp4,video/webm,audio/*', function (files) { files.forEach(addFile); });
  else if (d === 'attf') pickFile('image/*,video/*,audio/*,application/pdf,.pdf,text/*,.txt,.md,.csv,.json,.js,.py,.html,.css', function (files) { files.forEach(addFile); });
  else if (d === 'attdel') { ATT.splice(+id, 1); refreshAtt(); }
  else if (d === 'web2') { WEB = !WEB; b.className = WEB ? 'ai wb' : 'ai'; toast(WEB ? 'جستجوی اینترنت (متن، تصویر، ویدیو) برای پیام بعدی فعال شد' : 'جستجوی اینترنت خاموش شد'); }
  else if (d === 'cpblk') { var cc = b.closest('.cc'); if (cc) copyText(cc.querySelector('.ccb').textContent); }
  else if (d === 'share') { var sm = b.closest('.m'), tt = sm.getAttribute('data-raw') || sm.querySelector('.t').textContent; if (navigator.share) navigator.share({ text: tt }).catch(function () { }); else copyText(tt); }
  else if (d === 'fsz') { try { localStorage.setItem('nxf', v); } catch (x) { } applyFont(); settingsPage(); }
  else if (d === 'themepick') { try { localStorage.setItem('nxt', id); } catch (x) { } applySeason(); home(); settingsPage(); }
  else if (d === 'persave') api('PUT', '/api/me/prefs', { tone: $('ptone').value, custom: $('pcustom').value }).then(function () { toast('شخصیت کوکو ذخیره شد'); }).catch(function (x) { toast(x.message); });
});
applyFont();
setTimeout(function () { // تنظیم خودکار برای گوشی‌های ضعیف: اگر نرمی کمتر از حد بود، حالت سبک روشن می‌شود
  try {
    if (localStorage.getItem('nxl') !== null) return;
    if (localStorage.getItem('nxla') === '1') { applyLite(true); applySeason(); return; }
    var f = 0, t0 = performance.now();
    (function lp(t) { f++; if (t - t0 < 700) requestAnimationFrame(lp); else if (f * 1000 / (t - t0) < 40 || (navigator.connection && navigator.connection.saveData)) { applyLite(true); applySeason(); localStorage.setItem('nxla', '1'); toast('حالت سبک برای روان‌تر شدن خودکار روشن شد؛ از تنظیمات قابل تغییر است'); } })(t0);
  } catch (e) { }
}, 3000);
