// اتصال رابط کاربری جدید پیام‌رسان به سرور (ظاهر دست‌نخورده)
(function () {
var me, busy, ticks = 0, shownErr = 0, orig = { send: sendTextMessage, sel: selectChat, entity: submitCreateEntity, priv: cyclePrivacySetting, img: handleChatImageSelected };
function api(u, b) { return fetch('/api/msgr/' + u, { method: b ? 'POST' : 'GET', credentials: 'same-origin', headers: b ? { 'Content-Type': 'application/json' } : {}, body: b && JSON.stringify(b) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'خطا ' + r.status); return j; }); }); }
function fail(e) { if (!shownErr++ % 5) showToast('⚠ ' + e.message); }
function db(v, key) { key = key || 1; return new Promise(function (ok, no) { var o = indexedDB.open('cocoui' + me.id, 1); o.onupgradeneeded = function () { o.result.createObjectStore('s'); }; o.onerror = no; o.onsuccess = function () { var t = o.result.transaction('s', 'readwrite'), q = v ? t.objectStore('s').put(v, key) : t.objectStore('s').get(key); t.oncomplete = function () { o.result.close(); ok(q.result); }; t.onerror = no; }; }); }
window.savePersistentState = function () { if (!me) return; return db({ stories: state.stories, me: state.me, theme: state.theme, wallpaper: state.wallpaper, settings: state.settings, chats: state.chats }).catch(fail); };
function cur() { return state.chats.filter(function (c) { return c.id === state.activeChatId; })[0]; }
function visible() { return !document.hidden && !(window.frameElement && frameElement.style.display === 'none'); }
function grad(i) { return 'linear-gradient(135deg,hsl(' + (i * 67 % 360) + ',70%,55%),hsl(' + (i * 67 % 360 + 40) + ',70%,40%))'; }
function mk(id, name) { return { autoTitle: 1, id: 'u' + id, type: 'private', title: name, username: name, peer: id, bio: '', online: false, lastSeen: 'آخرین بازدید به‌تازگی', pinned: false, muted: false, unreadCount: 0, gradient: grad(id), pinnedMessageId: null, messages: [] }; }
function byPeer(id, name) { var c = state.chats.filter(function (x) { return x.peer === id; })[0]; if (!c) { c = mk(id, name || 'کاربر'); state.chats.unshift(c); api('contacts', { peer: id }).catch(function () { }); } return c; }
function bot() { return state.chats.filter(function (c) { return c.isBot; })[0]; }
function line(m) { m.time = getCurrentTimeStr(); m.reactions = []; return m; }
function receive(x) {
  var b = x.body || {};
  if (b.kind === 'read') { var r = byPeer(x.src, x.username); r.messages.forEach(function (m) { if (m.sender === 'out' && b.ids.indexOf(m.id) >= 0) m.read = true; }); return; }
  if (/^(call|answer|end|ctl|ice)$/.test(b.kind)) return signal(x, b);
  if (b.kind === 'story') return gotStory(x, b);
  if (b.kind === 'part') return part(x, b);
  if (b.kind) return;
  var c = b.g ? grp(b.g) : x.dev && b.sup && !me.admin ? bot() : byPeer(x.src, x.username);
  if (!c || c.messages.some(function (m) { return m.cid === b.cid; })) return;
  var seen = state.activeChatId === c.id && visible();
  c.messages.push(line({ id: 'm_' + Date.now() + Math.random().toString(36).slice(2, 5), cid: b.cid, sender: 'in', senderName: b.g && !b.g.ch ? x.username : undefined, text: b.text || '', type: b.img ? 'image' : undefined, imageUrl: b.img, read: seen, replyTo: b.replyTo ? { author: c.title, text: b.replyTo } : null }));
  if (!seen) { c.unreadCount = (c.unreadCount || 0) + 1; notice(c.title, b.text || 'تصویر'); }
  try { SoundEngine.playSend(); } catch (e) { }
}
function notice(t, b) { if (!document.hidden) return; if (window.CocoCall) CocoCall.notify(t, b); else if (window.Notification && Notification.permission === 'granted') new Notification(t, { body: b }); }
function poll() {
  if (busy || !me || (!call && !visible() && ++ticks % 2)) return; busy = true;
  var dev = 'ui-' + me.id + '-device';
  api('inbox?device_id=' + dev + '&on=' + (visible() ? 1 : 0)).then(function (j) {
    var items = j.items || []; if (!items.length) return;
    return Promise.all(items.map(receive)).then(function () { renderChatList(); if (cur()) renderMessages(); return savePersistentState(); }).then(function () { return api('ack', { ids: items.map(function (x) { return x.id; }), device_id: dev }); });
  }).catch(fail).then(function () { busy = false; });
}
window.sendTextMessage = function (text) {
  var c = cur(); if (!c) return;
  if (c.isBot) { orig.send(text); if (c.botStarted) api('report', { text: text }).catch(fail); return; }
  if (c.gid) return gsend(c, text);
  if (!c.peer) return orig.send(text);
  var m = line({ id: 'm_' + Date.now(), sender: 'out', text: text, read: false, replyTo: state.replyingTo ? Object.assign({}, state.replyingTo) : null });
  api('send', { to: c.peer, body: { cid: m.id, text: text, replyTo: m.replyTo && m.replyTo.text } }).then(function () {
    c.messages.push(m); var i = document.getElementById('messageInput'); i.value = ''; i.style.height = 'auto'; handleComposerInput(); cancelReply(); renderChatList(); renderMessages(); savePersistentState();
  }).catch(function (e) { showToast('⚠ ' + e.message); });
};
var chatOpen = false, fromPop = false;
window.selectChat = function (id) {
  if (!chatOpen) { history.pushState({ tg: 1 }, ''); chatOpen = true; }
  var c = state.chats.filter(function (x) { return x.id === id; })[0], ids = [];
  if (c && c.peer) { ids = c.messages.filter(function (m) { return m.sender === 'in' && m.cid && !m.rs; }).map(function (m) { m.rs = 1; return m.cid; }); }
  orig.sel(id); var h = document.getElementById('tg-home'); if (h) h.style.display = 'none';
  if (!c || !c.peer) return;
  if (ids.length) api('send', { to: c.peer, body: { kind: 'read', ids: ids } }).catch(function () { });
  api('peer/' + c.peer).then(function (u) {
    var mins = u.seen ? (Date.now() - new Date(u.seen)) / 6e4 : 0;
    c.online = !!u.online; if (c.autoTitle && u.name) c.title = u.name; if (u.photo) { c.avatarType = 'image'; c.avatarUrl = u.photo; } c.lastSeen = u.online ? 'آنلاین' : !u.seen || mins < 60 ? 'آخرین بازدید به‌تازگی' : 'آخرین بازدید ' + new Date(u.seen).toLocaleString('fa-IR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    if (state.activeChatId === id) renderActiveChatHeader();
  }).catch(function () { });
};
var close0 = closeMobileChat; window.closeMobileChat = function () { close0(); if (chatOpen && !fromPop) { chatOpen = false; history.back(); } chatOpen = false; var h = document.getElementById('tg-home'); if (h) h.style.display = ''; };
window.submitCreateEntity = function () {
  if (state.createEntityMode !== 'contact') return orig.entity();
  var name = document.getElementById('createEntityNameInput').value.trim(), v = document.getElementById('createEntityDescInput').value.trim();
  if (!name || !v) return showToast('نام و نام کاربری یا ایمیل را وارد کنید');
  if (state.addContactMethod === 'phone') return showToast('جستجو با شماره ممکن نیست؛ نام کاربری یا ایمیل بزنید');
  api('lookup?u=' + encodeURIComponent(v)).then(function (u) {
    var c = byPeer(u.id, u.username); c.title = name; c.username = u.username;
    if (!c.messages.length) c.messages.push(line({ id: 'm_' + Date.now(), sender: 'in', text: 'گفتگو با @' + u.username + ' شروع شد', read: true }));
    closeModal(); renderChatList(); selectChat(c.id); savePersistentState();
  }).catch(function () {
    var t = 'سلام! من در کوکو هستم. ثبت‌نام کن و با @' + me.username + ' پیدا کن: ' + location.origin;
    if (navigator.share) navigator.share({ text: t }).catch(function () { }); else { try { copyTextToClipboard(t); } catch (e) { } showToast('این کاربر حساب کوکو ندارد؛ متن دعوت کپی شد'); }
  });
};
window.cyclePrivacySetting = function () { orig.priv(); api('settings', { hide_seen: state.settings.lastSeenPrivacy === 'هیچ‌کس' }).catch(fail); };
window.handleChatImageSelected = function (e) {
  var c = cur(), f = e.target.files[0]; if (!c || !c.peer || !f) return orig.img(e); e.target.value = '';
  var im = new Image(); im.onload = function () {
    var k = Math.min(1, 1000 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = im.width * k; cv.height = im.height * k; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    var d = cv.toDataURL('image/jpeg', .75), m = line({ id: 'm_' + Date.now(), sender: 'out', type: 'image', imageUrl: d, text: '', read: false, sending: true });
    c.messages.push(m); renderMessages();
    api('send', { to: c.peer, body: { cid: m.id, img: d } }).then(function () { m.sending = false; }).catch(function (er) { m.sending = false; m.failed = true; showToast('⚠ ' + er.message); }).then(function () { renderChatList(); renderMessages(); savePersistentState(); });
  }; im.src = URL.createObjectURL(f);
};

// ===== تماس صوتی و تصویری (با رابط خود پیام‌رسان) =====
var BASE = '', ICE = [{ urls: 'stun:stun.l.google.com:19302' }], ringer, call = null, tone, AC = window.AudioContext || window.webkitAudioContext, tmr;
function loadIce() { return api('ice').then(function (j) { ICE = j.servers; BASE = j.base || ''; }).catch(function () { }); }
function el(i) { return document.getElementById(i); }
function show() { parent.postMessage('coco-show', location.origin); }
function beep(on) {
  if (tone) { clearInterval(tone.t); tone.a.close(); tone = null; }
  if (!on || !AC) return;
  var a = new AC(), one = function () { var o = a.createOscillator(), g = a.createGain(); o.frequency.value = 425; g.gain.value = .12; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + 1); };
  one(); tone = { a: a, t: setInterval(one, 3000) };
}
function ring(on) {
  if (ringer) { clearInterval(ringer.t); if (ringer.a) ringer.a.close(); if (ringer.au) ringer.au.pause(); ringer = null; }
  if (on && localStorage.getItem('tgring')) { var au = new Audio(localStorage.getItem('tgring')); au.loop = true; au.play().catch(function () { }); ringer = { t: 0, a: null, au: au }; return; }
  if (window.CocoCall && CocoCall.ring) return CocoCall.ring(on);
  if (!on || !AC) return;
  var a = new AC(), n = 0, notes = [880, 988, 880, 988, 1047, 988];
  var one = function () { var o = a.createOscillator(), g = a.createGain(); o.type = 'square'; o.frequency.value = notes[n++ % notes.length]; g.gain.value = .15; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + .18); };
  ringer = { a: a, t: setInterval(one, 260) };
}
function sig(body) { body.cid = call.id; return api('send', { to: call.peer, body: body }).catch(fail); }
function screen(text, ringing) {
  var o = el('callOverlay');
  el('callTypeBadge').textContent = call.video ? 'تماس تصویری کوکو (CoCo)' : 'تماس صوتی کوکو (CoCo)';
  el('callPeerName').textContent = call.name; el('callStatusTimer').textContent = text;
  el('videoPreviewBox').style.display = call.video ? 'flex' : 'none';
  if (!el('tg-peer-v')) {
    o.insertAdjacentHTML('afterbegin', '<video id="tg-peer-v" autoplay playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;z-index:-1"></video>');
    el('videoPreviewBox').insertAdjacentHTML('beforeend', '<video id="tg-me" autoplay playsinline muted style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:14px;transform:scaleX(-1)"></video>');
    el('videoPreviewBox').style.position = 'relative';
    var end = o.querySelector('button[onclick="endCall()"]'); end.insertAdjacentHTML('beforebegin', '<button id="tg-yes" style="display:none;width:60px;height:60px;border-radius:50%;background:#22c55e;color:#fff;font-size:22px">📞</button>');
    el('videoPreviewBox').onclick = flip; el('tg-yes').onclick = accept; o.style.isolation = 'isolate';
  }
  el('tg-yes').style.display = ringing ? 'block' : 'none';
  o.classList.add('open');
}
function mics() { return call && call.st ? call.st.getAudioTracks() : []; }
function media0() {
  var c = call;
  return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: c.video ? { facingMode: c.face, width: { ideal: 640 } } : false }).then(function (s) {
    if (call !== c) { s.getTracks().forEach(function (t) { t.stop(); }); throw new Error('تماس قطع شد'); }
    c.st = s; el('tg-me').srcObject = s; el('tg-me').style.transform = c.face === 'user' ? 'scaleX(-1)' : 'none';
    if (window.CocoCall) { CocoCall.auto ? CocoCall.auto() : CocoCall.speaker(false); }
  });
}
function swap(track) {
  var c = call; c.pc.getTransceivers().forEach(function (x) { if (x.receiver.track.kind === 'video') x.sender.replaceTrack(track); });
  el('tg-me').srcObject = track ? c.st : null; el('videoPreviewBox').style.display = track ? 'flex' : 'none'; sig({ kind: 'ctl', cam: track ? 1 : 0 });
}
function camera(on) {
  var c = call; if (!on) { c.st.getVideoTracks().forEach(function (t) { t.stop(); c.st.removeTrack(t); }); c.video = false; return swap(null); }
  navigator.mediaDevices.getUserMedia({ video: { facingMode: c.face, width: { ideal: 640 } } }).then(function (s) { if (call !== c) return s.getTracks()[0].stop(); var t = s.getVideoTracks()[0]; c.st.addTrack(t); c.video = true; swap(t); }).catch(function () { showToast('دوربین در دسترس نیست'); });
}
function flip() {
  if (!call || !call.video) return showToast('اول دکمه تصویر را بزنید');
  call.face = call.face === 'user' ? 'environment' : 'user'; camera(false); setTimeout(function () { camera(true); el('tg-me').style.transform = call.face === 'user' ? 'scaleX(-1)' : 'none'; }, 150);
}
function pc0() {
  var c = call, pc = c.pc = new RTCPeerConnection({ iceServers: ICE }); c.pre = c.pre || [];
  pc.onicecandidate = function (e) { if (e.candidate) sig({ kind: 'ice', c: e.candidate }); };
  pc.ontrack = function (e) { var v = el('tg-peer-v'); if (!v.srcObject) v.srcObject = new MediaStream(); v.srcObject.addTrack(e.track); v.play().catch(function () { }); };
  pc.onconnectionstatechange = function () {
    if (call !== c) return;
    if (pc.connectionState === 'failed') { showToast('اتصال تماس برقرار نشد؛ شبکه به سرور TURN نیاز دارد'); hang(true); }
    if (pc.connectionState === 'connected' && !c.up) { c.up = Date.now(); beep(); ring(false); tmr = setInterval(function () { var s = Math.floor((Date.now() - c.up) / 1000); el('callStatusTimer').textContent = ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + s % 60).slice(-2); }, 1000); }
  };
  var s = c.st; pc.addTrack(s.getAudioTracks()[0], s); pc.addTransceiver(s.getVideoTracks()[0] || 'video', { direction: 'sendrecv', streams: [s] });
  return pc;
}
function flush() { var c = call; c.pre.splice(0).forEach(function (x) { c.pc.addIceCandidate(x).catch(function () { }); }); }
function logCall(c) {
  var chat = state.chats.filter(function (x) { return x.peer === c.peer; })[0]; if (!chat) return;
  var dur = c.up ? Math.round((Date.now() - c.up) / 1000) : 0, kind = c.video ? 'تصویری' : 'صوتی';
  var t = c.up ? '📞 تماس ' + kind + ' · ' + ('0' + Math.floor(dur / 60)).slice(-2) + ':' + ('0' + dur % 60).slice(-2) : c.incoming ? '📞 تماس ' + kind + ' از دست رفته' : '📞 تماس ' + kind + ' بی‌پاسخ';
  chat.messages.push(line({ id: 'call_' + Date.now(), sender: c.incoming ? 'in' : 'out', text: t, read: !(c.incoming && !c.up) }));
  if (c.incoming && !c.up) { chat.unreadCount = (chat.unreadCount || 0) + 1; }
  renderChatList(); if (cur() && cur().id === chat.id) renderMessages(); savePersistentState();
}
function bad(e) { showToast(e.message || 'اجازه میکروفن داده نشد'); hang(true); }
function start(video) {
  var c = cur(); if (!c || !c.peer || call || c.isBot) return;
  call = { id: me.id + '-' + Date.now(), peer: c.peer, video: !!video, face: 'user', name: c.title };
  var mine = call; screen('در حال زنگ زدن…'); beep(true); show();
  setTimeout(function () { if (call === mine && !mine.up) { showToast('پاسخی داده نشد'); hang(true); } }, 45000);
  media0().then(function () { var pc = pc0(); return pc.createOffer().then(function (d) { return pc.setLocalDescription(d); }).then(function () { return sig({ kind: 'call', video: mine.video, sdp: pc.localDescription.sdp }); }); }).catch(bad);
}
function accept() {
  var c = call; ring(false); screen('در حال اتصال…');
  media0().then(function () { var pc = pc0(); return pc.setRemoteDescription({ type: 'offer', sdp: c.sdp }).then(function () { flush(); return Promise.all(pc.getTransceivers().map(function (x) { x.direction = 'sendrecv'; return x.sender.replaceTrack((x.receiver.track.kind === 'audio' ? c.st.getAudioTracks() : c.st.getVideoTracks())[0] || null); })); }).then(function () { return pc.createAnswer(); }).then(function (d) { return pc.setLocalDescription(d); }).then(function () { return sig({ kind: 'answer', sdp: pc.localDescription.sdp }); }); }).catch(bad);
}
function hang(tell) {
  var c = call; if (!c) return; call = null; clearInterval(tmr); beep(); ring(false);
  if (tell) api('send', { to: c.peer, body: { kind: 'end', cid: c.id } }).catch(fail);
  if (c.pc) c.pc.close(); if (c.st) c.st.getTracks().forEach(function (t) { t.stop(); });
  var v = el('tg-peer-v'); if (v) { v.srcObject = null; v.remove(); } var m = el('tg-me'); if (m) m.remove(); ['tg-flip', 'tg-yes'].forEach(function (i) { if (el(i)) el(i).remove(); });
  el('callOverlay').classList.remove('open'); if (window.CocoCall && CocoCall.end) CocoCall.end();
  logCall(c);
}
function signal(x, b) {
  var mine = call && call.id === b.cid;
  if (b.kind === 'call') {
    if (mine || Date.now() - new Date(x.created_at) > 60000) return;
    if (call) return api('send', { to: x.src, body: { kind: 'end', cid: b.cid } }).catch(fail);
    var c = byPeer(x.src, x.username);
    call = { id: b.cid, peer: x.src, sdp: b.sdp, video: !!b.video, incoming: 1, face: 'user', name: c.title, pre: [] };
    show(); screen(b.video ? 'تماس تصویری ورودی' : 'تماس صوتی ورودی', true); ring(true); if (window.CocoCall) CocoCall.notify('تماس ورودی', c.title);
    return;
  }
  if (!mine || x.src !== call.peer) return;
  if (b.kind === 'ice') { if (call.pc && call.pc.remoteDescription) call.pc.addIceCandidate(b.c).catch(function () { }); else (call.pre = call.pre || []).push(b.c); }
  else if (b.kind === 'answer' && call.pc) call.pc.setRemoteDescription({ type: 'answer', sdp: b.sdp }).then(flush).catch(fail);
  else if (b.kind === 'end') hang(false);
  else if (b.kind === 'ctl') { var v = el('tg-peer-v'); if (v && b.cam !== undefined) v.style.opacity = b.cam ? 1 : 0; }
}
var tco = toggleCallOption, eco = endCall;
window.toggleCallOption = function (o) {
  if (!call) return tco(o);
  if (o === 'mute') mics().forEach(function (t) { t.enabled = !t.enabled; });
  else if (o === 'video') camera(!call.video);
  else if (o === 'speaker' && window.CocoCall) { call.spk = !call.spk; CocoCall.speaker(call.spk); }
  if (o !== 'video') tco(o);
};
window.endCall = function () { if (call) hang(true); else eco(); };
window.startCall = function (t) { loadIce().then(function () { start(t === 'video'); }); };
loadIce();


