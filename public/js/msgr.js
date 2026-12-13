(function () {
var S, me, cur = null, tab = 'chat', busy, reply = '';
var TICK = ' <i class="tk">✓</i>';
var BOT = [['bug', '🛠 گزارش مشکل', 'مشکل را کامل بنویسید.'], ['tick', '✔️ درخواست تیک آبی', 'دلیل درخواست و معرفی خود را بنویسید.'], ['idea', '💡 پیشنهاد', 'پیشنهادتان را بنویسید.'], ['rep', '🚩 گزارش تخلف', 'نام کاربری فرد و شرح تخلف را بنویسید.']];
var box = document.createElement('div'); box.id = 'mx'; document.body.appendChild(box);
function idb(v) { return new Promise(function (ok, no) { var o = indexedDB.open('cocomsg' + me.id, 1); o.onupgradeneeded = function () { o.result.createObjectStore('s'); }; o.onerror = no; o.onsuccess = function () { var t = o.result.transaction('s', 'readwrite'), s = t.objectStore('s'), q = v ? s.put(v, 1) : s.get(1); t.oncomplete = function () { o.result.close(); ok(q.result); }; t.onerror = no; }; }); }
function save() { return idb(S); }
function chat(id, name) { return S.c[id] || (S.c[id] = { n: name, m: [] }); }
function load() { return api('GET', '/api/msgr/me').then(function (j) { var same = me && me.id === j.id; me = j; if (same && S) return; return idb().then(function (v) { S = v || { c: {} }; chat(0, 'پشتیبانی کوکو'); }); }); }
function add(id, m) { m.at = m.at || Date.now(); S.c[id].m.push(m); }
function poll() {
  if (!me || !S || busy || !ME || ME.id !== me.id) return; busy = true;
  api('GET', '/api/msgr/inbox').then(function (j) {
    if (!j.items.length) return;
    j.items.forEach(function (x) {
      var sup = x.dev && !me.admin, id = sup ? 0 : x.src;
      var c = chat(id, x.username || 'کاربر ' + x.src); c.v = x.verified; c.u = 1; if (x.body.support) c.sup = 1;
      add(id, { t: x.body.text, img: x.body.img, at: +new Date(x.created_at) });
    });
    return save().then(function () { return api('POST', '/api/msgr/ack', { ids: j.items.map(function (x) { return x.id; }) }); }).then(draw);
  }).catch(function () { }).then(function () { busy = false; });
}
function btn(a, t, v, c) { return '<button data-mx="' + a + '" data-v="' + (v == null ? '' : v) + '" class="' + (c || '') + '">' + t + '</button>'; }
function name(id) { var c = S.c[id]; return esc(c.n) + (+id === 0 || c.v ? TICK : ''); }
function hm(t) { return new Date(t).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }); }
function draw() {
  if (box.className !== 'on') return;
  var old = $('mxi'), val = old ? old.value : '', foc = old && document.activeElement === old, h;
  if (!me.username) h = '<header>' + btn('close', '›') + '<b>ساخت نام کاربری</b></header><main><p>دیگران فقط با این نام شما را پیدا می‌کنند.</p><input id="mxu" dir="ltr" maxlength="20" placeholder="username">' + btn('setu', 'ثبت', '', 'pri') + '</main>';
  else if (cur === null) {
    var ids = Object.keys(S.c).sort(function (a, b) { return last(b) - last(a); });
    h = '<header>' + btn('close', '›') + '<b>پیام‌رسان</b><small dir="ltr">@' + esc(me.username) + '</small></header><nav>' + btn('tab', 'گفتگوها', 'chat', tab === 'chat' ? 'on' : '') + (me.admin ? btn('reports', 'گزارش‌ها', '', tab === 'rep' ? 'on' : '') : '') + '</nav><main id="mxl">' + ids.map(function (id) { var c = S.c[id], m = c.m[c.m.length - 1]; return btn('open', '<span class="av">' + esc(c.n.charAt(0).toUpperCase()) + '</span><span><b>' + name(id) + '</b><small>' + esc(m ? m.t || '🖼 عکس' : 'برای شروع بزنید') + '</small></span>' + (c.u ? '<i class="dot"></i>' : ''), id, 'row'); }).join('') + '</main>' + btn('new', '＋', '', 'fab');
  } else {
    var c = S.c[cur]; c.u = 0;
    h = '<header>' + btn('back', '›') + '<span class="av">' + esc(c.n.charAt(0).toUpperCase()) + '</span><b>' + name(cur) + '</b>' + (me.admin && +cur ? btn('verify', 'تیک') + btn('limit', 'محدودیت', cur) : '') + '</header><main id="mxm">' + c.m.map(function (m, i) { return '<div class="b' + (m.me ? ' me' : '') + '" data-mx="msg" data-v="' + i + '">' + (m.img ? '<img src="' + esc(m.img) + '">' : '') + '<span>' + esc(m.t || '') + '</span><small>' + hm(m.at) + (m.me ? ' ✓' : '') + '</small></div>' + (m.kb && i === c.m.length - 1 ? '<div class="kbd">' + BOT.map(function (b) { return btn('bot', b[1], b[0]); }).join('') + '</div>' : ''); }).join('') + '</main>';
    h += +cur === 0 && !me.admin && !c.started ? '<footer>' + btn('start', 'شروع', '', 'pri') + '</footer>' : (reply ? '<div class="rp">↩ ' + esc(reply.slice(0, 60)) + btn('noreply', '✕') + '</div>' : '') + '<footer>' + (+cur === 0 ? btn('menu', '☰') : btn('img', '📎')) + '<textarea id="mxi" rows="1" placeholder="نوشتن پیام…"></textarea>' + btn('send', '➤', '', 'pri') + '</footer>';
  }
  box.innerHTML = h;
  var i = $('mxi'), m = $('mxm'); if (i) { i.value = val; if (foc) i.focus(); } if (m) m.scrollTop = m.scrollHeight;
}
function last(id) { var m = S.c[id].m; return m.length ? m[m.length - 1].at : +id === 0 ? 1 : 0; }
function fail(e) { toast(e.message || 'خطا'); }
function send(text, img) {
  var id = cur, sup = +id === 0, c = S.c[id];
  if (sup && me.admin) return toast('پیام کاربران در گفتگوهای جداگانه می‌آید');
  var t = (reply ? '↩ ' + reply.slice(0, 60) + '\n' : '') + text;
  api('POST', '/api/msgr/send', { to: sup ? 0 : +id, text: sup && c.topic ? '[' + c.topic + ']\n' + t : t, img: img }).then(function () {
    add(id, { me: 1, t: t, img: img }); reply = ''; c.topic = ''; var i = $('mxi'); if (i && !img) i.value = ''; return save().then(draw);
  }).catch(fail);
}
function sheet(h) { $('sh').innerHTML = '<div class="mxs">' + h + btn('x', 'بستن') + '</div>'; $('sh').className = 'mxo'; }
function shut() { $('sh').className = ''; $('sh').innerHTML = ''; }
function report(about, text) { api('POST', '/api/msgr/report', { about: about, text: text }).then(function () { toast('گزارش ارسال شد'); }, fail); }
function open(sup) { load().then(function () { box.className = 'on'; cur = sup ? 0 : null; tab = 'chat'; draw(); poll(); }).catch(fail); }
function menu() { add(0, { t: 'سلام 👋 چه کمکی لازم دارید؟', kb: 1 }); save(); draw(); }
function act(a, v, el) {
  var c = cur === null ? null : S.c[cur], m = c && c.m[v];
  if (a === 'x') shut();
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
  var el = e.target.closest('[data-mx]'); if (el) return act(el.getAttribute('data-mx'), el.getAttribute('data-v'), el);
  if (e.target.closest('[data-do="mrep"]')) report(null, 'پاسخ هوش مصنوعی: ' + e.target.closest('.m').querySelector('.t').textContent);
  if (e.target.closest('[data-do="msup"]')) open(true);
});
var g = go; go = function (m) { if ((m === 'msg' || m === 'sup') && ME) return open(m === 'sup'); box.className = ''; return g(m); };
window.addEventListener('popstate', function () { box.className = ''; shut(); });
setInterval(function () { if (!document.hidden && box.className === 'on') poll(); }, 4000);
setInterval(function () { if (!document.hidden && window.ME) { if (me && me.id === ME.id) poll(); else load().catch(function () { }); } }, 20000);
})();
