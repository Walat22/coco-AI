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
function peerFor(id){return String(id)==='0'?Number(me.support_id||0):Number(id);}
function uid() { return me.id + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function relay(to, body) { return api('POST', '/api/msgr/send', { to: +to, body: body }); }
function targets(id) { var c = S.c[id]; return c.g ? c.g.m.filter(function (x) { return x !== me.id; }) : [+id]; }
function deliver(id, body) { var c = S.c[id]; if (c.g) body.g = c.g; return Promise.all(targets(id).map(function (t) { return relay(t, body); })); }
function refreshHistory(id) {
  var c = S.c[id], peer = peerFor(id); if (!c) return Promise.resolve();
  var unread = c.m.filter(function (m) { return !m.me && m.cid && !m.seen; });
  if (unread.length && !c.g && peer && box.className === 'on') relay(+id, { kind: 'read', ids: unread.map(function (m) { m.seen = 1; return m.cid; }) }).then(save).catch(function () { });
  c.u = 0;
  return peer ? api('GET', '/api/msgr/peer/' + peer).then(function (u) { c.p = u; c.on = u.online; }) : Promise.resolve();
}
function receive(x) {
  var b = x.body || {}, g = b.g, id, known = S.c[x.src];
  if (b.kind === 'story') { if (known && /^data:image\//.test(b.img)) (S.st = S.st || []).push({ n: known.n, img: b.img, at: +new Date(x.created_at) }); return; }
  if (/^(call|answer|end)$/.test(b.kind)) return signal(x, b, known);
  if (b.kind === 'gupd') { if (g && x.src === g.o && String(g.id).indexOf('g' + g.o + '_') === 0) { if (g.m.indexOf(me.id) < 0) delete S.c[g.id]; else chat(g.id, g.n).g = g; if (cur === g.id && !S.c[g.id]) cur = null; } return; }
  if (g) {
    if (String(g.id).indexOf('g' + g.o + '_') !== 0) return;
    var old = S.c[g.id];
    if (!old && (x.src !== g.o || g.m.indexOf(me.id) < 0)) return;
    if (old && old.g.m.indexOf(x.src) < 0) return;
    id = g.id; if (!old) chat(id, g.n).g = g;
  } else id = String(x.dev && !me.admin ? 0 : x.src);
  var c = chat(id, x.username || 'کاربر'), own = function (cid) { return c.m.filter(function (m) { return m.cid === cid && !m.me && m.from === x.src; })[0]; };
  if (!g) c.v = x.verified;
  if (b.kind === 'read') c.m.forEach(function (m) { if (m.me && b.ids.indexOf(m.cid) >= 0) m.delivery = 'read'; });
  else if (b.kind === 'edit') { var e = own(b.ref); if (e) { e.t = String(b.text); e.ed = 1; } }
  else if (b.kind === 'del') { var d = own(b.ref); if (d) c.m.splice(c.m.indexOf(d), 1); }
  else if (b.kind !== 'new') {
    if ((g && g.ch && x.src !== g.o) || (b.cid && own(b.cid))) return;
    c.m.push({ cid: b.cid, from: x.src, who: x.username, t: b.text || '', img: b.img || '', file: b.file || '', fn: b.fn || '', fw: b.fw, at: +new Date(x.created_at) });
    c.u = (+c.u || 0) + 1;
  }
}
function loadOlder() { }
function regroup(members) {
  var id = cur, c = S.c[id], g = c.g, all = g.m.concat(members).filter(function (x, i, a) { return x !== me.id && a.indexOf(x) === i; });
  g = { id: g.id, n: g.n, o: g.o, ch: g.ch, m: members };
  Promise.all(all.map(function (t) { return relay(t, { kind: 'gupd', g: g }); })).then(function () { c.g = g; save(); shut(); draw(); }, fail);
}
function stories() {
  S.st = (S.st || []).filter(function (s) { return Date.now() - s.at < 864e5; });
  return '<div class="sts">' + btn('story', '<span class="av">＋</span><small>استوری من</small>') + S.st.map(function (s, i) { return btn('see', '<span class="av ring"><img src="' + esc(s.img) + '"></span><small>' + esc(s.n) + '</small>', i); }).join('') + '</div>';
}
function shrink(accept, max, done) { var f = $('rf'); f.onchange = function () { var file = this.files[0]; this.value = ''; if (!file) return; var im = new Image(); im.onload = function () { var k = Math.min(1, max / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = im.width * k; cv.height = im.height * k; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); done(cv.toDataURL('image/jpeg', .7)); }; im.src = URL.createObjectURL(file); }; f.click(); }
function postStory() {
  var to = Object.keys(S.c).filter(function (id) { return +id > 0; });
  if (!to.length) return toast('اول یک مخاطب اضافه کنید');
  shrink('image/*', 800, function (img) { Promise.all(to.map(function (t) { return relay(t, { kind: 'story', img: img }); })).then(function () { (S.st = S.st || []).push({ n: 'من', img: img, at: Date.now() }); save(); draw(); }, fail); });
}
var call = null, ui = document.createElement('div'); ui.id = 'mxcall'; document.body.appendChild(ui);
function screen(status, ringing) {
  if (!ui.firstChild) ui.innerHTML = '<video id="vr" autoplay playsinline></video><video id="vl" autoplay playsinline muted></video><b></b><small></small><div></div>';
  ui.className = 'on'; ui.querySelector('b').textContent = call.name; ui.querySelector('small').textContent = status;
  ui.querySelector('div').innerHTML = (ringing ? btn('accept', 'پاسخ', '', 'yes') : btn('mic', 'میکروفن')) + btn('hang', 'قطع', '', 'no');
}
function connect() {
  var mine = call;
  return navigator.mediaDevices.getUserMedia({ audio: true, video: mine.video }).then(function (st) {
    if (call !== mine) { st.getTracks().forEach(function (t) { t.stop(); }); throw new Error('تماس قطع شد'); }
    mine.st = st; $('vl').srcObject = st;
    var pc = mine.pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    st.getTracks().forEach(function (t) { pc.addTrack(t, st); });
    pc.ontrack = function (e) { $('vr').srcObject = e.streams[0]; };
    pc.onconnectionstatechange = function () { if (call !== mine) return; if (pc.connectionState === 'connected') screen('متصل'); if (pc.connectionState === 'failed') { toast('اتصال تماس برقرار نشد'); hang(true); } };
    return pc;
  });
}
function gathered(pc) { return new Promise(function (ok) { if (pc.iceGatheringState === 'complete') return ok(); pc.onicegatheringstatechange = function () { if (pc.iceGatheringState === 'complete') ok(); }; setTimeout(ok, 3000); }); }
function negotiate(kind, make) {
  var mine = call, pc = mine.pc;
  return make.call(pc).then(function (d) { return pc.setLocalDescription(d); }).then(function () { return gathered(pc); }).then(function () { if (call === mine) return relay(mine.peer, { kind: kind, cid: mine.id, video: mine.video, sdp: pc.localDescription.sdp }); });
}
function callFail(e) { toast(e.message || 'دسترسی میکروفن یا دوربین داده نشد'); hang(true); }
function startCall(peer, video) {
  if (call) return;
  call = { id: uid(), peer: peer, video: video, name: S.c[peer].n }; screen('در حال تماس…');
  connect().then(function (pc) { return negotiate('call', pc.createOffer); }).catch(callFail);
}
function accept() {
  var mine = call; screen('در حال اتصال…');
  connect().then(function (pc) { return pc.setRemoteDescription({ type: 'offer', sdp: mine.sdp }).then(function () { return negotiate('answer', pc.createAnswer); }); }).catch(callFail);
}
function hang(tell) {
  if (!call) return; var c = call; call = null;
  if (tell) relay(c.peer, { kind: 'end', cid: c.id }).catch(function () { });
  if (c.st) c.st.getTracks().forEach(function (t) { t.stop(); }); if (c.pc) c.pc.close(); ui.className = ''; ui.innerHTML = '';
}
function signal(x, b, known) {
  if (!known) return;
  if (b.kind === 'call') {
    if (Date.now() - new Date(x.created_at) > 60000) { known.m.push({ from: x.src, t: '📞 تماس از دست رفته', at: +new Date(x.created_at) }); return; }
    if (call) { relay(x.src, { kind: 'end', cid: b.cid }).catch(function () { }); return; }
    call = { id: b.cid, peer: x.src, video: !!b.video, sdp: b.sdp, name: known.n }; screen(b.video ? 'تماس تصویری ورودی' : 'تماس صوتی ورودی', true);
  } else if (call && call.id === b.cid && call.peer === x.src) {
    if (b.kind === 'end') hang(false); else if (call.pc) call.pc.setRemoteDescription({ type: 'answer', sdp: b.sdp }).catch(callFail);
  }
}
box.addEventListener('scroll', function () { }, true);
function openFromNotification(id) {
  id = String(id || '');
  if (!/^\d+$/.test(id) || !ME) return;
  load().then(function () {
    box.className = 'on'; tab = 'chat'; query = ''; cur = null; draw();
    return poll();
  }).then(function () {
    if (Number(id) === Number(me.support_id)) id = '0';
    if (!S.c[id]) chat(id, id === '0' ? 'پشتیبانی کوکو' : 'کاربر ' + id);
    cur = id; draw();
    try { var u = new URL(location.href); u.searchParams.delete('open'); u.searchParams.delete('from'); history.replaceState({}, '', u.pathname + u.search + u.hash); } catch (e) {}
    return refreshHistory(id).then(draw).then(save);
  }).catch(fail);
}
window.addEventListener('coco:open-message', function (e) { openFromNotification(e.detail && e.detail.from); });
function poll() {
  if (!me || !S || busy || !window.ME || ME.id !== me.id) return Promise.resolve();
  busy = true;
  return api('GET', '/api/msgr/inbox?device_id=' + deviceId).then(function (j) {
    var items = j.items || []; if (!items.length) return;
    items.forEach(receive);
    return save().then(function () { return api('POST', '/api/msgr/ack', { ids: items.map(function (x) { return x.id; }), device_id: deviceId }); });
  }).then(function () { if (box.className === 'on' && cur !== null) return refreshHistory(cur); }).then(function () { pollErrorShown = false; draw(); })
    .catch(function (e) { if (!pollErrorShown) { toast('همگام‌سازی ناموفق بود: ' + (e.message || 'خطا')); pollErrorShown = true; } }).then(function () { busy = false; });
}
var flt = 'all', query = '', emo = false;
var P = { phone: 'M5 4h4l2 5-3 2a12 12 0 005 5l2-3 5 2v4C10 20 4 13 5 4z', cam: 'M3 7h12v10H3zM15 11l6-4v10l-6-4', home: 'M3 11l9-8 9 8M5 10v11h14V10', back: 'M9 5l7 7-7 7', chat: 'M4 5h16v11H10l-6 4z', user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-8 16-8 16 0', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', flag: 'M5 21V4h13l-3 4 3 4H5', pen: 'M4 20l4-1L20 7l-3-3L5 16z', send: 'M20 12L4 4l3 8-3 8zM7 12h13', clip: 'M19 11l-8 8a5 5 0 01-7-7l9-9a3 3 0 015 5l-9 9a1 1 0 01-2-2l8-8', smile: 'M12 21a9 9 0 100-18 9 9 0 000 18zM8 14q4 4 8 0M9 9v1M15 9v1', more: 'M12 5v1M12 12v1M12 19v1', menu: 'M4 6h16M4 12h16M4 18h16' };
function ic(n) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + P[n] + '"/></svg>'; }
function btn(a, t, v, c) { return '<button data-mx="' + a + '" data-v="' + (v == null ? '' : v) + '" class="' + (c || '') + '">' + t + '</button>'; }
function name(id) { var c = S.c[id]; return esc(c.n) + (+id === 0 || c.v ? TICK : ''); }
function hm(t) { return new Date(t).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }); }
function day(t) { return new Date(t).toLocaleDateString('fa-IR', { month: 'long', day: 'numeric' }); }
function av(id) { var ph = id === me.id ? me.photo : S.c[id] && S.c[id].p && S.c[id].p.photo; if (ph) return '<span class="av' + (S.c[id] && S.c[id].on ? ' on' : '') + '"><img src="' + esc(ph) + '"></span>'; return '<span class="av' + (S.c[id] && S.c[id].on ? ' on' : '') + '" style="background:hsl(' + ((parseInt(String(id).replace(/\D/g, ''), 10) || 0) % 360 * 67 + 260) % 360 + ',60%,52%)">' + (+id === 0 ? ic('chat') : esc(S.c[id].n.charAt(0).toUpperCase())) + '</span>'; }
function item(a, v, pic, title, sub, side) { return btn(a, pic + '<span class="tx"><b>' + title + '</b><small>' + sub + '</small></span>' + (side || ''), v, 'row'); }
function head(title, left, right) { return '<div class="mh">' + left + '<span class="ti">' + title + '</span>' + (right || '') + '</div>'; }
function filter() { var q = query.toLowerCase(); [].forEach.call(box.querySelectorAll('.ml .row'), function (r) { r.style.display = r.textContent.toLowerCase().indexOf(q) < 0 ? 'none' : ''; }); }
function home() {
  var ids = Object.keys(S.c).filter(function (id) { return !(me.admin && +id === 0); }).sort(function (a, b) { return (S.c[b].pin || 0) - (S.c[a].pin || 0) || last(b) - last(a); }), body;
  if (tab === 'chat') body = ids.filter(function (id) { if (flt === 'arch') return S.c[id].arch; if (S.c[id].arch) return false; return flt === 'all' || (flt === 'new' ? S.c[id].u : S.c[id].sup); }).map(function (id) { var c = S.c[id], m = c.m[c.m.length - 1]; return item('open', id, av(id), name(id), esc(m ? (m.me ? 'شما: ' : '') + (m.t || (m.img ? '🖼 عکس' : '📎 پیوست')) : 'برای شروع گفتگو بزنید'), '<span class="sd">' + (m ? hm(m.at) : '') + (c.u ? '<i>' + (+c.u).toLocaleString('fa-IR') + '</i>' : '') + '</span>'); }).join('') || '<p>گفتگویی نیست</p>';
  else if (tab === 'people') body = item('new', '', '<span class="av">' + ic('pen') + '</span>', 'افزودن مخاطب', 'با نام کاربری پیدا کنید') + item('invite', '', '<span class="av">' + ic('user') + '</span>', 'دعوت دوستان', 'کپی متن دعوت') + ids.filter(function (id) { return +id; }).map(function (id) { return item('open', id, av(id), name(id), '@' + esc(S.c[id].n)); }).join('');
  else if (tab === 'set') body = '<div class="mx-set-profile">' + av(me.id) + '<span><b>' + esc(me.name || me.username) + '</b><small dir="ltr">@' + esc(me.username) + '</small></span>' + btn('copyme', 'کپی') + btn('photoSet', 'عکس') + '</div>' + [['sProfile', 'user', 'ویرایش پروفایل', 'درباره من'], ['sUser', 'pen', 'نام کاربری', '@' + esc(me.username)], ['sPrivacy', 'gear', 'حریم خصوصی', 'آخرین بازدید و آنلاین بودن'], ['sNotif', 'flag', 'اعلان‌ها', 'اجازه اعلان دستگاه'], ['sLook', 'smile', 'ظاهر گفتگو', 'رنگ و اندازه متن'], ['wipe', 'menu', 'داده‌ها', 'پاک کردن حافظه موقت']].map(function (x) { return item(x[0], '', '<span class="av">' + ic(x[1]) + '</span>', x[2], x[3]); }).join('') + (me.admin ? '' : item('open', 0, av(0), 'ارتباط با پشتیبانی', 'مشکلات و درخواست تیک آبی'));
  else body = $('mxl') ? $('mxl').innerHTML : '';
  var tabs = [['chat', 'گفتگوها', 'chat'], ['people', 'مخاطبین', 'user']].concat(me.admin ? [['rep', 'گزارش‌ها', 'flag']] : [], [['set', 'تنظیمات', 'gear']]);
  return head({ chat: 'کوکو پیام‌رسان', people: 'مخاطبین', set: 'تنظیمات', rep: 'گزارش‌ها' }[tab], btn('close', ic('back')), btn('aiHome', ic('home') + '<small>هوش مصنوعی</small>', '', 'hm')) +
    (tab === 'chat' || tab === 'people' ? '<div class="sr"><input id="mxq" placeholder="جستجو…" value="' + esc(query) + '"></div>' : '') +
    (tab === 'chat' ? '<div class="chips">' + [['all', 'همه'], ['new', 'خوانده‌نشده'], ['arch', 'بایگانی'], ['sup', 'پشتیبانی']].filter(function (f) { return me.admin || f[0] !== 'sup'; }).map(function (f) { return btn('filter', f[1], f[0], flt === f[0] ? 'on' : ''); }).join('') + '</div>' : '') +
    (tab === 'chat' ? stories() : '') + '<div class="ml" id="' + (tab === 'rep' ? 'mxl' : 'mxh') + '">' + body + '</div>' + (tab === 'chat' ? btn('new', ic('pen'), '', 'fab') : '') +
    '<div class="mn">' + tabs.map(function (t) { return btn(t[0] === 'rep' ? 'reports' : 'tab', ic(t[2]) + '<small>' + t[1] + '</small>', t[0], tab === t[0] ? 'on' : ''); }).join('') + '</div>';
}
function room() {
  var c = S.c[cur], prev = ''; c.u = 0;
  var h = head(btn('profile', av(cur) + '<span class="tx"><b>' + name(cur) + '</b><small>' + (c.g ? (c.g.ch ? 'کانال · ' : 'گروه · ') + c.g.m.length.toLocaleString('fa-IR') + ' عضو' : +cur === 0 ? 'ربات پشتیبانی' : seen(c.p)) + '</small></span>', '', 'who'), btn('back', ic('back')), (+cur && !c.g ? btn('call', ic('phone'), 0) + btn('call', ic('cam'), 1) : '') + btn('more', ic('more'))) + '<div class="msgs" id="mxm">';
  c.m.forEach(function (m, i) {
    var d = day(m.at); if (d !== prev) h += '<div class="dy">' + (prev = d) + '</div>';
    h += '<div class="b' + (m.me ? ' me' : '') + '" data-mx="msg" data-v="' + i + '">' + (m.img ? '<button type="button" class="mx-photo" data-mx="photo" data-v="' + i + '" aria-label="نمایش تمام صفحه تصویر"><img src="' + esc(m.img) + '" alt="تصویر ارسال‌شده"></button>' : '') + media(m) + (m.fw ? '<i class="fw">هدایت‌شده</i>' : '') + (c.g && !m.me ? '<i class="fw">' + esc(m.who) + '</i>' : '') + esc(m.t || '') + '<small>' + (m.ed ? 'ویرایش‌شده · ' : '') + hm(m.at) + (m.me ? (m.delivery === 'read' ? ' <em>✓✓</em>' : m.delivery === 'delivered' ? ' ✓✓' : ' ✓') : '') + '</small></div>';
    if (m.kb && i === c.m.length - 1) h += '<div class="kbd">' + BOT.map(function (b) { return btn('bot', b[1], b[0]); }).join('') + '</div>';
  });
  h += '</div>';
  if (+cur === 0 && !c.started) return h + '<div class="mf">' + btn('start', 'شروع', '', 'go') + '</div>';
  if (reply) h += '<div class="rp"><span>↩ ' + esc(reply.slice(0, 60)) + '</span>' + btn('noreply', '✕') + '</div>';
  if (emo) h += '<div class="em">' + '😀 😂 🥰 😍 😎 🤔 😢 😡 👍 👎 🙏 👏 🔥 ❤️ 🎉 🌹'.split(' ').map(function (x) { return btn('put', x, x); }).join('') + '</div>';
  if (c.g && c.g.ch && c.g.o !== me.id) return h;
  return h + '<div class="mf">' + btn('emo', ic('smile')) + '<textarea id="mxi" rows="1" placeholder="پیام…"></textarea>' + (+cur === 0 ? btn('menu', ic('menu')) : btn('img', ic('clip'))) + btn('voice', rec ? '⏹' : '🎤') + btn('send', ic('send'), '', 'snd') + '</div>';
}
var lastH = '', lastView = '';
var look = {}; try { look = JSON.parse(localStorage.getItem('coco_mx_ui') || '{}'); } catch (e) { }
function paint() { box.style.setProperty('--mxa', look.a || '#7c4dff'); box.style.setProperty('--mxf', look.f || '15px'); }
function draw() {
  if (box.className !== 'on') return;
  paint();
  var h = !me.username ? head('ساخت نام کاربری', btn('close', ic('back'))) + '<div class="ml"><p>دوستانتان با این نام شما را پیدا می‌کنند.</p><input id="mxu" dir="ltr" maxlength="20" placeholder="username">' + btn('setu', 'ادامه', '', 'go') + '</div>' : cur === null ? home() : room();
  if (h === lastH) return;
  var view = cur === null ? tab : 'c' + cur, same = view === lastView, old = $('mxi'), val = old && same ? old.value : '', foc = old && document.activeElement === old, pane = box.querySelector('.msgs,.ml'), top = pane ? pane.scrollTop : 0, end = pane && pane.scrollHeight - top - pane.clientHeight < 60;
  box.innerHTML = lastH = h; lastView = view;
  var i = $('mxi'), m = box.querySelector('.msgs,.ml'); if (i) { i.value = val; if (foc) i.focus(); }
  if (m) { m.scrollTop = cur !== null && (!same || end) ? m.scrollHeight : same ? top : 0; if (!same) m.classList.add('in'); }
  if (query) filter();
}
function seen(u) {
  if (!u) return '…'; if (u.online) return 'آنلاین'; if (!u.seen) return 'آخرین بازدید به‌تازگی';
  var n = Math.max(1, Math.round((Date.now() - new Date(u.seen)) / 60000));
  return 'آخرین بازدید ' + (n < 60 ? n.toLocaleString('fa-IR') + ' دقیقه پیش' : day(u.seen) + '، ' + hm(u.seen));
}
function settings(body) { return api('POST', '/api/msgr/settings', body); }
function more(a, v) {
  var c = cur === null ? null : S.c[cur], m = c && c.m[v];
  if (a === 'call') startCall(+cur, v === '1');
  else if (a === 'accept') accept();
  else if (a === 'hang') hang(true);
  else if (a === 'mic' && call && call.st) call.st.getAudioTracks().forEach(function (t) { t.enabled = !t.enabled; toast(t.enabled ? 'میکروفن روشن' : 'میکروفن قطع'); });
  else if (a === 'story') postStory();
  else if (a === 'see') viewPhoto(S.st[v].img);
  else if (a === 'arch') { c.arch = !c.arch; save(); shut(); cur = null; draw(); }
  else if (a === 'members') sheet(c.g.m.filter(function (id) { return id !== me.id; }).map(function (id) { return btn('kick', 'حذف ' + esc(S.c[id] ? S.c[id].n : 'کاربر ' + id), id); }).join('') + '<input id="mxadd" dir="ltr" placeholder="username">' + btn('addm', 'افزودن عضو', '', 'go'));
  else if (a === 'kick') regroup(c.g.m.filter(function (id) { return id !== +v; }));
  else if (a === 'addm') api('GET', '/api/msgr/find?u=' + encodeURIComponent($('mxadd').value.trim())).then(function (u) { if (c.g.m.indexOf(u.id) < 0) regroup(c.g.m.concat(u.id)); }, fail);
  else if (a === 'photoSet') { var f = $('rf'); f.onchange = function () { var file = this.files[0]; this.value = ''; if (!file) return; var im = new Image(); im.onload = function () { var cv = document.createElement('canvas'), n = Math.min(im.width, im.height); cv.width = cv.height = 128; cv.getContext('2d').drawImage(im, (im.width - n) / 2, (im.height - n) / 2, n, n, 0, 0, 128, 128); var d = cv.toDataURL('image/jpeg', .75); settings({ photo: d }).then(function () { me.photo = d; draw(); }, fail); }; im.src = URL.createObjectURL(file); }; f.click(); }
  else if (a === 'msg') { if (window.event && /^(AUDIO|VIDEO|A)$/.test(window.event.target.tagName)) return true; sheet(btn('copy', 'کپی', v) + btn('reply', 'پاسخ', v) + btn('fwd', 'هدایت', v) + (m.me && m.cid ? btn('edit', 'ویرایش', v) + btn('delall', 'حذف برای همه', v) : '') + btn('del', 'حذف از دستگاه من', v) + (!m.me && m.from ? btn('rep', 'گزارش', v) : '')); }
  else if (a === 'edit') { editing = { id: cur, cid: m.cid }; shut(); $('mxi').value = m.t; $('mxi').focus(); toast('متن را اصلاح و ارسال کنید'); }
  else if (a === 'send' && editing && editing.id === cur) { var t = $('mxi').value.trim(), ref = editing.cid; if (t) deliver(cur, { kind: 'edit', ref: ref, text: t }).then(function () { c.m.forEach(function (x) { if (x.cid === ref) { x.t = t; x.ed = 1; } }); editing = null; $('mxi').value = ''; save(); draw(); }, fail); }
  else if (a === 'delall') deliver(cur, { kind: 'del', ref: m.cid }).then(function () { c.m.splice(v, 1); shut(); save(); draw(); }, fail);
  else if (a === 'fwd') sheet(Object.keys(S.c).filter(function (id) { var g = S.c[id].g; return !g || !g.ch || g.o === me.id; }).map(function (id) { return btn('fwdto', esc(S.c[id].n), id + '|' + cur + '|' + v); }).join(''));
  else if (a === 'fwdto') { var p = v.split('|'), x = S.c[p[1]].m[p[2]]; shut(); cur = p[0]; reply = ''; draw(); send(x.t, { img: x.img, file: x.file, fn: x.fn, fw: 1 }); }
  else if (a === 'img') pick('*/*');
  else if (a === 'voice') voice();
  else if (a === 'newg' || a === 'newc') sheet('<input id="mxgn" maxlength="40" placeholder="' + (a === 'newg' ? 'نام گروه' : 'نام کانال') + '"><input id="mxgm" dir="ltr" placeholder="user1, user2">' + btn('mk', 'ساختن', a === 'newc' ? 1 : 0, 'go'));
  else if (a === 'mk') makeGroup(v === '1');
  else if (a === 'profile' && c.g) sheet('<div class="pf">' + av(cur) + '<b>' + esc(c.n) + '</b><small>' + (c.g.ch ? 'کانال' : 'گروه') + ' · ' + c.g.m.length.toLocaleString('fa-IR') + ' عضو</small></div>' + (c.g.o === me.id ? btn('members', 'مدیریت اعضا') : '') + btn('arch', c.arch ? 'خروج از بایگانی' : 'بایگانی') + btn('pin', c.pin ? 'برداشتن سنجاق' : 'سنجاق'));
  else if (a === 'profile') { var u = c.p || {}; sheet('<div class="pf">' + av(cur) + '<b>' + name(cur) + '</b><small>' + (+cur ? seen(c.p) : 'پشتیبانی رسمی') + '</small>' + (u.username ? '<small dir="ltr">@' + esc(u.username) + '</small>' : '') + '<p>' + esc(u.bio || '') + '</p></div>' + (u.username ? btn('copyu', 'کپی نام کاربری', u.username) : '') + btn('pin', c.pin ? 'برداشتن سنجاق' : 'سنجاق گفتگو')); }
  else if (a === 'copyu') copyText('@' + v);
  else if (a === 'pin') { c.pin = c.pin ? 0 : 1; save(); shut(); }
  else if (a === 'sProfile') settings({}).then(function (u) { sheet('<input id="mxbio" maxlength="140" placeholder="درباره من" value="' + esc(u.bio) + '">' + btn('saveBio', 'ذخیره', '', 'go')); }, fail);
  else if (a === 'saveBio') settings({ bio: $('mxbio').value }).then(function () { shut(); toast('ذخیره شد'); }, fail);
  else if (a === 'sUser') sheet('<input id="mxu" dir="ltr" maxlength="20" placeholder="username">' + btn('setu', 'ذخیره', '', 'go'));
  else if (a === 'sPrivacy') settings({}).then(function (u) { sheet('<p>آخرین بازدید شما ' + (u.hide_seen ? 'پنهان است' : 'نمایش داده می‌شود') + '</p>' + btn('hide', u.hide_seen ? 'نمایش بده' : 'پنهان کن', u.hide_seen ? 0 : 1)); }, fail);
  else if (a === 'hide') settings({ hide_seen: v === '1' }).then(function () { shut(); toast('ذخیره شد'); }, fail);
  else if (a === 'sNotif') { if (window.Notification) Notification.requestPermission().then(function (p) { toast(p === 'granted' ? 'اعلان فعال است' : 'اجازه اعلان داده نشد'); }); else toast('اعلان را از تنظیمات گوشی فعال کنید'); }
  else if (a === 'sLook') sheet('<div class="sw">' + ['#7c4dff', '#2b8cff', '#00a884', '#e0487b', '#e8833a'].map(function (x) { return '<button data-mx="color" data-v="' + x + '" style="background:' + x + '"></button>'; }).join('') + '</div>' + btn('font', 'متن کوچک', '13px') + btn('font', 'متن معمولی', '15px') + btn('font', 'متن بزرگ', '18px'));
  else if (a === 'color' || a === 'font') { look[a === 'color' ? 'a' : 'f'] = v; try { localStorage.setItem('coco_mx_ui', JSON.stringify(look)); } catch (e) { } paint(); shut(); }
  else return false;
  return true;
}
function syncDelivery(){if(cur!==null)refreshHistory(cur).then(draw).catch(function(){});}
function last(id) { var m = S.c[id].m; return m.length ? m[m.length - 1].at : 0; }
document.addEventListener('input', function (e) { if (e.target.id === 'mxq') { query = e.target.value; filter(); } });
function extra(a, v) {
  if (a === 'tab') { tab = v; query = ''; draw(); }
  else if (a === 'filter') { flt = v; draw(); }
  else if (a === 'emo') { emo = !emo; draw(); }
  else if (a === 'put') { $('mxi').value += v; }
  else if (a === 'copyme') copyText('@' + me.username);
  else if (a === 'invite') copyText('بیا در کوکو گفتگو کنیم: ' + location.origin + ' | نام کاربری من: @' + me.username);
  else if (a === 'more') sheet((+cur ? btn('repu', 'گزارش کاربر') : '') + btn('clear', 'پاک کردن تاریخچه') + btn('arch', S.c[cur].arch ? 'خروج از بایگانی' : 'بایگانی') + (me.admin && +cur ? btn('verify', 'اعطای تیک آبی') + btn('limit', 'محدودیت دسترسی', cur) : ''));
  else if (a === 'repu') { report(+cur, 'گزارش کاربر @' + S.c[cur].n); shut(); }
  else if (a === 'clear') { S.c[cur].cut = Date.now(); S.c[cur].m = []; S.c[cur].started = 0; shut(); save(); draw(); }
  else if (a === 'wipe') sheet('<p>همه گفتگوها از این دستگاه پاک شود؟</p>' + btn('wipeok', 'بله، پاک کن'));
  else if (a === 'wipeok') { S = { c: {} }; chat(0, 'پشتیبانی کوکو'); shut(); save(); draw(); }
  else if (a === 'mxProfile') { box.className=''; if(typeof go==='function')go('acc'); }
  else if (a === 'mxNotifications') { box.className=''; if(typeof settingsNotificationsPage==='function')settingsNotificationsPage();else if(typeof go==='function')go('set'); }
  else if (a === 'mxPrivacy') { box.className=''; if(typeof settingsPrivacyPage==='function')settingsPrivacyPage();else if(typeof go==='function')go('set'); }
  else if (a === 'mxStorage') { box.className=''; if(typeof settingsStoragePage==='function')settingsStoragePage();else if(typeof go==='function')go('set'); }
  else if (a === 'mxAppearance') { box.className=''; if(typeof settingsAppearancePage==='function')settingsAppearancePage();else if(typeof go==='function')go('set'); }
  else return more(a, v);
  return true;
}
function fail(e) { toast(e.message || 'خطا'); }
var editing = null, rec = null;
function send(text, extraData) {
  var id = cur, c = S.c[id], sup = id !== null && String(id) === '0';
  if (sending) return;
  if (sup && me.admin) return toast('پیام کاربران در گفتگوهای جداگانه می‌آید');
  var t = (reply ? '↩ ' + reply.slice(0, 60) + '\n' : '') + text, body = { cid: uid(), text: sup && c.topic ? '[' + c.topic + ']\n' + t : t };
  for (var k in extraData || {}) body[k] = extraData[k];
  if (!t.trim() && !body.img && !body.file && !body.fw) return;
  sending = true;
  deliver(id, body).then(function () {
    add(id, { me: 1, cid: body.cid, t: t, img: body.img || '', file: body.file || '', fn: body.fn || '', fw: body.fw, delivery: 'sent' });
    reply = ''; c.topic = ''; var i = $('mxi'); if (i && !extraData) i.value = '';
    return save().then(draw);
  }).catch(fail).then(function () { sending = false; });
}
function sendFile(f) {
  if (!f) return;
  if (/^image\//.test(f.type)) { var im = new Image(); im.onload = function () { var k = Math.min(1, 900 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = im.width * k; cv.height = im.height * k; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); send('', { img: cv.toDataURL('image/jpeg', .7) }); }; im.src = URL.createObjectURL(f); return; }
  if (f.size > 500000) return toast('حداکثر حجم فایل و ویدیو ۵۰۰ کیلوبایت است');
  var r = new FileReader(); r.onload = function () { send('', { file: r.result, fn: f.name || 'voice' }); }; r.readAsDataURL(f);
}
function pick(accept) { var i = $('rf'), old = i.getAttribute('accept'); i.setAttribute('accept', accept); i.onchange = function () { var f = this.files[0]; this.value = ''; if (old === null) i.removeAttribute('accept'); else i.setAttribute('accept', old); sendFile(f); }; i.click(); }
function voice() {
  if (rec) return rec.stop();
  if (!window.MediaRecorder || !navigator.mediaDevices) return pick('audio/*');
  navigator.mediaDevices.getUserMedia({ audio: true }).then(function (st) {
    var parts = [], id = cur; rec = new MediaRecorder(st, { audioBitsPerSecond: 24000 });
    rec.ondataavailable = function (e) { parts.push(e.data); };
    rec.onstop = function () { st.getTracks().forEach(function (t) { t.stop(); }); rec = null; if (cur === id) sendFile(new Blob(parts, { type: 'audio/webm' })); draw(); };
    rec.start(); draw(); var mine = rec; setTimeout(function () { if (rec === mine) rec.stop(); }, 60000);
  }).catch(function () { toast('دسترسی میکروفن داده نشد'); });
}
function media(m) {
  if (!m.file) return '';
  var src = esc(m.file);
  return /^data:audio/.test(m.file) ? '<audio controls src="' + src + '"></audio>' : /^data:video/.test(m.file) ? '<video controls playsinline src="' + src + '"></video>' : /^data:/.test(m.file) ? '<a download="' + esc(m.fn) + '" href="' + src + '">📄 ' + esc(m.fn) + '</a>' : '';
}
function makeGroup(ch) {
  var n = $('mxgn').value.trim(), names = $('mxgm').value.split(/[\s,،]+/).filter(Boolean);
  if (!n || !names.length) return toast('نام و حداقل یک نام کاربری لازم است');
  Promise.all(names.slice(0, 30).map(function (u) { return api('GET', '/api/msgr/find?u=' + encodeURIComponent(u)); })).then(function (us) {
    var g = { id: 'g' + me.id + '_' + Date.now().toString(36), n: n, o: me.id, ch: ch, m: [me.id].concat(us.map(function (u) { return u.id; })) };
    chat(g.id, n).g = g; cur = g.id; shut();
    return deliver(g.id, { kind: 'new' }).then(save).then(draw);
  }).catch(fail);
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
function open(sup) { return load().then(function () { box.className='on';cur=sup?0:null;tab='chat';query='';emo=false;draw();return poll().then(function(){if(sup&&me.support_id)return refreshHistory(0).then(draw);}); }).catch(fail); }
function menu() { add(0, { t: 'سلام 👋 چه کمکی لازم دارید؟', kb: 1 }); save(); draw(); }
function act(a, v, el) {
  if (extra(a, v)) return;
  var c = cur === null ? null : S.c[cur], m = c && c.m[v];
  if (a === 'photo') { if (m && m.img) viewPhoto(m.img); }
  else if (a === 'x') shut();
  else if (a === 'close') box.className = '';
  else if (a === 'aiHome') { box.className=''; if(typeof go==='function')go('home'); }
  else if (a === 'back') { cur = null; reply = ''; draw(); }
  else if (a === 'tab') { tab = 'chat'; draw(); }
  else if (a === 'open') { cur = v; draw(); save(); refreshHistory(v).then(draw).catch(fail); }
  else if (a === 'setu') api('POST', '/api/msgr/username', { u: $('mxu').value.trim() }).then(function () { me.username = $('mxu').value.trim().toLowerCase(); shut(); draw(); }, fail);
  else if (a === 'new') sheet('<input id="mxf" dir="ltr" placeholder="@username">' + btn('find', 'شروع گفتگو', '', 'go') + btn('newg', 'ساخت گروه') + btn('newc', 'ساخت کانال'));
  else if (a === 'find') api('GET', '/api/msgr/find?u=' + encodeURIComponent($('mxf').value.trim())).then(function (u) { chat(u.id, u.username).v = u.verified; cur = u.id; shut(); save(); draw(); refreshHistory(u.id).then(draw).catch(fail); }, fail);
  else if (a === 'start') { c.started = 1; menu(); }
  else if (a === 'menu') menu();
  else if (a === 'bot') { var b = BOT.filter(function (x) { return x[0] === v; })[0]; add(0, { me: 1, t: b[1] }); add(0, { t: b[2] }); c.topic = b[1]; save(); draw(); }
  else if (a === 'send') { var t = $('mxi').value.trim(); if (t) send(t); }
  else if (a === 'img') { $('rf').onchange = function () { var f = this.files[0]; this.value = ''; if (!f) return; var im = new Image(); im.onload = function () { var k = Math.min(1, 900 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = im.width * k; cv.height = im.height * k; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); send('', cv.toDataURL('image/jpeg', .7)); }; im.src = URL.createObjectURL(f); }; $('rf').click(); }
  else if (a === 'msg') sheet(btn('copy', 'کپی', v) + btn('reply', 'پاسخ', v) + btn('del', 'حذف از دستگاه من', v) + (!m.me && +cur ? btn('rep', 'گزارش', v) : ''));
  else if (a === 'copy') { copyText(m.t || ''); shut(); }
  else if (a === 'reply') { reply = m.t || 'عکس'; shut(); draw(); }
  else if (a === 'del') { (c.gone = c.gone || {})[m.serverId] = 1; c.m.splice(v, 1); shut(); save(); draw(); }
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
setInterval(function () { if (!document.hidden && box.className === 'on') { poll(); } }, 4000);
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
}, 7000);
// پس از بازگشت از پس‌زمینه، دریافت صف فوراً از سر گرفته می‌شود.
document.addEventListener('visibilitychange', function () { if (!document.hidden && window.ME) { if (me && me.id === ME.id) poll(); else load().then(poll).catch(function () {}); } });
window.addEventListener('online', function () { if (window.ME && me && me.id === ME.id) poll(); });
})();
