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
    var f = m.img ? '<img class="rounded-lg max-w-full" src="' + escapeHtml(m.img) + '">' : m.file ? (/^data:audio/.test(m.file) ? '<div class="tg-au"><b>▶</b><span>' + new Array(17).join('<i></i>') + '</span><audio src="' + escapeHtml(m.file) + '"></audio></div>' : /^data:video/.test(m.file) ? '<video controls playsinline class="rounded-lg max-w-full" src="' + escapeHtml(m.file) + '"></video><u class="tg-big">⛶ بزرگ‌نمایی</u>' : '<a class="underline" download="' + escapeHtml(m.fn) + '" href="' + escapeHtml(m.file) + '">📄 ' + escapeHtml(m.fn) + '</a>') : '';
    return '<div data-i="' + i + '" class="max-w-[80%] px-3.5 py-2 shadow-sm cursor-pointer ' + (m.me === 0 ? 'self-start msg-bubble-in' : 'self-end msg-bubble-out') + '">' + (m.replyTo ? '<div class="text-[11px] px-2 py-1 mb-1 rounded bg-black/20 truncate">' + escapeHtml(m.replyTo) + '</div>' : '') + f + '<div class="text-sm leading-relaxed break-words">' + escapeHtml(m.text) + '</div><div class="text-[10px] opacity-75 text-left">' + m.time + '</div></div>';
  }).join('');
  [].forEach.call(box.children, function (el) { el.onclick = function (e) { if (media(e.target)) return; if (!/^(VIDEO|A)$/.test(e.target.tagName)) setReplyTo(c.messages[el.dataset.i].text); }; });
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
  if (call && pg && b && /goBack/.test(b.getAttribute('onclick') || '')) hang(true);
}, true);
function show() { parent.postMessage('coco-show', location.origin); }
function rtc() {
  return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: call.video ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' } : false }).then(function (st) {
    if (!call) { st.getTracks().forEach(function (t) { t.stop(); }); throw new Error('تماس قطع شد'); }
    var pc = call.pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    call.st = st; st.getTracks().forEach(function (t) { pc.addTrack(t, st); });
    controls(); $v('tg-me').srcObject = st;
    pc.ontrack = function (e) { var v = $v('tg-peer'); v.srcObject = e.streams[0]; v.play(); };
    return pc;
  });
}
function answerWith(kind, make) {
  var c = call, pc = c.pc;
  return make.call(pc).then(function (d) { return pc.setLocalDescription(d); }).then(function () { return new Promise(function (ok) { if (pc.iceGatheringState === 'complete') return ok(); pc.onicegatheringstatechange = function () { if (pc.iceGatheringState === 'complete') ok(); }; setTimeout(ok, 3000); }); }).then(function () { return api('send', { to: c.peer, body: { kind: kind, cid: c.id, video: c.video, sdp: pc.localDescription.sdp } }); });
}
function bad(e) { alert(e.message || 'اجازه میکروفن داده نشد'); hang(true); }
function start(video) {
  var c = active(); if (!c) return;
  peerOf(c).then(function (p) { call = { id: me.id + '-' + Date.now(), peer: p, video: !!video }; return rtc().then(function (pc) { return answerWith('call', pc.createOffer); }); }).catch(bad);
}
function hang(tell) {
  var c = call; if (!c) return; call = null;
  if (tell) api('send', { to: c.peer, body: { kind: 'end', cid: c.id } }).catch(fail);
  if (c.st) c.st.getTracks().forEach(function (t) { t.stop(); }); if (c.pc) c.pc.close();
  ['tg-ok', 'tg-ctl', 'tg-peer', 'tg-me'].forEach(function (i) { var b = $v(i); if (b) b.remove(); });
  if (document.querySelector('#page-active-call.active')) goBack();
}
function ring(x, b) {
  call = { id: b.cid, peer: x.src, video: !!b.video }; state.activeChatId = chatFor(x.src, x.username).id;
  document.getElementById('call-name').textContent = x.username; show(); O.nav('page-active-call');
  var y = document.createElement('button'); y.id = 'tg-ok'; y.textContent = 'پاسخ'; y.style.cssText = 'position:absolute;bottom:130px;left:50%;transform:translateX(-50%);background:#22c55e;color:#fff;padding:12px 32px;border-radius:30px;z-index:60';
  y.onclick = function () { y.remove(); rtc().then(function (pc) { return pc.setRemoteDescription({ type: 'offer', sdp: b.sdp }).then(function () { return answerWith('answer', pc.createAnswer); }); }).catch(bad); };
  document.getElementById('page-active-call').appendChild(y);
}
function receive(x) {
  var b = x.body || {};
  if (b.kind === 'call') { if (!call && Date.now() - new Date(x.created_at) < 60000) { ring(x, b); if (window.CocoCall) CocoCall.notify('تماس ورودی', x.username); } return; }
  if (b.kind === 'end') { if (call && call.id === b.cid) hang(false); return; }
  if (b.kind === 'answer') { if (call && call.id === b.cid && call.pc) call.pc.setRemoteDescription({ type: 'answer', sdp: b.sdp }).catch(bad); return; }
  if (b.kind || b.g) return;
  var c = chatFor(x.dev && b.sup && !me.admin ? 0 : x.src, x.username);
  if (me.admin) c.sup = !!b.support;
  if (c.messages.some(function (m) { return m.id === b.cid; })) return;
  if (c.id !== state.activeChatId || !document.querySelector('#page-chat-room.active')) c.unread = (c.unread || 0) + 1;
  state.chats.splice(state.chats.indexOf(c), 1); state.chats.unshift(c);
  c.messages.push({ id: b.cid, me: 0, text: b.text || '', time: now(), replyTo: b.replyTo, img: b.img, file: b.file, fn: b.fn });
}
function poll() {
  if (busy || !me) return; busy = true;
  api('inbox?device_id=tg-' + me.id + '-device').then(function (j) {
    status('متصل');
    var items = j.items || []; if (!items.length) return;
    var before = state.chats.reduce(function (n, c) { return n + (c.unread || 0); }, 0); items.forEach(receive); if (state.chats.reduce(function (n, c) { return n + (c.unread || 0); }, 0) > before && window.CocoCall && document.hidden) CocoCall.notify('کوکو', 'پیام جدید دارید'); renderChatList(); if (active()) renderChatMessages();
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
    else if (f.size > 8e6) alert('حداکثر حجم ۸ مگابایت است'); else send({ file: r.result, fn: f.name });
  };
  r.readAsDataURL(f);
};
var home = document.createElement('button'); home.textContent = '✦ هوش مصنوعی'; home.style.cssText = 'position:fixed;bottom:calc(170px + env(safe-area-inset-bottom,0px));right:16px;padding:8px 14px;border-radius:20px;background:rgba(51,144,236,.85);color:#fff;font-size:12px;z-index:30';
home.onclick = function () { parent.postMessage('coco-home', location.origin); }; document.getElementById('page-home').appendChild(home);
var fab = document.querySelector('#page-home button.fixed'); if (fab) fab.style.bottom = 'calc(164px + env(safe-area-inset-bottom,0px))';
function $v(i) { return document.getElementById(i); }
function controls() {
  if ($v('tg-ctl')) return;
  var pg = $v('page-active-call');
  pg.insertAdjacentHTML('beforeend', '<video id="tg-peer" autoplay playsinline></video><video id="tg-me" autoplay playsinline muted></video><div id="tg-ctl"><button data-c="mic">🎤 میکروفن</button><button data-c="spk">🔊 بلندگو</button></div>');
  if (!call.video) $v('tg-me').style.display = 'none';
  var on = false;
  $v('tg-ctl').onclick = function (e) {
    var b = e.target.closest('button'); if (!b || !call) return;
    if (b.dataset.c === 'mic') call.st.getAudioTracks().forEach(function (t) { t.enabled = !t.enabled; b.textContent = t.enabled ? '🎤 میکروفن' : '🔇 بی‌صدا'; });
    else if (window.CocoCall) { on = !on; CocoCall.speaker(on); b.textContent = on ? '🔊 بلندگو روشن' : '🔈 بلندگو'; }
    else alert('تغییر بلندگو فقط در برنامه اندروید ممکن است');
  };
}
function media(t) {
  var au = t.closest('.tg-au');
  if (au) { var a = au.querySelector('audio'); [].forEach.call(document.querySelectorAll('audio'), function (o) { if (o !== a) o.pause(); }); a.onplay = a.onpause = a.onended = function () { au.classList.toggle('on', !a.paused && !a.ended); au.firstChild.textContent = a.paused || a.ended ? '▶' : '❚❚'; }; if (a.paused) a.play(); else a.pause(); return true; }
  var src = t.tagName === 'IMG' ? t : t.classList.contains('tg-big') ? t.previousSibling : null;
  if (!src) return false;
  if (src.pause) src.pause();
  var v = document.createElement('div'); v.id = 'tg-view';
  v.innerHTML = '<b>✕</b><' + (src.tagName === 'IMG' ? 'img' : 'video controls autoplay playsinline') + ' src="' + escapeHtml(src.src) + '">';
  v.onclick = function (e) { if (e.target === v || e.target.tagName === 'B') v.remove(); };
  document.body.appendChild(v); return true;
}
var css = document.createElement('style');
css.textContent = '.tg-au{display:flex;align-items:center;gap:10px;min-width:190px;padding:4px 0}.tg-au b{width:36px;height:36px;border-radius:50%;background:#ffffff33;display:flex;align-items:center;justify-content:center}.tg-au span{display:flex;align-items:center;gap:3px;height:28px}.tg-au i{width:3px;height:8px;border-radius:2px;background:#fff9}.tg-au.on i{animation:eq .7s ease-in-out infinite alternate}.tg-au i:nth-child(3n){animation-delay:-.3s!important}.tg-au i:nth-child(4n+1){animation-delay:-.55s!important;height:14px}@keyframes eq{to{height:28px;background:#7fe0ff}}#tg-view{position:fixed;inset:0;z-index:200;background:#000;display:flex;align-items:center;justify-content:center}#tg-view img,#tg-view video{max-width:100%;max-height:100%}#tg-view b{position:absolute;top:16px;right:16px;color:#fff;font-size:28px;z-index:1}.tg-new{display:inline-block;min-width:22px;border-radius:11px;background:#3390ec;color:#fff;font-size:12px;text-align:center;padding:0 6px;margin:0 8px;flex:none;align-self:center}#tg-peer{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0;opacity:1}#tg-me{position:absolute;top:16px;left:16px;width:96px;height:130px;object-fit:cover;border-radius:14px;z-index:2}#tg-ctl{position:absolute;bottom:130px;left:0;right:0;display:flex;justify-content:center;gap:12px;z-index:3}#tg-ctl button{padding:12px 18px;border-radius:30px;background:#0008;color:#fff}#page-active-call>button,#page-active-call>div:not(#tg-ctl){position:relative;z-index:1}';
document.head.appendChild(css);
var list = renderChatList, open = openChatRoom;
window.renderChatList = function () {
  list();
  state.chats.forEach(function (c) { var el = c.unread && document.querySelector('#chat-list-container [onclick*="\'' + c.id + '\'"]'); if (el) el.insertAdjacentHTML('beforeend', '<span class="tg-new">' + c.unread + '</span>'); });
};
window.openChatRoom = function (id) { open(id); var c = active(); if (c && c.unread) { c.unread = 0; renderChatList(); save(); } };
// تماس تصویری و ضبط صدا
var vb = document.createElement('button'); vb.className = 'p-2 rounded-full'; vb.textContent = '📹';
var cb = document.querySelector('#page-chat-room button[onclick*="page-active-call"]'); cb.parentNode.insertBefore(vb, cb);
vb.onclick = function () { if (call) return; O.nav('page-active-call'); document.getElementById('call-name').textContent = active().name; start(true); };
var rec = null, mb = document.createElement('button'); mb.className = 'p-2.5'; mb.textContent = '🎙';
clip.parentNode.insertBefore(mb, clip);
mb.onclick = function () {
  if (rec) return rec.stop();
  if (!navigator.mediaDevices || !window.MediaRecorder) return alert('ضبط صدا در این دستگاه پشتیبانی نمی‌شود');
  navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (st) {
    var parts = []; rec = new MediaRecorder(st); mb.textContent = '⏹';
    rec.ondataavailable = function (e) { parts.push(e.data); };
    rec.onstop = function () { st.getTracks().forEach(function (t) { t.stop(); }); rec = null; mb.textContent = '🎙'; var r = new FileReader(); r.onload = function () { send({ file: r.result, fn: 'voice.webm' }); }; r.readAsDataURL(new Blob(parts, { type: 'audio/webm' })); };
    rec.start();
  }).catch(function () { alert('اجازه میکروفن داده نشد'); });
};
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
