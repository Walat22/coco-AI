// فقط اتصال رابط کاربری به سرور؛ ظاهر دست‌نخورده است
(function () {
var me, busy, call = null, O = { render: renderChatMessages, nav: navigateTo, save: saveUserProfile, search: handleSearchInput, add: submitNewContact };
function api(u, b) { return fetch('/api/msgr/' + u, { method: b ? 'POST' : 'GET', credentials: 'same-origin', headers: b ? { 'Content-Type': 'application/json' } : {}, body: b && JSON.stringify(b) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'خطا ' + r.status); return j; }); }); }
function status(t) { var e = document.getElementById('connection-badge'); if (e) e.textContent = t; }
function fail(e) { status('⚠ ' + e.message); }
function db(v) { return new Promise(function (ok, no) { var o = indexedDB.open('cocotg' + me.id, 1); o.onupgradeneeded = function () { o.result.createObjectStore('s'); }; o.onerror = no; o.onsuccess = function () { var t = o.result.transaction('s', 'readwrite'), q = v ? t.objectStore('s').put(v, 1) : t.objectStore('s').get(1); t.oncomplete = function () { o.result.close(); ok(q.result); }; t.onerror = no; }; }); }
function save() { return db(state.chats).catch(fail); }
function now() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function chatFor(peer, name) {
  var c = state.chats.filter(function (x) { return x.peer === peer || (peer && x.type === 'private' && x.username === '@' + name); })[0];
  if (!c) { c = { id: 'u' + peer, type: 'private', name: peer ? name : 'پشتیبانی رسمی کوکو', username: '@' + (peer ? name : 'koko_support'), avatarColor: '#3390ec', messages: [] }; state.chats.unshift(c); }
  c.peer = peer; return c;
}
function active() { return state.chats.filter(function (c) { return c.id === state.activeChatId; })[0]; }
function peerOf(c) {
  if (c.peer !== undefined) return Promise.resolve(c.peer);
  var u = String(c.username || '').replace('@', '');
  if (u === 'koko_support') return Promise.resolve(c.peer = 0);
  if (c.type !== 'private' || !u) return Promise.reject(new Error('این گفتگو هنوز به سرور وصل نیست'));
  return api('find?u=' + encodeURIComponent(u)).then(function (j) { return c.peer = j.id; });
}
function send(extra) {
  var c = active(); if (!c) return;
  var m = { id: me.id + '-' + Date.now(), me: 1, text: extra.text || '', time: now(), replyTo: state.replyingToText };
  for (var k in extra) m[k] = extra[k];
  peerOf(c).then(function (p) { return api('send', { to: p, body: { sup: me.admin && c.sup, cid: m.id, text: m.text, replyTo: m.replyTo, img: m.img, file: m.file, fn: m.fn } }); })
    .then(function () { c.messages.push(m); cancelReply(); renderChatMessages(); renderChatList(); save(); var i = document.getElementById('chat-message-input'); if (!extra.img && !extra.file) i.value = ''; }).catch(function (e) { alert(e.message); });
}
window.sendChatMessage = function () { var t = document.getElementById('chat-message-input').value.trim(); if (t) send({ text: t }); };
window.renderChatMessages = function () {
  var c = active(); if (!c || !c.messages.length) return O.render();
  var box = document.getElementById('chat-messages-list');
  box.innerHTML = c.messages.map(function (m, i) {
    var f = m.img ? '<img class="rounded-lg max-w-full" src="' + escapeHtml(m.img) + '">' : m.file ? (/^data:audio/.test(m.file) ? '<audio controls class="max-w-full" src="' + escapeHtml(m.file) + '"></audio>' : '<a class="underline" download="' + escapeHtml(m.fn) + '" href="' + escapeHtml(m.file) + '">📄 ' + escapeHtml(m.fn) + '</a>') : '';
    return '<div data-i="' + i + '" class="max-w-[80%] px-3.5 py-2 shadow-sm cursor-pointer ' + (m.me === 0 ? 'self-start msg-bubble-in' : 'self-end msg-bubble-out') + '">' + (m.replyTo ? '<div class="text-[11px] px-2 py-1 mb-1 rounded bg-black/20 truncate">' + escapeHtml(m.replyTo) + '</div>' : '') + f + '<div class="text-sm leading-relaxed break-words">' + escapeHtml(m.text) + '</div><div class="text-[10px] opacity-75 text-left">' + m.time + '</div></div>';
  }).join('');
  [].forEach.call(box.children, function (el) { el.onclick = function (e) { if (!/AUDIO|A|IMG/.test(e.target.tagName)) setReplyTo(c.messages[el.dataset.i].text); }; });
  box.scrollTop = box.scrollHeight;
};
function lookup(v) { v = String(v || '').trim().replace('@', ''); if (v.length < 4) return Promise.resolve(); return api('find?u=' + encodeURIComponent(v)).then(function (u) { if (!state.kokoServerAccounts.some(function (a) { return a.username === '@' + u.username; })) state.kokoServerAccounts.push({ username: '@' + u.username, phone: '', email: '', name: u.username }); }).catch(function () { }); }
var timer;
window.handleSearchInput = function () { var a = arguments, el = document.getElementById('global-search-input'); O.search.apply(null, a); clearTimeout(timer); timer = setTimeout(function () { lookup(el.value).then(function () { O.search.apply(null, a); }); }, 500); };
window.submitNewContact = function () { var a = arguments; lookup(document.getElementById('contact-username-input').value).then(function () { O.add.apply(null, a); }); };
window.saveUserProfile = function () {
  var u = document.getElementById('input-username').value.trim().replace('@', '').toLowerCase(), a = arguments;
  if (!u || u === me.username) return O.save.apply(null, a);
  api('username', { u: u }).then(function () { me.username = u; O.save.apply(null, a); }).catch(function (e) { alert(e.message); });
};
window.navigateTo = function (p) { O.nav(p); if (p === 'page-active-call' && !call) start(); };
window.addEventListener('click', function (e) {
  var b = e.target.closest('button'), pg = e.target.closest('#page-active-call');
  if (call && pg && b && b.id !== 'tg-ok') hang(true);
}, true);
function show() { parent.postMessage('coco-show', location.origin); }
function rtc() {
  return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (st) {
    if (!call) { st.getTracks().forEach(function (t) { t.stop(); }); throw new Error('تماس قطع شد'); }
    var pc = call.pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    call.st = st; st.getTracks().forEach(function (t) { pc.addTrack(t, st); });
    pc.ontrack = function (e) { var a = new Audio(); a.srcObject = e.streams[0]; a.play(); call.audio = a; };
    return pc;
  });
}
function answerWith(kind, make) {
  var c = call, pc = c.pc;
  return make.call(pc).then(function (d) { return pc.setLocalDescription(d); }).then(function () { return new Promise(function (ok) { if (pc.iceGatheringState === 'complete') return ok(); pc.onicegatheringstatechange = function () { if (pc.iceGatheringState === 'complete') ok(); }; setTimeout(ok, 3000); }); }).then(function () { return api('send', { to: c.peer, body: { kind: kind, cid: c.id, sdp: pc.localDescription.sdp } }); });
}
function bad(e) { alert(e.message || 'اجازه میکروفن داده نشد'); hang(true); }
function start() {
  var c = active(); if (!c) return;
  peerOf(c).then(function (p) { call = { id: me.id + '-' + Date.now(), peer: p }; return rtc().then(function (pc) { return answerWith('call', pc.createOffer); }); }).catch(bad);
}
function hang(tell) {
  var c = call; if (!c) return; call = null;
  if (tell) api('send', { to: c.peer, body: { kind: 'end', cid: c.id } }).catch(fail);
  if (c.st) c.st.getTracks().forEach(function (t) { t.stop(); }); if (c.pc) c.pc.close();
  var b = document.getElementById('tg-ok'); if (b) b.remove();
  if (document.querySelector('#page-active-call.active')) goBack();
}
function ring(x, b) {
  call = { id: b.cid, peer: x.src }; state.activeChatId = chatFor(x.src, x.username).id;
  document.getElementById('call-name').textContent = x.username; show(); O.nav('page-active-call');
  var y = document.createElement('button'); y.id = 'tg-ok'; y.textContent = 'پاسخ'; y.style.cssText = 'position:absolute;bottom:130px;left:50%;transform:translateX(-50%);background:#22c55e;color:#fff;padding:12px 32px;border-radius:30px;z-index:60';
  y.onclick = function () { y.remove(); rtc().then(function (pc) { return pc.setRemoteDescription({ type: 'offer', sdp: b.sdp }).then(function () { return answerWith('answer', pc.createAnswer); }); }).catch(bad); };
  document.getElementById('page-active-call').appendChild(y);
}
function receive(x) {
  var b = x.body || {};
  if (b.kind === 'call') { if (!call && Date.now() - new Date(x.created_at) < 60000) ring(x, b); return; }
  if (b.kind === 'end') { if (call && call.id === b.cid) hang(false); return; }
  if (b.kind === 'answer') { if (call && call.id === b.cid && call.pc) call.pc.setRemoteDescription({ type: 'answer', sdp: b.sdp }).catch(bad); return; }
  if (b.kind || b.g) return;
  var c = chatFor(x.dev && b.sup && !me.admin ? 0 : x.src, x.username);
  if (me.admin) c.sup = !!b.support;
  if (c.messages.some(function (m) { return m.id === b.cid; })) return;
  c.messages.push({ id: b.cid, me: 0, text: b.text || '', time: now(), replyTo: b.replyTo, img: b.img, file: b.file, fn: b.fn });
}
function poll() {
  if (busy || !me) return; busy = true;
  api('inbox?device_id=tg-' + me.id + '-device').then(function (j) {
    status('متصل');
    var items = j.items || []; if (!items.length) return;
    items.forEach(receive); renderChatList(); if (active()) renderChatMessages();
    return save().then(function () { return api('ack', { ids: items.map(function (x) { return x.id; }), device_id: 'tg-' + me.id + '-device' }); });
  }).catch(fail).then(function () { busy = false; });
}
// دکمه پیوست کنار ایموجی
var input = document.getElementById('chat-message-input'), file = document.createElement('input'), clip = document.createElement('label');
file.type = 'file'; file.hidden = true; clip.className = 'p-2.5 text-gray-400 cursor-pointer'; clip.textContent = '📎'; clip.appendChild(file);
input.parentNode.parentNode.insertBefore(clip, input.parentNode);
file.onchange = function () {
  var f = file.files[0]; file.value = ''; if (!f) return;
  var r = new FileReader();
  r.onload = function () {
    if (/^image\//.test(f.type)) { var im = new Image(); im.onload = function () { var k = Math.min(1, 900 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = im.width * k; cv.height = im.height * k; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); send({ img: cv.toDataURL('image/jpeg', .7) }); }; im.src = r.result; }
    else if (f.size > 500000) alert('حداکثر ۵۰۰ کیلوبایت'); else send({ file: r.result, fn: f.name });
  };
  r.readAsDataURL(f);
};
var home = document.createElement('button'); home.textContent = '✦ هوش مصنوعی'; home.style.cssText = 'position:fixed;bottom:calc(170px + env(safe-area-inset-bottom,0px));right:16px;padding:8px 14px;border-radius:20px;background:rgba(51,144,236,.85);color:#fff;font-size:12px;z-index:30';
home.onclick = function () { parent.postMessage('coco-home', location.origin); }; document.getElementById('page-home').appendChild(home);
var fab = document.querySelector('#page-home button.fixed'); if (fab) fab.style.bottom = 'calc(164px + env(safe-area-inset-bottom,0px))';
window.cocoSupport = function () { state.activeChatId = chatFor(0).id; openChatRoom(state.activeChatId); };
api('me').then(function (j) {
  me = j;
  return db().then(function (v) {
    if (v) state.chats = v;
    state.chats.forEach(function (c) { if (c.peer === 0 && c.username !== '@koko_support') delete c.peer; });
    if (me.username) state.profile.username = '@' + me.username;
    if (!state.profile.firstName) state.profile.firstName = me.name || '';
    renderChatList(); poll(); setInterval(poll, 3000);
    if (!me.username) navigateTo('page-edit-profile');
  });
}).catch(fail);
})();
