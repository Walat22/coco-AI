// فقط اتصال رابط کاربری به سرور؛ ظاهر دست‌نخورده است
(function () {
var me, busy, call = null, O = { render: renderChatMessages, nav: navigateTo, save: saveUserProfile, search: handleSearchInput, add: submitNewContact };
function api(u, b) { return fetch('/api/msgr/' + u, { method: b ? 'POST' : 'GET', credentials: 'same-origin', headers: b ? { 'Content-Type': 'application/json' } : {}, body: b && JSON.stringify(b) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'خطا ' + r.status); return j; }); }); }
function status(t) { var e = document.getElementById('connection-badge'); if (e) e.textContent = t; }
function fail(e) { status('⚠ ' + e.message); }
function db(v, key) { key = key || 1; return new Promise(function (ok, no) { var o = indexedDB.open('cocotg' + me.id, 1); o.onupgradeneeded = function () { o.result.createObjectStore('s'); }; o.onerror = no; o.onsuccess = function () { var t = o.result.transaction('s', 'readwrite'), q = v ? t.objectStore('s').put(v, key) : t.objectStore('s').get(key); t.oncomplete = function () { o.result.close(); ok(q.result); }; t.onerror = no; }; }); }
function save() { return db(JSON.parse(JSON.stringify(state.chats, function (k, v) { if (v && v.key) { v = Object.assign({}, v); delete v.file; delete v.img; } return v; }))).catch(fail); }
function now() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function chatFor(peer, name) {
  var c = state.chats.filter(function (x) { return x.peer === peer || (peer && x.type === 'private' && x.username === '@' + name); })[0];
  if (!c) { c = { id: 'u' + peer, type: 'private', name: peer ? name : 'پشتیبانی رسمی کوکو', username: '@' + (peer ? name : 'koko_support'), avatarColor: '#3390ec', messages: [] }; state.chats.unshift(c); }
  if (peer && c.peer !== peer) api('contacts', { peer: peer }).catch(function () { });
  c.peer = peer; return c;
}
function active() { return state.chats.filter(function (c) { return c.id === state.activeChatId; })[0]; }
function peerOf(c) {
  if (c.peer !== undefined) return Promise.resolve(c.peer);
  var u = String(c.username || '').replace('@', '');
  if (u === 'koko_support') return Promise.resolve(c.peer = 0);
  if (c.type !== 'private' || !u) return Promise.reject(new Error('این گفتگو هنوز به سرور وصل نیست'));
  return api('lookup?u=' + encodeURIComponent(u)).then(function (j) { return c.peer = j.id; });
}
function send(extra) {
  var c = active(); if (!c) return;
  if (isBot(c)) return extra.text ? ticket(c, extra.text) : alert('برای پشتیبانی فقط متن بنویسید');
  var m = { id: me.id + '-' + Date.now(), me: 1, text: extra.text || '', time: now(), replyTo: state.replyingToText };
  for (var k in extra) m[k] = extra[k];
  post(c, { sup: me.admin && c.sup, cid: m.id, text: m.text, replyTo: m.replyTo, img: m.img })
    .then(function () { c.messages.push(m); cancelReply(); renderChatMessages(); renderChatList(); save(); var i = document.getElementById('chat-message-input'); if (!extra.img && !extra.file) i.value = ''; }).catch(function (e) { alert(e.message); });
}
window.sendChatMessage = function () { var t = document.getElementById('chat-message-input').value.trim(); if (t) send({ text: t }); };
window.renderChatMessages = function () {
  var c = active(); if (!c || !c.messages.length) return O.render();
  var box = document.getElementById('chat-messages-list');
  box.innerHTML = c.messages.map(function (m, i) {
    var f = m.img ? '<img class="rounded-lg max-w-full" src="' + escapeHtml(m.img) + '">' : m.file ? (/^audio/.test(m.mime) ? '<div class="tg-au"><b>▶</b><span>' + new Array(17).join('<i></i>') + '</span><audio src="' + escapeHtml(m.file) + '"></audio></div>' : /^video/.test(m.mime) ? '<video controls playsinline class="rounded-lg max-w-full" src="' + escapeHtml(m.file) + '"></video><u class="tg-big">⛶ بزرگ‌نمایی</u>' : '<a class="underline" download="' + escapeHtml(m.fn) + '" href="' + escapeHtml(m.file) + '">📄 ' + escapeHtml(m.fn) + '</a>') : '';
    return '<div data-i="' + i + '" class="max-w-[80%] px-3.5 py-2 shadow-sm cursor-pointer ' + (m.me === 0 ? 'self-start msg-bubble-in' : 'self-end msg-bubble-out') + '">' + (m.replyTo ? '<div class="text-[11px] px-2 py-1 mb-1 rounded bg-black/20 truncate">' + escapeHtml(m.replyTo) + '</div>' : '') + f + '<div class="text-sm leading-relaxed break-words">' + linkify(m.text) + '</div><div class="text-[10px] opacity-75 text-left">' + m.time + '</div></div>';
  }).join('');
  [].forEach.call(box.children, function (el) { el.onclick = function (e) { if (media(e.target)) return; if (!/^(VIDEO|A)$/.test(e.target.tagName)) menu(c, el.dataset.i); }; });
  box.scrollTop = box.scrollHeight;
};
function lookup(v) { v = String(v || '').trim().replace('@', ''); if (v.length < 4) return Promise.resolve(); return api('lookup?u=' + encodeURIComponent(v)).then(function (u) { if (!state.kokoServerAccounts.some(function (a) { return a.username === '@' + u.username; })) state.kokoServerAccounts.push({ username: '@' + u.username, phone: '', email: '', name: u.username }); }).catch(function () { }); }
var timer;
window.handleSearchInput = function () { var a = arguments, el = document.getElementById('global-search-input'); O.search.apply(null, a); clearTimeout(timer); timer = setTimeout(function () { lookup(el.value).then(function () { O.search.apply(null, a); }); }, 500); };
window.submitNewContact = function () { var a = arguments; lookup(document.getElementById('contact-username-input').value).then(function () { O.add.apply(null, a); }); };
window.saveUserProfile = function () {
  var u = document.getElementById('input-username').value.trim().replace('@', '').toLowerCase(), a = arguments;
  if (!u || u === me.username) { O.save.apply(null, a); return keep(); }
  api('username', { u: u }).then(function () { me.username = u; O.save.apply(null, a); keep(); }).catch(function (e) { alert(e.message); });
};
window.navigateTo = function (p) { if (p === 'page-active-call') return start(); O.nav(p); };
window.addEventListener('click', function (e) {
  var b = e.target.closest('button'), pg = e.target.closest('#page-active-call');
  if (call && pg && b && /goBack/.test(b.getAttribute('onclick') || '')) hang(true);
}, true);
function show() { parent.postMessage('coco-show', location.origin); }
// تماس خصوصی و گروهی (اتصال مستقیم بین اعضا)
var tone, AC = window.AudioContext || window.webkitAudioContext;
function beep(on) {
  if (tone) { clearInterval(tone.t); tone.a.close(); tone = null; }
  if (!on || !AC) return;
  var a = new AC(), one = function () { var o = a.createOscillator(), g = a.createGain(); o.frequency.value = 425; g.gain.value = .12; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + 1); };
  one(); tone = { a: a, t: setInterval(one, 3000) };
}
function el(i) { return document.getElementById(i); }
function sig(to, body) { body.cid = call.id; return api('send', { to: to, body: body }).catch(fail); }
function all(body) { Object.keys(call.pcs).forEach(function (p) { sig(+p, Object.assign({}, body)); }); }
function screen(text, ringing) {
  var u = el('tg-call');
  if (!u) {
    u = document.createElement('div'); u.id = 'tg-call'; u.innerHTML = '<div id="tg-vids"></div><video id="tg-me" autoplay playsinline muted></video><b></b><small></small><div id="tg-btns"></div>';
    document.body.appendChild(u); u.onclick = press; drag(el('tg-me'));
  }
  u.querySelector('b').textContent = call.name; u.querySelector('small').textContent = text;
  var b = function (a, t, c) { return '<button data-a="' + a + '" class="' + (c || '') + '">' + t + '</button>'; };
  el('tg-btns').innerHTML = (ringing ? b('yes', '📞 پاسخ', 'yes') : b('mic', '🎤 میکروفن') + b('cam', '📹 تصویر') + b('ear', '📱 گوشی') + b('spk', '🔊 اسپیکر') + b('bt', '🎧 بلوتوث') + (call.own ? b('noa', '🔇 بستن صدای اعضا') + b('nov', '🚫 بستن تصویر اعضا') : '')) + b('end', 'قطع', 'no');
}
function drag(v) {
  v.ontouchmove = function (e) { if (!v.classList.contains('mini')) return; e.preventDefault(); var t = e.touches[0]; v.style.left = t.clientX - 50 + 'px'; v.style.top = t.clientY - 70 + 'px'; };
}
function camera(on) {
  var c = call;
  var set = function (t) { Object.keys(c.pcs).forEach(function (p) { c.pcs[p].getTransceivers().forEach(function (x) { if (x.receiver.track.kind === 'video') x.sender.replaceTrack(t); }); }); var v = el('tg-me'); v.srcObject = t ? c.st : null; v.style.display = t ? 'block' : 'none'; all({ kind: 'ctl', cam: t ? 1 : 0 }); };
  if (!on) { c.st.getVideoTracks().forEach(function (t) { t.stop(); c.st.removeTrack(t); }); c.video = false; return set(null); }
  if (c.noVideo) return alert('مالک تصویر را بسته است');
  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } } }).then(function (s) { if (call !== c) return s.getTracks()[0].stop(); var t = s.getVideoTracks()[0]; c.st.addTrack(t); c.video = true; set(t); }).catch(function () { alert('دوربین در دسترس نیست'); });
}
function press(e) {
  var t = e.target.closest('button'); if (!t || !call) return; var a = t.dataset.a;
  if (a === 'end') hang(true);
  else if (a === 'yes') accept();
  else if (a === 'mic') { if (call.noAudio) return alert('مالک صدا را بسته است'); call.st.getAudioTracks().forEach(function (x) { x.enabled = !x.enabled; t.textContent = x.enabled ? '🎤 میکروفن' : '🔇 بی‌صدا'; }); }
  else if (a === 'cam') camera(!call.video);
  else if (a === 'ear' || a === 'spk' || a === 'bt') { if (window.CocoCall) { a === 'bt' ? CocoCall.bluetooth() : CocoCall.speaker(a === 'spk'); [].forEach.call(el('tg-btns').querySelectorAll('[data-a=ear],[data-a=spk],[data-a=bt]'), function (x) { x.classList.toggle('sel', x === t); }); } else alert('انتخاب خروجی صدا فقط در برنامه اندروید ممکن است'); }
  else if (a === 'noa' || a === 'nov') { all({ kind: 'ctl', ban: a === 'noa' ? 'audio' : 'video' }); t.textContent = 'انجام شد ✓'; }
}
function media0() {
  var c = call;
  return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: c.video ? { facingMode: 'user', width: { ideal: 640 } } : false }).then(function (s) {
    if (call !== c) { s.getTracks().forEach(function (t) { t.stop(); }); throw new Error('تماس قطع شد'); }
    c.st = s; var v = el('tg-me'); v.srcObject = s; v.style.display = c.video ? 'block' : 'none';
    if (window.CocoCall) { CocoCall.auto ? CocoCall.auto() : CocoCall.speaker(false); }
  });
}
function peer(id) {
  var c = call, pc = c.pcs[id] = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
  pc.ontrack = function (e) {
    var v = el('tg-v' + id); if (!v) { v = document.createElement('video'); v.id = 'tg-v' + id; v.autoplay = true; v.setAttribute('playsinline', ''); el('tg-vids').appendChild(v); v.srcObject = new MediaStream(); v.style.opacity = c.video ? 1 : 0; }
    v.srcObject.addTrack(e.track); v.play().catch(function () { });
  };
  pc.onconnectionstatechange = function () { if (call === c && pc.connectionState === 'connected') { beep(); el('tg-me').classList.add('mini'); el('tg-call').querySelector('small').textContent = 'متصل'; } };
  return pc;
}
function finish(pc, to, kind, make) {
  var c = call;
  return make.call(pc).then(function (d) { return pc.setLocalDescription(d); }).then(function () { return new Promise(function (ok) { if (pc.iceGatheringState === 'complete') return ok(); pc.onicegatheringstatechange = function () { if (pc.iceGatheringState === 'complete') ok(); }; setTimeout(ok, 2500); }); }).then(function () { if (call === c) return sig(to, { kind: kind, video: c.video, g: c.g, sdp: pc.localDescription.sdp }); });
}
function offer(to) {
  var pc = peer(to), s = call.st;
  pc.addTrack(s.getAudioTracks()[0], s);
  pc.addTransceiver(s.getVideoTracks()[0] || 'video', { direction: 'sendrecv', streams: [s] });
  return finish(pc, to, 'call', pc.createOffer);
}
function answer(from, sdp) {
  var pc = peer(from), c = call;
  return pc.setRemoteDescription({ type: 'offer', sdp: sdp }).then(function () {
    return Promise.all(pc.getTransceivers().map(function (x) { x.direction = 'sendrecv'; var k = x.receiver.track.kind; return x.sender.replaceTrack((k === 'audio' ? c.st.getAudioTracks() : c.st.getVideoTracks())[0] || null); }));
  }).then(function () { return finish(pc, from, 'answer', pc.createAnswer); });
}
function bad(e) { alert(e.message || 'اجازه میکروفن داده نشد'); hang(true); }
function start(video) {
  var c = active(); if (!c || call || isBot(c)) return;
  call = { id: me.id + '-' + Date.now(), video: !!video, pcs: {}, name: c.name }; screen('در حال زنگ زدن…'); beep(true);
  var who = c.gid ? api('group/' + c.gid).then(function (g) { if (g.ch && !g.own) throw new Error('فقط مالک کانال می‌تواند تماس بگیرد'); call.own = g.own; call.g = { id: c.gid, name: g.name, owner: g.owner }; screen('در حال زنگ زدن…'); return g.members.map(function (m) { return m.id; }).filter(function (i) { return i !== me.id; }).slice(0, 5); }) : peerOf(c).then(function (p) { return [p]; });
  who.then(function (ids) { return media0().then(function () { return Promise.all(ids.map(offer)); }); }).catch(bad);
}
function accept() {
  var c = call; ring(false); beep(); screen('در حال اتصال…');
  media0().then(function () {
    return answer(c.from, c.sdp).then(function () {
      if (c.g) return api('group/' + c.g.id).then(function (g) { return Promise.all(g.members.filter(function (m) { return m.id !== me.id && m.id !== c.from; }).slice(0, 4).map(function (m) { return offer(m.id); })); });
    });
  }).catch(bad);
}
function drop(id) { if (call.pcs[id]) call.pcs[id].close(); delete call.pcs[id]; var v = el('tg-v' + id); if (v) v.remove(); }
function hang(tell) {
  var c = call; if (!c) return;
  if (tell) { if (!Object.keys(c.pcs).length && c.from) sig(c.from, { kind: 'end' }); else all({ kind: 'end' }); }
  Object.keys(c.pcs).forEach(drop); call = null; beep(); ring(false);
  if (c.st) c.st.getTracks().forEach(function (t) { t.stop(); });
  var u = el('tg-call'); if (u) u.remove(); if (window.CocoCall && CocoCall.end) CocoCall.end();
}
function signal(x, b) {
  var mine = call && call.id === b.cid;
  if (b.kind === 'call') {
    if (mine) { if (call.st && !call.pcs[x.src]) answer(x.src, b.sdp).catch(fail); return; }
    if (Date.now() - new Date(x.created_at) > 60000) return;
    if (call) return api('send', { to: x.src, body: { kind: 'end', cid: b.cid } }).catch(fail);
    call = { id: b.cid, from: x.src, sdp: b.sdp, video: !!b.video, pcs: {}, g: b.g, name: b.g ? b.g.name : x.username };
    show(); screen(b.video ? 'تماس تصویری ورودی' : 'تماس صوتی ورودی', true); ring(true);
    if (window.CocoCall) CocoCall.notify('تماس ورودی', call.name);
    return;
  }
  if (!mine) return;
  var boss = call.g && x.src === call.g.owner;
  if (b.kind === 'answer' && call.pcs[x.src]) call.pcs[x.src].setRemoteDescription({ type: 'answer', sdp: b.sdp }).catch(fail);
  else if (b.kind === 'end') { drop(x.src); if (boss || !call.g || !Object.keys(call.pcs).length) hang(false); }
  else if (b.kind === 'ctl') {
    var v = el('tg-v' + x.src); if (v && b.cam !== undefined) v.style.opacity = b.cam ? 1 : 0;
    if (b.ban && boss && call.st) { if (b.ban === 'audio') { call.noAudio = 1; call.st.getAudioTracks().forEach(function (t) { t.enabled = false; }); } else { call.noVideo = 1; camera(false); } alert('مالک ' + (b.ban === 'audio' ? 'صدای' : 'تصویر') + ' اعضا را بست'); }
  }
}
function receive(x) {
  var b = x.body || {};
  if (/^(call|answer|end|ctl)$/.test(b.kind)) return signal(x, b);
  if (b.kind === 'part') return part(x, b);
  if (b.kind) return;
  var c = b.g ? groupChat(b.g) : chatFor(x.dev && b.sup && !me.admin ? 0 : x.src, x.username);
  if (me.admin) c.sup = !!b.support;
  if (c.blocked || c.messages.some(function (m) { return m.id === b.cid; })) return;
  if (b.g && !b.g.ch && b.text) b.text = x.username + ': ' + b.text;
  if (c.id !== state.activeChatId || !document.querySelector('#page-chat-room.active')) c.unread = (c.unread || 0) + 1;
  state.chats.splice(state.chats.indexOf(c), 1); state.chats.unshift(c);
  c.messages.push({ id: b.cid, me: 0, text: b.text || '', time: now(), replyTo: b.replyTo, img: b.img, file: b.file, fn: b.fn });
}
var ticks = 0;
function poll() {
  if (busy || !me || (!call && !visible() && ++ticks % 4)) return; busy = true;
  api('inbox?device_id=tg-' + me.id + '-device&on=' + (visible() ? 1 : 0)).then(function (j) {
    status('متصل'); banner(j.theme);
    var items = j.items || []; if (!items.length) return;
    var before = state.chats.reduce(function (n, c) { return n + (c.unread || 0); }, 0); var chain = items.reduce(function (p, x) { return p.then(function () { return receive(x); }); }, Promise.resolve()); return chain.then(function () { if (state.chats.reduce(function (n, c) { return n + (c.unread || 0); }, 0) > before && document.hidden) notice('کوکو', 'پیام جدید دارید'); renderChatList(); if (active()) renderChatMessages();
    return save().then(function () { return api('ack', { ids: items.map(function (x) { return x.id; }), device_id: 'tg-' + me.id + '-device' }); }); });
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
    if (!/^image\/(?!gif)/.test(f.type)) return sendBig(f, f.name);
  if (1) { var im = new Image(); im.onload = function () { var k = Math.min(1, 900 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = im.width * k; cv.height = im.height * k; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); preview(cv); }; im.src = r.result; }
    else if (f.size > 8e6) alert('حداکثر حجم ۸ مگابایت است'); else if (f.type === 'image/gif') send({ img: r.result }); else send({ file: r.result, fn: f.name });
  };
  r.readAsDataURL(f);
};
var home = document.createElement('button'); home.textContent = '✦ هوش مصنوعی'; home.style.cssText = 'position:fixed;bottom:calc(170px + env(safe-area-inset-bottom,0px));right:16px;padding:8px 14px;border-radius:20px;background:rgba(51,144,236,.85);color:#fff;font-size:12px;z-index:30';
home.onclick = function () { parent.postMessage('coco-home', location.origin); }; document.getElementById('page-home').appendChild(home);
var fab = document.querySelector('#page-home button.fixed'); if (fab) fab.style.bottom = 'calc(164px + env(safe-area-inset-bottom,0px))';
function $v(i) { return document.getElementById(i); }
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
vb.onclick = function () { start(true); };
var rec = null, mb = document.createElement('button'); mb.className = 'p-2.5'; mb.textContent = '🎙';
clip.parentNode.insertBefore(mb, clip);
mb.onclick = function () {
  if (rec) return rec.stop();
  if (!navigator.mediaDevices || !window.MediaRecorder) return alert('ضبط صدا در این دستگاه پشتیبانی نمی‌شود');
  navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (st) {
    var parts = []; rec = new MediaRecorder(st); mb.textContent = '⏹';
    rec.ondataavailable = function (e) { parts.push(e.data); };
    rec.onstop = function () { st.getTracks().forEach(function (t) { t.stop(); }); rec = null; mb.textContent = '🎙'; sendBig(new Blob(parts, { type: 'audio/webm' }), 'voice.webm'); };
    rec.start();
  }).catch(function () { alert('اجازه میکروفن داده نشد'); });
};
function visible() { return !document.hidden && !(window.frameElement && frameElement.style.display === 'none'); }
function keep() { try { localStorage.setItem('tgp' + me.id, JSON.stringify(state.profile)); } catch (e) { } }
function isBot(c) { return !me.admin && (c.peer === 0 || c.username === '@koko_support'); }
function botSay(c, text, kb) { c.messages.push({ id: 'b' + Date.now() + Math.random(), me: 0, text: text, time: now(), kb: kb }); }
var CATS = ['🛠 گزارش مشکل', '✔️ درخواست تیک آبی', '💡 پیشنهاد', '🚩 گزارش تخلف'];
function ticket(c, text) {
  api('report', { text: (c.topic ? '[' + c.topic + '] ' : '') + text }).then(function () {
    c.messages.push({ id: 't' + Date.now(), me: 1, text: text, time: now() }); c.topic = '';
    botSay(c, 'پیام شما برای پشتیبانی ارسال شد ✅'); document.getElementById('chat-message-input').value = ''; renderChatMessages(); save();
  }).catch(function (e) { alert(e.message); });
}
var seenCount = {}, plain = renderChatMessages;
window.renderChatMessages = function () {
  plain();
  var c = active(), box = document.getElementById('chat-messages-list'); if (!c) return;
  if (c.messages.length > seenCount[c.id] && box.lastElementChild) box.lastElementChild.classList.add('tg-pop');
  seenCount[c.id] = c.messages.length;
  var old = document.getElementById('tg-kb'); if (old) old.remove();
  if (!isBot(c)) return;
  var k = document.createElement('div'); k.id = 'tg-kb';
  (c.started ? CATS : ['شروع']).forEach(function (t) {
    var b = document.createElement('button'); b.textContent = t;
    b.onclick = function () { if (!c.started) { c.started = 1; botSay(c, 'سلام 👋 موضوع را انتخاب کنید، یا اگر در فهرست نیست مستقیم بنویسید.'); } else { c.topic = t; botSay(c, 'توضیح «' + t + '» را بنویسید و ارسال کنید.'); } renderChatMessages(); save(); };
    k.appendChild(b);
  });
  box.appendChild(k); box.scrollTop = box.scrollHeight;
};
var openPlain = openChatRoom;
window.openChatRoom = function (id) {
  openPlain(id); var c = active(); if (!c) return;
  var st = document.getElementById('chat-room-status'); st.textContent = isBot(c) ? 'ربات پشتیبانی' : '';
  renderChatMessages();
  if (isBot(c) || c.type !== 'private') return;
  peerOf(c).then(function (p) { return api('peer/' + p); }).then(function (u) {
    if (state.activeChatId !== id) return;
    var mins = u.seen ? (Date.now() - new Date(u.seen)) / 60000 : null;
    st.textContent = u.online ? 'آنلاین' : mins === null || mins < 60 ? 'آخرین بازدید به‌تازگی' : 'آخرین بازدید ' + new Date(u.seen).toLocaleString('fa-IR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    if (u.photo) picture('chat-room-avatar', u.photo);
  }).catch(fail);
};
function picture(id, src) { var e = document.getElementById(id); if (e) { e.style.backgroundImage = 'url(' + src + ')'; e.style.backgroundSize = 'cover'; e.style.color = 'transparent'; } }
var av = document.getElementById('edit-avatar-preview'), pick = document.createElement('input'); pick.type = 'file'; pick.accept = 'image/*';
av.style.cursor = 'pointer'; av.onclick = function () { pick.click(); };
pick.onchange = function () {
  var f = pick.files[0]; pick.value = ''; if (!f) return; var im = new Image();
  im.onload = function () { var cv = document.createElement('canvas'), n = Math.min(im.width, im.height); cv.width = cv.height = 160; cv.getContext('2d').drawImage(im, (im.width - n) / 2, (im.height - n) / 2, n, n, 0, 0, 160, 160); var d = cv.toDataURL('image/jpeg', .7); api('settings', { photo: d }).then(function () { picture('edit-avatar-preview', d); me.photo = d; }).catch(function (e) { alert(e.message); }); };
  im.src = URL.createObjectURL(f);
};
setTimeout(function () { if (me && me.photo) picture('edit-avatar-preview', me.photo); }, 2000);
var em = document.getElementById('chat-emoji-panel'), grid = document.createElement('div'); grid.id = 'tg-emo';
'😂❤️🤕😁😊😘😒😍😭👇👍💋☺️😔😄😜🥺😳🌹🙈😡😢😉😞😃💔😌😝😏😱😅😚🤣😋😑🤧🙊😀👻✌️🙏🔥🎉😎🥰🤔😴🤗👏💪🎂🍉🌸⭐✨💯'.match(/\p{Extended_Pictographic}\uFE0F?/gu).forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.textContent = x; b.onclick = function () { insertEmoji(x); }; grid.appendChild(b); });
em.innerHTML = ''; em.appendChild(grid);
var THEMES = [['✨', '#3390ec', 'پیش‌فرض'], ['🍉', '#c0143c', 'یلدا'], ['🌸', '#2e9e5b', 'نوروز'], ['❄️', '#3a7bd5', 'زمستان'], ['🍁', '#c2571a', 'پاییز'], ['☀️', '#e0a100', 'تابستان'], ['❤️', '#d6336c', 'عشق'], ['🌙', '#4b3f8f', 'شب'], ['🎉', '#7c3aed', 'جشن'], ['🕌', '#0f766e', 'رمضان']], shown;
function banner(n) {
  if (n === shown) return; shown = n; var t = THEMES[n] || THEMES[0], b = document.getElementById('tg-banner');
  if (b) b.remove();
  b = document.createElement('div'); b.id = 'tg-banner'; b.style.background = 'linear-gradient(90deg,transparent,' + t[1] + ',transparent)';
  b.innerHTML = '<i>' + t[0] + '</i><b>کوکو</b><i>' + t[0] + '</i>';
  document.getElementById('page-home').prepend(b);
}
function adminUi() {
  var b = document.createElement('button'); b.id = 'tg-adm'; b.textContent = '🛡 پنل';
  b.onclick = function () {
    api('reports').then(function (j) {
      var p = document.createElement('div'); p.id = 'tg-panel';
      p.innerHTML = '<button data-x="1">✕ بستن</button><button data-o="1">پنل کامل</button><h3>تم پیام‌رسان</h3><p>' + THEMES.map(function (t, i) { return '<button data-t="' + i + '">' + t[0] + ' ' + t[2] + '</button>'; }).join('') + '</p><h3>پیام‌های پشتیبانی و گزارش‌ها</h3>' + j.items.map(function (r) { return '<div><b>@' + escapeHtml(r.username || String(r.src)) + '</b><br>' + escapeHtml(r.text || '') + '<br><input placeholder="پاسخ"><button data-r="' + r.src + '">ارسال</button><button data-l="' + (r.about || r.src) + '">محدود کردن پیام‌رسان</button><button data-u="' + (r.about || r.src) + '">رفع محدودیت</button></div>'; }).join('');
      p.onclick = function (e) {
        var d = e.target.dataset, ok = function () { e.target.textContent = 'انجام شد ✓'; }, no = function (x) { alert(x.message); };
        if (d.o) parent.location.href = '/developer-panel.html';
        else if (d.x) p.remove();
        else if (d.t) api('theme', { t: +d.t }).then(function () { banner(String(d.t)); ok(); }).catch(no);
        else if (d.r) { var v = e.target.previousElementSibling.value.trim(); if (v) api('send', { to: +d.r, body: { sup: true, cid: 's' + Date.now(), text: v } }).then(ok).catch(no); }
        else if (d.l || d.u) api('restrict', { user: +(d.l || d.u), sections: d.l ? ['msg'] : [] }).then(ok).catch(no);
      };
      document.body.appendChild(p);
    }).catch(fail);
  };
  document.getElementById('page-home').appendChild(b);
}
css.textContent += '#chat-messages-list .text-sm{font-size:16.5px;line-height:1.7}.tg-pop{animation:pop .35s cubic-bezier(.2,1.4,.4,1)}@keyframes pop{from{opacity:0;transform:translateY(16px) scale(.85)}}button{transition:transform .15s,filter .15s}button:active{transform:scale(.9);filter:brightness(1.35)}#tg-kb{display:flex;flex-direction:column;gap:6px}#tg-kb button{padding:12px;border-radius:12px;background:#ffffff1f;border:1px solid #ffffff38;color:#fff;animation:pop .3s}#tg-emo{display:grid;grid-template-columns:repeat(8,1fr);max-height:240px;overflow:auto;width:100%;font-size:26px}#tg-emo button{padding:5px 0}#tg-banner{display:flex;justify-content:center;gap:10px;padding:5px;color:#fff;font-size:19px;flex:none;animation:pop .6s}#tg-banner i{font-style:normal;animation:bob 1.6s ease-in-out infinite alternate}@keyframes bob{to{transform:translateY(-4px) rotate(14deg)}}#tg-adm{position:fixed;right:16px;bottom:calc(220px + env(safe-area-inset-bottom,0px));z-index:30;padding:8px 14px;border-radius:20px;background:#0009;color:#fff;font-size:12px}#tg-panel{position:fixed;inset:0;z-index:300;background:#17212b;color:#fff;overflow:auto;padding:16px;direction:rtl;animation:pop .25s}#tg-panel button{margin:4px;padding:8px 12px;border-radius:12px;background:#ffffff1f}#tg-panel div{border-bottom:1px solid #fff2;padding:10px 0}#tg-panel input{background:#ffffff14;border-radius:10px;padding:8px}';
function post(c, body) { return c.gid ? api('gsend/' + c.gid, { body: body }) : peerOf(c).then(function (p) { return api('send', { to: p, body: body }); }); }
function groupChat(g) {
  var c = state.chats.filter(function (x) { return x.gid === g.id; })[0];
  if (!c) { c = { id: 'g' + g.id, gid: g.id, type: g.ch ? 'channel' : 'group', avatarColor: '#8b5cf6', messages: [] }; state.chats.unshift(c); }
  c.name = g.name; return c;
}
function attach(c, m, blob) {
  m.key = 'f' + m.id; m.mime = blob.type || 'application/octet-stream';
  if (/^image/.test(m.mime)) m.img = URL.createObjectURL(blob); else m.file = URL.createObjectURL(blob);
  c.messages.push(m); return db(blob, m.key);
}
function sendBig(f, name) {
  var c = active(); if (!c) return; if (isBot(c)) return alert('برای پشتیبانی فقط متن بنویسید');
  if (f.size > 50 * 1048576) return alert('حداکثر حجم ۵۰ مگابایت است');
  var id = me.id + '-' + Date.now(), size = 3 * 1048576, n = Math.ceil(f.size / size) || 1, i = 0;
  (function next() {
    if (i === n) return attach(c, { id: id, me: 1, text: '', time: now(), fn: name }, f).then(function () { status('متصل'); renderChatMessages(); renderChatList(); save(); });
    var r = new FileReader();
    r.onload = function () { post(c, { kind: 'part', cid: id, i: i, n: n, fn: name, mime: f.type, d: r.result.split(',')[1] }).then(function () { i++; status('در حال ارسال ' + Math.round(i / n * 100) + '٪'); next(); }).catch(function (e) { alert(e.message); }); };
    r.readAsDataURL(f.slice(i * size, (i + 1) * size));
  })();
}
function part(x, b) {
  var k = 'p' + x.src + b.cid;
  return db(b.d, k + ':' + b.i).then(function () {
    status('در حال دریافت ' + Math.round((b.i + 1) / b.n * 100) + '٪'); if (b.i !== b.n - 1) return;
    var all = []; for (var i = 0; i < b.n; i++) all.push(db(null, k + ':' + i));
    return Promise.all(all).then(function (ds) {
      var blob = new Blob(ds.map(function (d) { var s = atob(d || ''), u = new Uint8Array(s.length); for (var j = 0; j < s.length; j++) u[j] = s.charCodeAt(j); return u; }), { type: b.mime });
      var c = b.g ? groupChat(b.g) : chatFor(x.src, x.username); if (c.blocked) return;
      c.unread = (c.unread || 0) + 1; for (var i = 0; i < b.n; i++) db('', k + ':' + i);
      return attach(c, { id: b.cid, me: 0, text: '', time: now(), fn: b.fn }, blob);
    });
  });
}
function hydrate(c) { c.messages.forEach(function (m) { if (m.key && !m.file && !m.img) db(null, m.key).then(function (bl) { if (!bl) return; m[/^image/.test(m.mime) ? 'img' : 'file'] = URL.createObjectURL(bl); renderChatMessages(); }); }); }
function page(html, on) {
  var p = document.getElementById('tg-page'); if (p) p.remove();
  p = document.createElement('div'); p.id = 'tg-page'; p.innerHTML = '<button data-a="x">→</button>' + html;
  p.onclick = function (e) { var t = e.target.closest('[data-a]'); if (!t) return; if (t.dataset.a === 'x') p.remove(); else on(t.dataset.a, t.dataset.v, p); };
  document.body.appendChild(p);
}
function row(a, v, title, sub) { return '<div class="row" data-a="' + a + '" data-v="' + v + '"><b>' + escapeHtml(title) + '</b><small>' + escapeHtml(sub || '') + '</small></div>'; }
function err(e) { alert(e.message); }
function go2(c) { var p = document.getElementById('tg-page'); if (p) p.remove(); state.activeChatId = c.id; openChatRoom(c.id); save(); renderChatList(); }
function ask(title, done) { page('<h3>' + title + '</h3><input id="tg-in" dir="auto"><button data-a="ok">تأیید</button>', function (a, v, p) { var t = p.querySelector('#tg-in').value.trim(); if (t) { p.remove(); done(t); } }); }
function join(t) { api('join', { code: t.split('join=').pop() }).then(function (g) { go2(groupChat(g)); }).catch(err); }
var kind = 'u';
function copy(t) { var x = document.createElement('textarea'); x.value = t; document.body.appendChild(x); x.select(); document.execCommand('copy'); x.remove(); }
function invite(u) {
  var t = 'سلام! من در کوکو هستم. ثبت‌نام کن و با نام کاربری @' + me.username + ' پیدا کن: ' + location.origin;
  if (navigator.share) navigator.share({ text: t }).catch(function () { }); else { copy(t); alert('کاربر «' + u + '» در کوکو حساب ندارد. متن دعوت کپی شد.'); }
}
function linkify(t) { return escapeHtml(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener" class="underline text-sky-300">$1</a>'); }
function notice(t, b) {
  if (window.CocoCall) return CocoCall.notify(t, b);
  if (window.Notification && Notification.permission === 'granted') new Notification(t, { body: b }); else if (window.Notification && Notification.permission === 'default') Notification.requestPermission();
}
var ringer;
function ring(on) {
  if (ringer) { clearInterval(ringer.t); if (ringer.a) ringer.a.close(); if (ringer.au) ringer.au.pause(); ringer = null; }
  if (on && localStorage.getItem('tgring')) { var au = new Audio(localStorage.getItem('tgring')); au.loop = true; au.play().catch(function () { }); ringer = { t: 0, a: null, au: au }; return; }
  if (window.CocoCall && CocoCall.ring) return CocoCall.ring(on);
  if (!on || !AC) return;
  var a = new AC(), n = 0, notes = [880, 988, 880, 988, 1047, 988];
  var one = function () { var o = a.createOscillator(), g = a.createGain(); o.type = 'square'; o.frequency.value = notes[n++ % notes.length]; g.gain.value = .15; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + .18); };
  ringer = { a: a, t: setInterval(one, 260) };
}
function menu(c, i) {
  var m = c.messages[i];
  page(row('copy', '', 'کپی') + row('reply', '', 'پاسخ') + (m.me ? '' : row('report', '', 'گزارش پیام')), function (a, v, p) {
    p.remove();
    if (a === 'copy') copy(m.text || ''); else if (a === 'reply') setReplyTo(m.text);
    else api('report', { about: c.peer, text: 'گزارش پیام: ' + (m.text || '') }).then(function () { alert('گزارش شد'); }).catch(err);
  });
}
function contacts() {
  page('<h3>پیام جدید</h3>' + row('new', '', '👥 گروه جدید') + row('new', 1, '📢 کانال جدید') + row('join', '', '🔗 پیوستن با لینک') + row('priv', '', '🔒 حریم خصوصی') + '<div id="tg-tabs">' + [['u', 'مخاطب'], ['g', 'گروه'], ['c', 'کانال']].map(function (t) { return '<button data-a="k" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div><input id="tg-q" placeholder="جستجو…"><div id="tg-res"></div>', function (a, v) {
    if (a === 'k') { kind = v; list(); }
    else if (a === 'new') ask(v ? 'نام کانال' : 'نام گروه', function (n) { api('group', { name: n, ch: !!v }).then(function (g) { go2(groupChat(g)); groupPage(active()); }).catch(err); });
    else if (a === 'join') ask('لینک دعوت', join);
    else if (a === 'priv') privacy();
    else if (a === 'inv') invite(v);
    else if (a === 'pub') api('join', { id: +v }).then(function (g) { go2(groupChat(g)); }).catch(err);
    else if (a === 'open') go2(state.chats.filter(function (c) { return c.id === v; })[0]);
    else if (a === 'new1') api('lookup?u=' + v).then(function (j) { go2(chatFor(j.id, j.username)); }).catch(err);
  });
  document.getElementById('tg-q').oninput = list; list();
}
function list() {
  var q = document.getElementById('tg-q').value.trim().toLowerCase(), box = document.getElementById('tg-res'), want = kind === 'u' ? 'private' : kind === 'c' ? 'channel' : 'group';
  var mine = state.chats.filter(function (c) { return c.type === want && c.peer !== 0 && c.name.toLowerCase().indexOf(q) >= 0; }).map(function (c) { return row('open', c.id, c.name, kind === 'u' ? 'آخرین بازدید به‌تازگی' : 'عضو هستید'); }).join('');
  box.innerHTML = mine; if (q.length < 3) return;
  if (kind === 'u') api('lookup?u=' + encodeURIComponent(q)).then(function (j) { box.insertAdjacentHTML('beforeend', row('new1', j.username, '@' + j.username, 'شروع گفتگو')); }).catch(function () { box.insertAdjacentHTML('beforeend', row('inv', q, 'دعوت «' + q + '» به کوکو', 'این کاربر حساب ندارد')); });
  else api('search?k=' + kind + '&q=' + encodeURIComponent(q)).then(function (j) { box.insertAdjacentHTML('beforeend', j.items.map(function (g) { return row('pub', g.id, g.name, g.n.toLocaleString('fa-IR') + ' عضو · عمومی'); }).join('')); }).catch(function () { });
}
function privacy() {
  api('settings', {}).then(function (s) {
    page('<h3>حریم خصوصی</h3>' + row('hide_seen', s.hide_seen ? '' : 1, 'آنلاین و آخرین بازدید', s.hide_seen ? 'هیچ‌کس' : 'همه') + row('hide_photo', s.hide_photo ? '' : 1, 'عکس پروفایل', s.hide_photo ? 'هیچ‌کس' : 'همه') + row('ringtone', '', 'آهنگ زنگ شخصی', localStorage.getItem('tgring') ? 'انتخاب شده · برای تغییر بزنید' : 'پیش‌فرض') + (localStorage.getItem('tgring') ? row('rem', '', 'حذف آهنگ شخصی') : ''), function (a, v) { if (a === 'ringtone') return pickRing(); if (a === 'rem') { localStorage.removeItem('tgring'); return privacy(); } var b = {}; b[a] = !!v; api('settings', b).then(privacy).catch(err); });
  }).catch(err);
}
function groupPage(c) {
  api('group/' + c.gid).then(function (g) {
    var link = location.origin + '/?join=' + g.code;
    page('<h3>' + escapeHtml(g.name) + '</h3><p>' + g.members.length.toLocaleString('fa-IR') + ' عضو</p>' + (g.own ? row('copy', '', 'لینک دعوت (برای کپی بزنید)', link) + row('link', '', 'ساخت لینک جدید') + row('link', 'custom', '✏️ لینک دلخواه') + row('name', '', 'تغییر نام') + row('add', '', '➕ افزودن عضو') + row('pub', g.pub ? '' : 1, 'نوع: ' + (g.pub ? 'عمومی' : 'خصوصی'), 'برای تغییر بزنید') : '') + g.members.map(function (m) { return row(g.own ? 'kick' : 'no', m.id, '@' + (m.username || m.id), g.own && m.id !== me.id ? 'برای حذف بزنید' : ''); }).join('') + row('leave', '', g.own ? 'حذف ' + (g.ch ? 'کانال' : 'گروه') : 'ترک'), function (a, v, p) {
      var act = function (val) { api('group/' + c.gid, { act: a, v: val }).then(function () { if (a === 'leave') { state.chats.splice(state.chats.indexOf(c), 1); p.remove(); goBack(); save(); renderChatList(); } else { if (a === 'name') c.name = val; groupPage(c); } }).catch(err); };
      if (a === 'copy') { var t = document.createElement('textarea'); t.value = link; p.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
      else if (a === 'link' && v === 'custom') ask('لینک دلخواه (حروف انگلیسی و عدد، ۵ تا ۳۲ نویسه)', act);
      else if (a === 'add') ask('نام کاربری یا ایمیل عضو', function (u) { api('lookup?u=' + encodeURIComponent(u)).then(function (j) { act(String(j.id)); }).catch(function () { invite(u); }); });
      else if (a === 'name') ask('نام جدید', act); else if (a !== 'no' && (a !== 'kick' || +v !== me.id)) act(v);
    });
  }).catch(err);
}
function zoom(src) { var v = document.createElement('div'); v.id = 'tg-view'; v.innerHTML = '<i class="spin"></i>'; v.onclick = function () { v.remove(); }; document.body.appendChild(v); setTimeout(function () { v.innerHTML = '<img src="' + src + '">'; }, 700); }
function profile(c) {
  if (c.gid) return groupPage(c);
  peerOf(c).then(function (id) { return api('peer/' + id); }).then(function (u) {
    var bt = function (a, t) { return '<button data-a="' + a + '">' + t + '</button>'; };
    page(bt('menu', '⋮') + '<div class="pm">' + bt('mute', c.mute ? 'باصدا' : 'بی‌صدا') + bt('rep', 'گزارش') + bt('block', c.blocked ? 'رفع مسدودی' : 'مسدود کردن') + bt('wipe', 'پاک کردن گفتگو') + '</div>' + (u.photo ? '<img class="ph" data-a="zoom" src="' + u.photo + '">' : '') + '<h3>' + escapeHtml(c.name) + '</h3><p>' + (u.online ? 'آنلاین' : 'آخرین بازدید به‌تازگی') + '</p><div class="acts">' + bt('msg', '💬<br>پیام') + bt('mute', '🔔<br>' + (c.mute ? 'باصدا' : 'بی‌صدا')) + bt('call', '📞<br>صوتی') + bt('video', '📹<br>تصویری') + '</div>' + row('no', '', u.bio || '—', 'بیوگرافی') + row('no', '', '@' + (u.username || ''), 'نام کاربری'), function (a, v, p) {
      if (a === 'zoom') zoom(u.photo);
      else if (a === 'menu') p.querySelector('.pm').classList.toggle('on');
      else if (a === 'msg') p.remove();
      else if (a === 'call' || a === 'video') { p.remove(); start(a === 'video'); }
      else if (a === 'rep') api('report', { about: c.peer, text: 'گزارش کاربر ' + c.username }).then(function () { alert('گزارش شد'); }).catch(err);
      else if (a !== 'no') { if (a === 'wipe') c.messages = []; else { var k = a === 'block' ? 'blocked' : 'mute'; c[k] = !c[k]; } save(); renderChatMessages(); p.remove(); }
    });
  }).catch(err);
}
var nav2 = window.navigateTo;
window.navigateTo = function (p) { if (p === 'page-new-message') return contacts(); if (p === 'page-contact-profile' && active() && !isBot(active())) return profile(active()); nav2(p); };
var open2 = openChatRoom;
window.openChatRoom = function (id) { open2(id); var c = active(); if (!c) return; hydrate(c); if (c.gid) api('group/' + c.gid).then(function (g) { document.getElementById('chat-room-status').textContent = g.members.length.toLocaleString('fa-IR') + ' عضو'; }).catch(fail); };
window.cocoJoin = join;
css.textContent += '#tg-call{position:fixed;inset:0;z-index:250;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding:20px;color:#fff;direction:rtl;background:linear-gradient(135deg,#1e1b4b,#6d28d9,#0e7490,#1e1b4b);background-size:300% 300%;animation:flow 8s ease infinite}@keyframes flow{50%{background-position:100% 100%}}#tg-call>b,#tg-call>small,#tg-btns{position:relative;z-index:3;text-shadow:0 1px 4px #000}#tg-call>b{font-size:24px}#tg-vids{position:absolute;inset:0;display:flex;flex-wrap:wrap}#tg-vids video{flex:1 1 45%;min-width:0;height:100%;max-height:100%;object-fit:cover}#tg-call #tg-me{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;z-index:1;transition:width .5s,height .5s,left .15s,top .15s,border-radius .5s}#tg-call #tg-me.mini{left:14px;top:14px;width:100px;height:140px;border-radius:16px;z-index:2}#tg-btns{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:16px}#tg-btns button{padding:12px 16px;border-radius:30px;background:#ffffff2e;color:#fff;animation:pop .3s}#tg-btns .sel{background:#fff;color:#111}#tg-btns .yes{background:#22c55e}#tg-btns .no{background:#ef4444}';
css.textContent += '#tg-page{position:fixed;inset:0;z-index:150;background:#17212b;color:#fff;overflow:auto;padding:14px;direction:rtl;text-align:center;animation:slide .25s ease-out}@keyframes slide{from{transform:translateX(-40px);opacity:0}}#tg-page>[data-a=x]{float:right;font-size:24px}#tg-page .row{text-align:right;padding:13px;border-bottom:1px solid #ffffff14;animation:pop .3s}#tg-page .row small{display:block;opacity:.6;word-break:break-all}#tg-page input{display:block;width:100%;margin:12px 0;padding:12px;border-radius:12px;background:#ffffff14}#tg-page button{padding:10px 16px;border-radius:12px;background:#ffffff14}#tg-page>[data-a=menu]{float:left}.pm{position:absolute;left:14px;top:60px;display:none;flex-direction:column;gap:4px;background:#2b3a4a;border-radius:14px;padding:8px;z-index:2}.pm.on{display:flex;animation:pop .25s}.ph{width:110px;height:110px;border-radius:50%;object-fit:cover;margin:20px auto 8px}.acts{display:flex;gap:8px;margin:14px 0}.acts button{flex:1}.spin{width:64px;height:64px;border-radius:50%;border:5px solid #fff3;border-top-color:#fff;animation:sp .7s linear infinite}@keyframes sp{to{transform:rotate(360deg)}}';
function pickRing() {
  var i = document.createElement('input'); i.type = 'file'; i.accept = 'audio/*';
  i.onchange = function () { var f = i.files[0]; if (!f) return; if (f.size > 1.5e6) return alert('حداکثر ۱٫۵ مگابایت'); var r = new FileReader(); r.onload = function () { try { localStorage.setItem('tgring', r.result); } catch (e) { return alert('حافظه پر است'); } privacy(); }; r.readAsDataURL(f); };
  i.click();
}
function preview(cv) {
  var v = document.createElement('div'); v.id = 'tg-view'; v.style.flexDirection = 'column';
  v.innerHTML = '<canvas></canvas><input placeholder="توضیح…" dir="auto" style="margin:8px;padding:10px;border-radius:12px;width:90%;background:#fff2;color:#fff"><div><button data-p="rot">⟳ چرخش</button><button data-p="bri">☀ روشن‌تر</button><button data-p="ok">ارسال</button><button data-p="x">✕</button></div>';
  var c = v.querySelector('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); c.style.maxHeight = '60%'; c.style.maxWidth = '100%';
  v.onclick = function (e) {
    var a = e.target.dataset.p; if (!a) return;
    if (a === 'rot') { var t = document.createElement('canvas'); t.width = c.height; t.height = c.width; var x = t.getContext('2d'); x.translate(t.width, 0); x.rotate(Math.PI / 2); x.drawImage(c, 0, 0); c.width = t.width; c.height = t.height; c.getContext('2d').drawImage(t, 0, 0); }
    else if (a === 'bri') { var g = c.getContext('2d'); g.filter = 'brightness(1.2)'; g.drawImage(c, 0, 0); g.filter = 'none'; }
    else { if (a === 'ok') send({ img: c.toDataURL('image/jpeg', .75), text: v.querySelector('input').value }); v.remove(); }
  };
  document.body.appendChild(v);
}
css.textContent += '#tg-view button{padding:10px 14px;margin:4px;border-radius:12px;background:#ffffff22;color:#fff}';
window.cocoSupport = function () { state.activeChatId = chatFor(0).id; openChatRoom(state.activeChatId); };
api('me').then(function (j) {
  me = j;
  return db().then(function (v) {
    if (v) state.chats = v;
    state.chats.forEach(function (c) { if (c.peer === 0 && c.username !== '@koko_support') delete c.peer; });
    if (me.username) state.profile.username = '@' + me.username;
    if (!state.profile.firstName) state.profile.firstName = me.name || '';
    renderChatList(); poll(); setInterval(poll, 3000);
    api('contacts').then(function (j) { j.items.forEach(function (u) { chatFor(u.id, u.username); }); renderChatList(); save(); }).catch(function () { });
    var pf = JSON.parse(localStorage.getItem('tgp' + me.id) || 'null'); if (pf) Object.assign(state.profile, pf, me.username ? { username: '@' + me.username } : {});
    if (me.admin) adminUi();
    if (window.cocoPush) cocoPush();
    if (!me.username) navigateTo('page-edit-profile');
  });
}).catch(fail);
})();
