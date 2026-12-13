(function () {
var S, me, cur = null, tab = 'chat', busy, reply = '', pollErrorShown = false, sending = false;
var TICK = ' <i class="tk">✓</i>';
var deviceId = (function () {
  try {
    var k = 'coco_msg_device_v1', v = localStorage.getItem(k);
    if (!v) { v = 'web-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 14); localStorage.setItem(k, v); }
    return v;
  } catch (e) { return 'volatile-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 14); }
})();
var BOT = [['bug', '🛠 گزارش مشکل', 'مشکل را کامل بنویسید.'], ['tick', '✔️ درخواست تیک آبی', 'دلیل درخواست و معرفی خود را بنویسید.'], ['idea', '💡 پیشنهاد', 'پیشنهادتان را بنویسید.'], ['rep', '🚩 گزارش تخلف', 'نام کاربری فرد و شرح تخلف را بنویسید.']];
var box = document.createElement('div'); box.id = 'mx'; document.body.appendChild(box);
function idb(v) { return new Promise(function (ok, no) { var o = indexedDB.open('cocomsg' + me.id, 1); o.onupgradeneeded = function () { o.result.createObjectStore('s'); }; o.onerror = no; o.onsuccess = function () { var t = o.result.transaction('s', 'readwrite'), s = t.objectStore('s'), q = v ? s.put(v, 1) : s.get(1); t.oncomplete = function () { o.result.close(); ok(q.result); }; t.onerror = no; }; }); }
function save() { return idb(S); }
function chat(id, name) { return S.c[id] || (S.c[id] = { n: name, m: [] }); }
function load() { return api('GET', '/api/msgr/me').then(function (j) { var same = me && me.id === j.id; me = j; if (same && S) return; return idb().then(function (v) { S = v || { c: {} }; chat(0, 'پشتیبانی کوکو'); }); }); }
function add(id, m) { m.at = m.at || Date.now(); S.c[id].m.push(m); }
function openFromNotification(id) {
  id = String(id || '');
  if (!/^\d+$/.test(id) || !ME) return;
  load().then(function () {
    box.className = 'on'; tab = 'chat'; query = ''; cur = null; draw();
    return poll();
  }).then(function () {
    if (!S.c[id]) chat(id, 'کاربر ' + id);
    cur = id; draw(); save();
    try { var u = new URL(location.href); u.searchParams.delete('open'); u.searchParams.delete('from'); history.replaceState({}, '', u.pathname + u.search + u.hash); } catch (e) {}
  }).catch(fail);
}
window.addEventListener('coco:open-message', function (e) { openFromNotification(e.detail && e.detail.from); });
function poll() {
  if (!me || !S || busy || !window.ME || ME.id !== me.id) return Promise.resolve();
  busy = true;
  return api('GET', '/api/msgr/inbox?device_id=' + encodeURIComponent(deviceId)).then(function (j) {
    if (!j.items || !j.items.length) { pollErrorShown = false; return; }
    var received = [];
    j.items.forEach(function (x) {
      var sup = x.dev && !me.admin, id = sup ? 0 : x.src, c = chat(id, x.username || 'کاربر ' + x.src);
      c.v = x.verified; if (x.body && x.body.support) c.sup = 1;
      if (!c.m.some(function (m) { return String(m.serverId || '') === String(x.id); })) {
        add(id, { serverId: x.id, t: x.body && x.body.text || '', img: x.body && x.body.img || '', at: +new Date(x.created_at) });
        c.u = (+c.u || 0) + 1;
      }
      received.push(x.id);
    });
    return save()
      .then(function () { return api('POST', '/api/msgr/ack', { ids: received, device_id: deviceId }); })
      .then(function () { pollErrorShown = false; draw(); });
  }).catch(function (e) {
    if (!pollErrorShown) { toast('دریافت پیام ناموفق بود: ' + (e.message || 'خطای ارتباط')); pollErrorShown = true; }
  }).then(function () { busy = false; });
}
var flt = 'all', query = '', emo = false;
var P = { back: 'M9 5l7 7-7 7', chat: 'M4 5h16v11H10l-6 4z', user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-8 16-8 16 0', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', flag: 'M5 21V4h13l-3 4 3 4H5', pen: 'M4 20l4-1L20 7l-3-3L5 16z', send: 'M20 12L4 4l3 8-3 8zM7 12h13', clip: 'M19 11l-8 8a5 5 0 01-7-7l9-9a3 3 0 015 5l-9 9a1 1 0 01-2-2l8-8', smile: 'M12 21a9 9 0 100-18 9 9 0 000 18zM8 14q4 4 8 0M9 9v1M15 9v1', more: 'M12 5v1M12 12v1M12 19v1', menu: 'M4 6h16M4 12h16M4 18h16' };
function ic(n) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + P[n] + '"/></svg>'; }
function btn(a, t, v, c) { return '<button data-mx="' + a + '" data-v="' + (v == null ? '' : v) + '" class="' + (c || '') + '">' + t + '</button>'; }
function name(id) { var c = S.c[id]; return esc(c.n) + (+id === 0 || c.v ? TICK : ''); }
function hm(t) { return new Date(t).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }); }
function day(t) { return new Date(t).toLocaleDateString('fa-IR', { month: 'long', day: 'numeric' }); }
function av(id) { return '<span class="av" style="background:hsl(' + (id * 67 + 260) % 360 + ',60%,52%)">' + (+id === 0 ? ic('chat') : esc(S.c[id].n.charAt(0).toUpperCase())) + '</span>'; }
function item(a, v, pic, title, sub, side) { return btn(a, pic + '<span class="tx"><b>' + title + '</b><small>' + sub + '</small></span>' + (side || ''), v, 'row'); }
function head(title, left, right) { return '<div class="mh">' + left + '<span class="ti">' + title + '</span>' + (right || '') + '</div>'; }
function filter() { var q = query.toLowerCase(); [].forEach.call(box.querySelectorAll('.ml .row'), function (r) { r.style.display = r.textContent.toLowerCase().indexOf(q) < 0 ? 'none' : ''; }); }
function home() {
  var ids = Object.keys(S.c).filter(function (id) { return !(me.admin && +id === 0); }).sort(function (a, b) { return (+b === 0) - (+a === 0) || last(b) - last(a); }), body;
  if (tab === 'chat') body = ids.filter(function (id) { return flt === 'all' || (flt === 'new' ? S.c[id].u : S.c[id].sup); }).map(function (id) { var c = S.c[id], m = c.m[c.m.length - 1]; return item('open', id, av(id), name(id), esc(m ? (m.me ? 'شما: ' : '') + (m.t || '🖼 عکس') : 'برای شروع گفتگو بزنید'), '<span class="sd">' + (m ? hm(m.at) : '') + (c.u ? '<i>' + (+c.u).toLocaleString('fa-IR') + '</i>' : '') + '</span>'); }).join('') || '<p>گفتگویی نیست</p>';
  else if (tab === 'people') body = item('new', '', '<span class="av">' + ic('pen') + '</span>', 'افزودن مخاطب', 'با نام کاربری پیدا کنید') + item('invite', '', '<span class="av">' + ic('user') + '</span>', 'دعوت دوستان', 'کپی متن دعوت') + ids.filter(function (id) { return +id; }).map(function (id) { return item('open', id, av(id), name(id), '@' + esc(S.c[id].n)); }).join('');
  else if (tab === 'set') body = item('copyme', '', '<span class="av">' + ic('user') + '</span>', '@' + esc(me.username), 'نام کاربری شما، برای کپی بزنید') + (me.admin ? '' : item('open', 0, av(0), 'ارتباط با پشتیبانی', 'مشکلات و درخواست تیک آبی')) + item('wipe', '', '<span class="av">' + ic('gear') + '</span>', 'پاک کردن همه گفتگوها', 'فقط از روی این دستگاه');
  else body = $('mxl') ? $('mxl').innerHTML : '';
  var tabs = [['chat', 'گفتگوها', 'chat'], ['people', 'مخاطبین', 'user']].concat(me.admin ? [['rep', 'گزارش‌ها', 'flag']] : [], [['set', 'تنظیمات', 'gear']]);
  return head({ chat: 'کوکو پیام‌رسان', people: 'مخاطبین', set: 'تنظیمات', rep: 'گزارش‌ها' }[tab], btn('close', ic('back'))) +
    (tab === 'chat' || tab === 'people' ? '<div class="sr"><input id="mxq" placeholder="جستجو…" value="' + esc(query) + '"></div>' : '') +
    (tab === 'chat' ? '<div class="chips">' + [['all', 'همه'], ['new', 'خوانده‌نشده'], ['sup', 'پشتیبانی']].filter(function (f) { return me.admin || f[0] !== 'sup'; }).map(function (f) { return btn('filter', f[1], f[0], flt === f[0] ? 'on' : ''); }).join('') + '</div>' : '') +
    '<div class="ml" id="' + (tab === 'rep' ? 'mxl' : 'mxh') + '">' + body + '</div>' + (tab === 'chat' ? btn('new', ic('pen'), '', 'fab') : '') +
    '<div class="mn">' + tabs.map(function (t) { return btn(t[0] === 'rep' ? 'reports' : 'tab', ic(t[2]) + '<small>' + t[1] + '</small>', t[0], tab === t[0] ? 'on' : ''); }).join('') + '</div>';
}
function room() {
  var c = S.c[cur], prev = ''; c.u = 0;
  var h = head(av(cur) + '<span class="tx"><b>' + name(cur) + '</b><small>' + (+cur === 0 ? 'ربات پشتیبانی' : '@' + esc(c.n)) + '</small></span>', btn('back', ic('back')), btn('more', ic('more'))) + '<div class="msgs" id="mxm">';
  c.m.forEach(function (m, i) {
    var d = day(m.at); if (d !== prev) h += '<div class="dy">' + (prev = d) + '</div>';
    h += '<div class="b' + (m.me ? ' me' : '') + '" data-mx="msg" data-v="' + i + '">' + (m.img ? '<button type="button" class="mx-photo" data-mx="photo" data-v="' + i + '" aria-label="نمایش تمام صفحه تصویر"><img src="' + esc(m.img) + '" alt="تصویر ارسال‌شده"></button>' : '') + esc(m.t || '') + '<small>' + hm(m.at) + (m.me ? (m.delivery === 'delivered' ? ' ✓✓' : ' ✓') : '') + '</small></div>';
    if (m.kb && i === c.m.length - 1) h += '<div class="kbd">' + BOT.map(function (b) { return btn('bot', b[1], b[0]); }).join('') + '</div>';
  });
  h += '</div>';
  if (+cur === 0 && !c.started) return h + '<div class="mf">' + btn('start', 'شروع', '', 'go') + '</div>';
  if (reply) h += '<div class="rp"><span>↩ ' + esc(reply.slice(0, 60)) + '</span>' + btn('noreply', '✕') + '</div>';
  if (emo) h += '<div class="em">' + '😀 😂 🥰 😍 😎 🤔 😢 😡 👍 👎 🙏 👏 🔥 ❤️ 🎉 🌹'.split(' ').map(function (x) { return btn('put', x, x); }).join('') + '</div>';
  return h + '<div class="mf">' + btn('emo', ic('smile')) + '<textarea id="mxi" rows="1" placeholder="پیام…"></textarea>' + (+cur === 0 ? btn('menu', ic('menu')) : btn('img', ic('clip'))) + btn('send', ic('send'), '', 'snd') + '</div>';
}
function draw() {
  if (box.className !== 'on') return;
  var old = $('mxi'), val = old ? old.value : '', foc = old && document.activeElement === old;
  box.innerHTML = !me.username ? head('ساخت نام کاربری', btn('close', ic('back'))) + '<div class="ml"><p>دوستانتان با این نام شما را پیدا می‌کنند.</p><input id="mxu" dir="ltr" maxlength="20" placeholder="username">' + btn('setu', 'ادامه', '', 'go') + '</div>' : cur === null ? home() : room();
  var i = $('mxi'), m = $('mxm'); if (i) { i.value = val; if (foc) i.focus(); } if (m) m.scrollTop = m.scrollHeight; if (query) filter();
}
function syncDelivery() {
  if (!me || !S || cur === null || !S.c[cur]) return;
  var ids = S.c[cur].m.filter(function (m) { return m.me && m.serverId && m.delivery !== 'delivered'; }).slice(-50).map(function (m) { return m.serverId; });
  if (!ids.length) return;
  api('GET', '/api/msgr/status?ids=' + encodeURIComponent(ids.join(','))).then(function (j) {
    var changed = false;
    (j.items || []).forEach(function (x) {
      var m = S.c[cur] && S.c[cur].m.find(function (v) { return String(v.serverId) === String(x.id); });
      if (m && x.delivered && m.delivery !== 'delivered') { m.delivery = 'delivered'; changed = true; }
    });
    if (changed) save().then(draw);
  }).catch(function () {});
}
function last(id) { var m = S.c[id].m; return m.length ? m[m.length - 1].at : 0; }
document.addEventListener('input', function (e) { if (e.target.id === 'mxq') { query = e.target.value; filter(); } });
function extra(a, v) {
  if (a === 'tab') { tab = v; query = ''; draw(); }
  else if (a === 'filter') { flt = v; draw(); }
  else if (a === 'emo') { emo = !emo; draw(); }
  else if (a === 'put') { $('mxi').value += v; }
  else if (a === 'copyme') copyText('@' + me.username);
  else if (a === 'invite') copyText('بیا در کوکو گفتگو کنیم: ' + location.origin + ' | نام کاربری من: @' + me.username);
  else if (a === 'more') sheet((+cur ? btn('repu', 'گزارش کاربر') : '') + btn('clear', 'پاک کردن تاریخچه') + (me.admin && +cur ? btn('verify', 'اعطای تیک آبی') + btn('limit', 'محدودیت دسترسی', cur) : ''));
  else if (a === 'repu') { report(+cur, 'گزارش کاربر @' + S.c[cur].n); shut(); }
  else if (a === 'clear') { S.c[cur].m = []; S.c[cur].started = 0; shut(); save(); draw(); }
  else if (a === 'wipe') sheet('<p>همه گفتگوها از این دستگاه پاک شود؟</p>' + btn('wipeok', 'بله، پاک کن'));
  else if (a === 'wipeok') { S = { c: {} }; chat(0, 'پشتیبانی کوکو'); shut(); save(); draw(); }
  else return false;
  return true;
}
function fail(e) { toast(e.message || 'خطا'); }
function send(text, img) {
  var id = cur, sup = +id === 0, c = S.c[id];
  if (sending) return;
  if (sup && me.admin) return toast('پیام کاربران در گفتگوهای جداگانه می‌آید');
  var t = (reply ? '↩ ' + reply.slice(0, 60) + '\n' : '') + text;
  if (!t.trim() && !img) return;
  sending = true;
  var button = box.querySelector('.mf .snd');
  if (button) { button.classList.add('sending'); button.setAttribute('aria-busy', 'true'); }
  api('POST', '/api/msgr/send', { to: sup ? 0 : +id, text: sup && c.topic ? '[' + c.topic + ']\n' + t : t, img: img }).then(function (result) {
    add(id, { me: 1, serverId: result.message_id, t: t, img: img, delivery: 'sent' });
    reply = ''; c.topic = ''; var i = $('mxi'); if (i && !img) i.value = '';
    return save().then(draw);
  }).catch(function (e) {
    fail(e);
  }).then(function () {
    sending = false;
    var b = box.querySelector('.mf .snd');
    if (b) { b.classList.remove('sending'); b.removeAttribute('aria-busy'); }
  });
}
function viewPhoto(src) {
  if (!src) return;
  var v = document.getElementById('mxviewer');
  if (!v) { v = document.createElement('div'); v.id = 'mxviewer'; v.className = 'mxviewer'; document.body.appendChild(v); }
  v.innerHTML = '<button type="button" class="mxv-close" aria-label="بستن" data-mx-view-close>×</button><img src="' + esc(src) + '" alt="تصویر تمام‌صفحه">';
  v.classList.add('on');
  document.body.classList.add('mx-view-open');
}
function closePhoto() {
  var v = document.getElementById('mxviewer');
  if (v) { v.classList.remove('on'); v.innerHTML = ''; }
  document.body.classList.remove('mx-view-open');
}
function sheet(h) { $('sh').innerHTML = '<div class="mxs">' + h + btn('x', 'بستن') + '</div>'; $('sh').className = 'mxo'; }
function shut() { $('sh').className = ''; $('sh').innerHTML = ''; }
function report(about, text) { api('POST', '/api/msgr/report', { about: about, text: text }).then(function () { toast('گزارش ارسال شد'); }, fail); }
function open(sup) { load().then(function () { box.className = 'on'; cur = sup ? 0 : null; tab = 'chat'; query = ''; emo = false; draw(); poll(); }).catch(fail); }
function menu() { add(0, { t: 'سلام 👋 چه کمکی لازم دارید؟', kb: 1 }); save(); draw(); }
function act(a, v, el) {
  if (extra(a, v)) return;
  var c = cur === null ? null : S.c[cur], m = c && c.m[v];
  if (a === 'photo') { if (m && m.img) viewPhoto(m.img); }
  else if (a === 'x') shut();
  else if (a === 'close') box.className = '';
  else if (a === 'back') { cur = null; reply = ''; draw(); }
  else if (a === 'tab') { tab = 'chat'; draw(); }
  else if (a === 'open') { cur = v; draw(); save(); }
  else if (a === 'setu') api('POST', '/api/msgr/username', { u: $('mxu').value.trim() }).then(function () { me.username = $('mxu').value.trim().toLowerCase(); draw(); }, fail);
  else if (a === 'new') sheet('<input id="mxf" dir="ltr" placeholder="@username">' + btn('find', 'شروع گفتگو', '', 'pri'));
  else if (a === 'find') api('GET', '/api/msgr/find?u=' + encodeURIComponent($('mxf').value.trim())).then(function (u) { chat(u.id, u.username).v = u.verified; cur = u.id; shut(); save(); draw(); }, fail);
  else if (a === 'start') { c.started = 1; menu(); }
  else if (a === 'menu') menu();
  else if (a === 'bot') { var b = BOT.filter(function (x) { return x[0] === v; })[0]; add(0, { me: 1, t: b[1] }); add(0, { t: b[2] }); c.topic = b[1]; save(); draw(); }
  else if (a === 'send') { var t = $('mxi').value.trim(); if (t) send(t); }
  else if (a === 'img') { $('rf').onchange = function () { var f = this.files[0]; this.value = ''; if (!f) return; var im = new Image(); im.onload = function () { var k = Math.min(1, 900 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = im.width * k; cv.height = im.height * k; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); send('', cv.toDataURL('image/jpeg', .7)); }; im.src = URL.createObjectURL(f); }; $('rf').click(); }
  else if (a === 'msg') sheet(btn('copy', 'کپی', v) + btn('reply', 'پاسخ', v) + btn('del', 'حذف از دستگاه من', v) + (!m.me && +cur ? btn('rep', 'گزارش', v) : ''));
  else if (a === 'copy') { copyText(m.t || ''); shut(); }
  else if (a === 'reply') { reply = m.t || 'عکس'; shut(); draw(); }
  else if (a === 'del') { c.m.splice(v, 1); shut(); save(); draw(); }
  else if (a === 'rep') { report(+cur, m.t || '[عکس]'); shut(); }
  else if (a === 'noreply') { reply = ''; draw(); }
  else if (a === 'verify') api('POST', '/api/msgr/verify', { user: +cur }).then(function () { toast('تیک آبی داده شد'); }, fail);
  else if (a === 'limit') sheet('<p>کدام بخش محدود شود؟</p>' + btn('lim', 'پیام‌رسان', v + ':msg') + btn('lim', 'هوش مصنوعی', v + ':ai') + btn('lim', 'هر دو', v + ':msg,ai') + btn('lim', 'رفع محدودیت', v + ':'));
  else if (a === 'lim') { var p = String(v).split(':'); api('POST', '/api/msgr/restrict', { user: +p[0], sections: p[1].split(',') }).then(function () { toast('اعمال شد'); shut(); }, fail); }
  else if (a === 'reports') api('GET', '/api/msgr/reports').then(function (j) { tab = 'rep'; draw(); $('mxl').innerHTML = j.items.map(function (x) { var u = x.about || x.src; return '<div class="b"><b dir="ltr">@' + esc(x.username || u) + '</b><span>' + esc(x.text) + '</span>' + btn('limit', 'محدود کردن', u) + '</div>'; }).join('') || '<p>گزارشی نیست</p>'; }, fail);
}
document.addEventListener('click', function (e) {
  if (e.target.closest('[data-mx-view-close]') || e.target.id === 'mxviewer') { closePhoto(); return; }
  var el = e.target.closest('[data-mx]'); if (el) return act(el.getAttribute('data-mx'), el.getAttribute('data-v'), el);
  if (e.target.closest('[data-do="mrep"]')) report(null, 'پاسخ هوش مصنوعی: ' + e.target.closest('.m').querySelector('.t').textContent);
  if (e.target.closest('[data-do="msup"]')) open(true);
});
var g = go; go = function (m) { if ((m === 'msg' || m === 'sup') && ME) return open(m === 'sup'); box.className = ''; return g(m); };
window.addEventListener('popstate', function () { closePhoto(); box.className = ''; shut(); });
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') closePhoto();
  if (e.key === 'Enter' && !e.shiftKey && e.target && e.target.id === 'mxi') { e.preventDefault(); var v = e.target.value.trim(); if (v) send(v); }
});
setInterval(function () { if (!document.hidden && box.className === 'on') { poll(); syncDelivery(); } }, 4000);
var deepLinkHandled = false;
setInterval(function () {
  if (window.ME && !deepLinkHandled) {
    try { var u = new URL(location.href), from = u.searchParams.get('from');
      if (u.searchParams.get('open') === 'msgr' && from !== null) { deepLinkHandled = true; openFromNotification(from); }
    } catch (e) {}
  }
}, 1000);
setInterval(function () {
  if (!document.hidden && window.ME) { if (me && me.id === ME.id) poll(); else load().catch(function () { }); }
}, 20000);
// پس از بازگشت از پس‌زمینه، دریافت صف فوراً از سر گرفته می‌شود.
document.addEventListener('visibilitychange', function () { if (!document.hidden && window.ME) { if (me && me.id === ME.id) poll(); else load().then(poll).catch(function () {}); } });
window.addEventListener('online', function () { if (window.ME && me && me.id === ME.id) poll(); });
})();