window.addEventListener('popstate', function () { if (chatOpen) { chatOpen = false; fromPop = true; close0(); fromPop = false; } });
var s0 = syncMyProfileUI, lastP = '';
window.syncMyProfileUI = function () {
  s0(); if (!me || !state.me) return; var k = state.me.name + '|' + (state.me.avatarUrl || '').length + '|' + state.me.bio;
  if (k === lastP) return; var first = !lastP; lastP = k; if (first) return;
  api('settings', { name: state.me.name, bio: state.me.bio || '' }).catch(fail);
  if (state.me.avatarType === 'image' && state.me.avatarUrl) { var im = new Image(); im.onload = function () { var cv = document.createElement('canvas'), n = Math.min(im.width, im.height); cv.width = cv.height = 160; cv.getContext('2d').drawImage(im, (im.width - n) / 2, (im.height - n) / 2, n, n, 0, 0, 160, 160); api('settings', { photo: cv.toDataURL('image/jpeg', .7) }).catch(fail); }; im.src = state.me.avatarUrl; }
};
// لینک‌ها، وضعیت ارسال، کشیدن برای ریپلای
var r0 = renderMessages;
window.renderMessages = function () {
  r0(); var box = el('messagesContainer'); if (!box) return; var c = cur();
  var w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), nodes = [], n; while ((n = w.nextNode())) if (/https?:\/\//.test(n.nodeValue) && !n.parentNode.closest('a')) nodes.push(n);
  nodes.forEach(function (t) { var sp = document.createElement('span'); sp.innerHTML = t.nodeValue.replace(/[&<>]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]; }).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener" style="color:#7cc4fa;text-decoration:underline">$1</a>'); t.parentNode.replaceChild(sp, t); });
  if (c) c.messages.forEach(function (m) { var row = el('msg_' + m.id); if (!row || (!m.sending && !m.failed && !m.receiving)) return; row.insertAdjacentHTML('beforeend', m.failed ? '<div style="color:#e53935;font-size:12px">■ ارسال نشد</div>' : '<div style="height:3px;margin-top:4px;background:#ffffff33;border-radius:2px;overflow:hidden"><i style="display:block;height:100%;width:' + (m.progress != null ? m.progress : 40) + '%;background:#7cc4fa;' + (m.progress != null ? '' : 'animation:tgbar 1s linear infinite') + '"></i></div>' + (m.progress != null ? '<div style="font-size:11px;opacity:.8">' + (m.receiving ? 'در حال دریافت ' : 'در حال ارسال ') + m.progress + '٪</div>' : '')); });
};
(function () {
  var box = el('messagesContainer'), x0, y0, row, done;
  box.addEventListener('touchstart', function (e) { row = e.target.closest('.msg-row'); done = 0; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  box.addEventListener('touchmove', function (e) { if (!row || done) return; var dx = e.touches[0].clientX - x0, dy = Math.abs(e.touches[0].clientY - y0); if (dy > 40) { row = null; return; } if (dx < -20) row.style.transform = 'translateX(' + Math.max(dx, -80) + 'px)'; if (dx < -70) { done = 1; row.style.transform = ''; try { navigator.vibrate(20); } catch (er) { } setReplyToMessage(row.id.slice(4)); } }, { passive: true });
  box.addEventListener('touchend', function () { if (row) row.style.transform = ''; row = null; }, { passive: true });
  var st = document.createElement('style'); st.textContent = '@keyframes tgbar{from{margin-right:-40%}to{margin-right:100%}}.msg-row{transition:transform .15s}'; document.head.appendChild(st);
})();
var urls = {};
function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function part(x, b) {
  var k = 'p' + x.src + b.cid, c = byPeer(x.src, x.username), id = 'r' + b.cid;
  var m = c.messages.filter(function (z) { return z.id === id; })[0];
  if (!m) { m = line({ id: id, cid: b.cid, sender: 'in', type: 'document', fileName: b.fn, fileSize: ((b.sz || 0) / 1048576).toFixed(1) + ' MB', mime: b.mime, read: false, receiving: true, progress: 0 }); c.messages.push(m); }
  m.progress = Math.round((b.i + 1) / b.n * 100);
  return db(b.d, k + ':' + b.i).then(function () {
    if (cur() && cur().id === c.id) renderMessages();
    if (b.i !== b.n - 1) return;
    var all = []; for (var i = 0; i < b.n; i++) all.push(db(null, k + ':' + i));
    return Promise.all(all).then(function (ds) {
      var blob = new Blob(ds.map(function (d) { var s = atob(d || ''), u = new Uint8Array(s.length); for (var j = 0; j < s.length; j++) u[j] = s.charCodeAt(j); return u; }), { type: b.mime });
      for (var q = 0; q < b.n; q++) db('0', k + ':' + q);
      return db(blob, 'f' + id).then(function () {
        m.receiving = false; m.progress = null; m.fileSize = (blob.size / 1048576).toFixed(1) + ' MB'; m.blobKey = 'f' + id; m.read = state.activeChatId === c.id && visible();
        if (!m.read) { c.unreadCount = (c.unreadCount || 0) + 1; notice(c.title, 'فایل: ' + b.fn); }
      });
    });
  });
}
function sendBig(f) {
  var c = cur(); if (!c || !c.peer) return showToast('ارسال فایل فقط در گفتگوی خصوصی ممکن است');
  if (f.size > 50 * 1048576) return showToast('حداکثر حجم ۵۰ مگابایت است');
  var id = 'm_' + Date.now(), size = 600 * 1024, n = Math.ceil(f.size / size) || 1, i = 0;
  var m = line({ id: id, cid: id, sender: 'out', type: 'document', fileName: f.name, fileSize: (f.size / 1048576).toFixed(1) + ' MB', mime: f.type, blobKey: 'f' + id, read: false, sending: true, progress: 0 });
  c.messages.push(m); renderMessages(); renderChatList(); db(f, 'f' + id).catch(function () { });
  (function next() {
    if (i === n) { m.sending = false; m.progress = 100; renderMessages(); savePersistentState(); return; }
    var r = new FileReader();
    r.onload = function () { api('send', { to: c.peer, body: { kind: 'part', cid: id, i: i, n: n, fn: f.name, mime: f.type, d: r.result.split(',')[1], sz: f.size } }).then(function () { i++; m.progress = Math.round(i / n * 100); renderMessages(); next(); }).catch(function (e) { m.sending = false; m.failed = true; renderMessages(); savePersistentState(); showToast('⚠ ' + e.message); }); };
    r.readAsDataURL(f.slice(i * size, (i + 1) * size));
  })();
}
window.sendMockDocumentMessage = function () {
  var i = document.createElement('input'); i.type = 'file';
  i.onchange = function () { var f = i.files[0]; if (!f) return; if (/^image\/(?!gif)/.test(f.type)) return handleChatImageSelected({ target: { files: [f], value: '' } }); sendBig(f); };
  i.click();
};
var r1 = renderMessages;
window.renderMessages = function () {
  r1(); var c = cur(); if (!c) return;
  c.messages.forEach(function (m) {
    var row = el('msg_' + m.id); if (!m.blobKey || !row) return; var u = urls[m.blobKey];
    if (!u) { urls[m.blobKey] = 'loading'; db(null, m.blobKey).then(function (bl) { if (bl) { urls[m.blobKey] = URL.createObjectURL(bl); renderMessages(); } else delete urls[m.blobKey]; }); return; }
    if (u === 'loading') return;
    row.insertAdjacentHTML('beforeend', /^video/.test(m.mime) ? '<video controls playsinline preload="metadata" style="max-width:100%;border-radius:10px;margin-top:6px" src="' + u + '"></video>' : /^audio/.test(m.mime) ? '<audio controls style="width:100%;margin-top:6px" src="' + u + '"></audio>' : '<a download="' + esc(m.fileName) + '" href="' + u + '" style="color:#7cc4fa;display:block;margin-top:6px">⬇ ذخیره فایل</a>');
  });
};
// ===== گروه و کانال واقعی =====
function grp(g) {
  var c = state.chats.filter(function (x) { return x.gid === g.id; })[0];
  if (!c) { c = { id: 'g' + g.id, gid: g.id, type: g.ch ? 'channel' : 'group', title: g.name, username: '', bio: '', isOwner: false, isPublic: false, allowMemberMessages: true, membersCount: '', online: false, lastSeen: '', pinned: false, muted: false, unreadCount: 0, gradient: grad(g.id), adminsList: [], messages: [] }; state.chats.unshift(c); }
  c.title = g.name; return c;
}
function gsend(c, text) {
  var m = line({ id: 'm_' + Date.now(), sender: 'out', text: text, read: true });
  api('gsend/' + c.gid, { body: { cid: m.id, text: text } }).then(function () { c.messages.push(m); var i = el('messageInput'); i.value = ''; handleComposerInput(); cancelReply(); renderChatList(); renderMessages(); savePersistentState(); }).catch(function (e) { showToast('⚠ ' + e.message); });
}
window.submitCreateEntity = function () {
  var mode = state.createEntityMode;
  if (mode !== 'group' && mode !== 'channel') return ctx.entity();
  var name = el('createEntityNameInput').value.trim(); if (!name) return showToast('نام را وارد کنید');
  api('group', { name: name, ch: mode === 'channel' }).then(function (g) {
    var c = grp({ id: g.id, name: g.name, ch: g.ch }); c.isOwner = true; c.code = g.code; c.membersCount = '۱ عضو'; c.bio = el('createEntityDescInput').value.trim();
    closeModal(); renderChatList(); selectChat(c.id); savePersistentState(); setTimeout(function () { manage(c); }, 500);
  }).catch(function (e) { showToast('⚠ ' + e.message); });
};
var ctx = { entity: orig.entity };
function sheet(html, on) {
  var v = document.createElement('div'); v.style.cssText = 'position:fixed;inset:0;z-index:260;background:#0009;display:flex;align-items:flex-end;direction:rtl';
  v.innerHTML = '<div style="width:100%;background:#17212b;color:#fff;border-radius:20px 20px 0 0;padding:16px;display:flex;flex-direction:column;gap:8px">' + html + '</div>';
  v.onclick = function (e) { if (e.target === v) return v.remove(); var b = e.target.closest('[data-a]'); if (b) on(b.dataset.a, v); };
  v.querySelectorAll('button').forEach(function (b) { b.style.cssText += ';padding:12px;border-radius:12px;background:#ffffff14;color:#fff'; });
  document.body.appendChild(v); return v;
}
function manage(c) {
  api('group/' + c.gid).then(function (g) {
    var link = (BASE || location.origin) + '/join/' + g.code;
    c.membersCount = g.members.length.toLocaleString('fa-IR') + (g.ch ? ' مشترک' : ' عضو'); renderActiveChatHeader();
    sheet('<b>' + esc(g.name) + '</b><small>' + g.members.map(function (m) { return '@' + esc(m.username || m.id); }).join('، ') + '</small>' + (g.own ? '<button data-a="copy">🔗 کپی لینک دعوت</button><button data-a="custom">✏️ لینک دلخواه</button><button data-a="add">➕ افزودن عضو</button><button data-a="pub">' + (g.pub ? '🔒 خصوصی کردن' : '🌐 عمومی کردن') + '</button>' : '') + '<button data-a="leave">' + (g.own ? '🗑 حذف' : '🚪 ترک') + '</button>', function (a, v) {
      var act = function (act, val) { return api('group/' + c.gid, { act: act, v: val }).then(function () { showToast('انجام شد'); v.remove(); manage(c); }).catch(function (e) { showToast('⚠ ' + e.message); }); };
      var ask = function (t, f) { v.remove(); var s2 = sheet('<b>' + t + '</b><input dir="ltr" style="padding:12px;border-radius:12px;background:#fff2;color:#fff"><button data-a="ok">تأیید</button>', function (k, w) { var val = w.querySelector('input').value.trim(); if (val) { w.remove(); f(val); } }); };
      if (a === 'copy') { try { copyTextToClipboard(link); } catch (e) { } showToast('لینک کپی شد'); v.remove(); }
      else if (a === 'custom') ask('لینک دلخواه (انگلیسی و عدد، ۵ تا ۳۲ نویسه)', function (val) { act('link', val); });
      else if (a === 'add') ask('نام کاربری یا ایمیل', function (val) { api('lookup?u=' + encodeURIComponent(val)).then(function (u) { act('add', String(u.id)); }).catch(function () { showToast('این کاربر حساب کوکو ندارد'); }); });
      else if (a === 'pub') act('pub', g.pub ? '' : '1');
      else if (a === 'leave') api('group/' + c.gid, { act: 'leave' }).then(function () { v.remove(); state.chats.splice(state.chats.indexOf(c), 1); renderChatList(); closeMobileChat(); savePersistentState(); }).catch(function (e) { showToast('⚠ ' + e.message); });
    });
  }).catch(function (e) { showToast('⚠ ' + e.message); });
}
var rh = renderActiveChatHeader;
window.renderActiveChatHeader = function () {
  rh(); var c = cur(), old = el('tg-mng'); if (old) old.remove(); if (!c || !c.gid) return;
  var b = document.createElement('button'); b.id = 'tg-mng'; b.textContent = '⚙ مدیریت'; b.style.cssText = 'font-size:12px;color:#7cc4fa;margin-right:8px'; b.onclick = function (e) { e.stopPropagation(); manage(c); };
  el('activeChatStatus').parentNode.appendChild(b);
};
window.cocoJoin = function (code) { api('join', { code: code }).then(function (g) { var c = grp({ id: g.id, name: g.name, ch: g.ch }); renderChatList(); selectChat(c.id); savePersistentState(); }).catch(function (e) { showToast('⚠ ' + e.message); }); };
// ===== استوری واقعی (۲۴ ساعته) =====
function ago(ts) { var m = Math.round((Date.now() - ts) / 6e4); return m < 1 ? 'همین الان' : m < 60 ? m.toLocaleString('fa-IR') + ' دقیقه پیش' : Math.round(m / 60).toLocaleString('fa-IR') + ' ساعت پیش'; }
function prune() {
  state.stories.forEach(function (s) { s.slides = (s.slides || []).filter(function (l) { return Date.now() - l.ts < 864e5; }); s.slides.forEach(function (l) { l.time = ago(l.ts); }); });
  state.stories = state.stories.filter(function (s) { return s.isMe || s.slides.length; });
}
function gotStory(x, b) {
  var ch = state.chats.filter(function (c) { return c.peer === x.src; })[0]; if (!ch) return;
  var s = state.stories.filter(function (z) { return z.userId === ch.id; })[0];
  if (!s) { s = { id: 'story_' + ch.id, userId: ch.id, name: ch.title, gradient: ch.gradient, seen: false, slides: [] }; state.stories.push(s); }
  s.slides.push({ bg: b.img ? 'url(' + b.img + ') center/cover' : b.bg, emoji: '', text: b.text || '', ts: b.at || Date.now() }); s.seen = false;
}
var rs = renderStoriesStrip;
window.renderStoriesStrip = function () {
  prune(); rs(); var box = el('storiesStrip');
  box.insertAdjacentHTML('afterbegin', '<div class="story-item" onclick="tgJoin()"><div class="story-ring"><div class="story-ring-inner" style="display:flex;align-items:center;justify-content:center;font-size:22px;background:#4dcd5e;color:#fff">🔗</div></div><span style="font-size:11px">پیوستن</span></div>');
  box.insertAdjacentHTML('afterbegin', '<div class="story-item" onclick="tgNewStory()"><div class="story-ring"><div class="story-ring-inner" style="display:flex;align-items:center;justify-content:center;font-size:26px;background:#229ED9;color:#fff">＋</div></div><span style="font-size:11px">استوری جدید</span></div>');
};
var BG = ['linear-gradient(135deg,#229ED9,#1e40af)', 'linear-gradient(135deg,#f97316,#db2777)', 'linear-gradient(135deg,#16a34a,#0e7490)', 'linear-gradient(135deg,#7c3aed,#db2777)', 'linear-gradient(135deg,#334155,#0f172a)'];
window.tgJoin = function () {
  sheet('<b>پیوستن به گروه یا کانال با لینک</b><input dir="ltr" placeholder="https://…/join/abc123" style="padding:12px;border-radius:12px;background:#fff2;color:#fff"><button data-a="go" style="background:#229ED9">پیوستن</button>', function (a, w) { var v = w.querySelector('input').value.trim().split('join/').pop().split('join=').pop().split(/[?&#\s]/)[0]; if (v) { w.remove(); cocoJoin(v); } });
};
window.tgNewStory = function () {
  var bg = BG[0], img = '';
  var v = sheet('<b>استوری جدید</b><textarea rows="3" placeholder="متن استوری…" style="padding:12px;border-radius:12px;background:#fff2;color:#fff"></textarea><div style="display:flex;gap:8px">' + BG.map(function (g, i) { return '<button data-a="bg' + i + '" style="width:38px;height:38px;border-radius:50%;background:' + g + '"></button>'; }).join('') + '</div><button data-a="img">🖼 افزودن عکس</button><button data-a="go" style="background:#229ED9">انتشار برای مخاطبین (۲۴ ساعت)</button>', function (a, w) {
    if (a.indexOf('bg') === 0) bg = BG[+a.slice(2)];
    else if (a === 'img') { var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = function () { var f = i.files[0]; if (!f) return; var im = new Image(); im.onload = function () { var k = Math.min(1, 800 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = im.width * k; cv.height = im.height * k; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); img = cv.toDataURL('image/jpeg', .7); showToast('عکس انتخاب شد'); }; im.src = URL.createObjectURL(f); }; i.click(); }
    else if (a === 'go') {
      var text = w.querySelector('textarea').value.trim(); if (!text && !img) return showToast('متن یا عکس لازم است');
      var to = state.chats.filter(function (c) { return c.peer; }), at = Date.now();
      Promise.all(to.map(function (c) { return api('send', { to: c.peer, body: { kind: 'story', bg: bg, text: text, img: img, at: at } }); })).then(function () {
        var mine = state.stories.filter(function (s) { return s.isMe; })[0]; mine.slides.push({ bg: img ? 'url(' + img + ') center/cover' : bg, emoji: '', text: text, ts: at }); mine.seen = false;
        w.remove(); renderStoriesStrip(); savePersistentState(); showToast('استوری منتشر شد');
      }).catch(function (e) { showToast('⚠ ' + e.message); });
    }
  });
};
setInterval(function () { if (me) renderStoriesStrip(); }, 6e4);
// حذف بخش‌های آزمایشی
['sendMockLocationMessage', 'startSecretChatDemo', 'addMockAdminToEntity', 'unlockTelegramDemo'].forEach(function (n) { window[n] = function () { showToast('این قابلیت به‌زودی فعال می‌شود'); }; });
function applyTheme2(t) {
  if (!t || !t.id || localStorage.getItem('cocoThemeMsg') === t.id) return; localStorage.setItem('cocoThemeMsg', t.id);
  var r = document.documentElement.style; if (t.o1) { r.setProperty('--tg-blue', t.o1); r.setProperty('--bg-active-chat', t.o1); }
  state.theme = t.dark ? 'dark' : 'light'; document.documentElement.setAttribute('data-theme', state.theme);
  var bar = el('tg-themebar'); if (!bar) { bar = document.createElement('div'); bar.id = 'tg-themebar'; bar.style.cssText = 'position:fixed;top:0;left:0;right:0;height:4px;z-index:50;pointer-events:none'; document.body.appendChild(bar); }
  bar.style.background = t.bg || t.o1; savePersistentState();
}
function pullTheme() { api('themes').then(function (j) { applyTheme2(j.msg); }).catch(function () { }); }
setTimeout(pullTheme, 1500); setInterval(pullTheme, 60000);
window.cocoSupport = function () { var b = bot(); if (b) selectChat(b.id); };
function pill(id, text, css, fn) { var b = document.createElement('button'); b.id = id; b.textContent = text; b.style.cssText = 'position:fixed;z-index:60;padding:8px 14px;border-radius:20px;background:rgba(34,158,217,.9);color:#fff;font-size:12px;' + css; b.onclick = fn; document.body.appendChild(b); }
function username() {
  var v = document.createElement('div'); v.style.cssText = 'position:fixed;inset:0;z-index:300;background:#17212b;color:#fff;display:flex;flex-direction:column;justify-content:center;gap:12px;padding:28px;direction:rtl';
  v.innerHTML = '<h3>یک نام کاربری برای پیام‌رسان بسازید</h3><small>دوستانتان با این نام پیدایتان می‌کنند (انگلیسی، عدد و _)</small><input dir="ltr" maxlength="20" placeholder="username" style="padding:12px;border-radius:12px;background:#fff2;color:#fff"><button style="padding:12px;border-radius:12px;background:#229ED9">ثبت</button>';
  v.querySelector('button').onclick = function () { var u = v.querySelector('input').value.trim().toLowerCase(); api('username', { u: u }).then(function () { me.username = u; state.me.username = u; v.remove(); localStorage.setItem('cocoUN', u); syncMyProfileUI(); savePersistentState(); }).catch(function (e) { showToast(e.message); }); };
  document.body.appendChild(v);
}
api('me').then(function (j) {
  me = j;
  return db().then(function (v) {
    var base = state.chats.filter(function (c) { return c.isBot || c.isSaved; });
    state.chats = v && v.chats ? v.chats : base;
    if (v && v.stories) state.stories = v.stories;
    if (v) { Object.assign(state.settings, v.settings || {}); if (v.theme) state.theme = v.theme; if (v.wallpaper) state.wallpaper = v.wallpaper; if (v.me) Object.assign(state.me, v.me); }
    state.me.name = state.me.name && v ? state.me.name : me.name || me.username || 'من'; state.me.username = me.username || '';
    state.me.phone = ''; state.stories = state.stories.filter(function (s) { return s.isMe; });
    document.documentElement.setAttribute('data-theme', state.theme); document.documentElement.setAttribute('data-wallpaper', state.wallpaper);
    syncMyProfileUI(); renderStoriesStrip(); renderChatList(); if (window.innerWidth < 1180) closeMobileChat();
    if (!me.username && localStorage.getItem('cocoUN')) api('username', { u: localStorage.getItem('cocoUN') }).then(function () { me.username = state.me.username = localStorage.getItem('cocoUN'); syncMyProfileUI(); }).catch(function () { username(); });
    else if (!me.username) username(); else localStorage.setItem('cocoUN', me.username);
    api('contacts').then(function (r) { r.items.forEach(function (u) { byPeer(u.id, u.username); }); renderChatList(); savePersistentState(); }).catch(function () { });
    pill('tg-home', '✦ هوش مصنوعی', 'bottom:86px;left:14px', function () { parent.postMessage('coco-home', location.origin); });

    poll(); setInterval(poll, 1200);
  });
}).catch(fail);
})();
