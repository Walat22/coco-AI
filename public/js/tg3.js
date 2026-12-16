// اتصال رابط کاربری جدید پیام‌رسان به سرور (ظاهر دست‌نخورده)
(function () {
var me, busy, ticks = 0, shownErr = 0, orig = { send: sendTextMessage, sel: selectChat, entity: submitCreateEntity, priv: cyclePrivacySetting, img: handleChatImageSelected };
function api(u, b) { return fetch('/api/msgr/' + u, { method: b ? 'POST' : 'GET', credentials: 'same-origin', headers: b ? { 'Content-Type': 'application/json' } : {}, body: b && JSON.stringify(b) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'خطا ' + r.status); return j; }); }); }
function fail(e) { if (!shownErr++ % 5) showToast('⚠ ' + e.message); }
function db(v) { return new Promise(function (ok, no) { var o = indexedDB.open('cocoui' + me.id, 1); o.onupgradeneeded = function () { o.result.createObjectStore('s'); }; o.onerror = no; o.onsuccess = function () { var t = o.result.transaction('s', 'readwrite'), q = v ? t.objectStore('s').put(v, 1) : t.objectStore('s').get(1); t.oncomplete = function () { o.result.close(); ok(q.result); }; t.onerror = no; }; }); }
window.savePersistentState = function () { if (!me) return; return db({ me: state.me, theme: state.theme, wallpaper: state.wallpaper, settings: state.settings, chats: state.chats }).catch(fail); };
function cur() { return state.chats.filter(function (c) { return c.id === state.activeChatId; })[0]; }
function visible() { return !document.hidden && !(window.frameElement && frameElement.style.display === 'none'); }
function grad(i) { return 'linear-gradient(135deg,hsl(' + (i * 67 % 360) + ',70%,55%),hsl(' + (i * 67 % 360 + 40) + ',70%,40%))'; }
function mk(id, name) { return { id: 'u' + id, type: 'private', title: name, username: name, peer: id, bio: '', online: false, lastSeen: 'آخرین بازدید به‌تازگی', pinned: false, muted: false, unreadCount: 0, gradient: grad(id), pinnedMessageId: null, messages: [] }; }
function byPeer(id, name) { var c = state.chats.filter(function (x) { return x.peer === id; })[0]; if (!c) { c = mk(id, name || 'کاربر'); state.chats.unshift(c); api('contacts', { peer: id }).catch(function () { }); } return c; }
function bot() { return state.chats.filter(function (c) { return c.isBot; })[0]; }
function line(m) { m.time = getCurrentTimeStr(); m.reactions = []; return m; }
function receive(x) {
  var b = x.body || {};
  if (b.kind === 'read') { var r = byPeer(x.src, x.username); r.messages.forEach(function (m) { if (m.sender === 'out' && b.ids.indexOf(m.id) >= 0) m.read = true; }); return; }
  if (/^(call|answer|end|ctl)$/.test(b.kind)) return signal(x, b);
  if (b.kind || b.g) return;
  var c = x.dev && b.sup && !me.admin ? bot() : byPeer(x.src, x.username);
  if (!c || c.messages.some(function (m) { return m.cid === b.cid; })) return;
  var seen = state.activeChatId === c.id && visible();
  c.messages.push(line({ id: 'm_' + Date.now() + Math.random().toString(36).slice(2, 5), cid: b.cid, sender: 'in', text: b.text || '', type: b.img ? 'image' : undefined, imageUrl: b.img, read: seen, replyTo: b.replyTo ? { author: c.title, text: b.replyTo } : null }));
  if (!seen) { c.unreadCount = (c.unreadCount || 0) + 1; notice(c.title, b.text || 'تصویر'); }
  try { SoundEngine.playSend(); } catch (e) { }
}
function notice(t, b) { if (!document.hidden) return; if (window.CocoCall) CocoCall.notify(t, b); else if (window.Notification && Notification.permission === 'granted') new Notification(t, { body: b }); }
function poll() {
  if (busy || !me || (!visible() && ++ticks % 2)) return; busy = true;
  var dev = 'ui-' + me.id + '-device';
  api('inbox?device_id=' + dev + '&on=' + (visible() ? 1 : 0)).then(function (j) {
    var items = j.items || []; if (!items.length) return;
    items.forEach(receive); renderChatList(); if (cur()) renderMessages();
    return savePersistentState().then(function () { return api('ack', { ids: items.map(function (x) { return x.id; }), device_id: dev }); });
  }).catch(fail).then(function () { busy = false; });
}
window.sendTextMessage = function (text) {
  var c = cur(); if (!c) return;
  if (c.isBot) { orig.send(text); if (c.botStarted) api('report', { text: text }).catch(fail); return; }
  if (!c.peer) return orig.send(text);
  var m = line({ id: 'm_' + Date.now(), sender: 'out', text: text, read: false, replyTo: state.replyingTo ? Object.assign({}, state.replyingTo) : null });
  api('send', { to: c.peer, body: { cid: m.id, text: text, replyTo: m.replyTo && m.replyTo.text } }).then(function () {
    c.messages.push(m); var i = document.getElementById('messageInput'); i.value = ''; i.style.height = 'auto'; handleComposerInput(); cancelReply(); renderChatList(); renderMessages(); savePersistentState();
  }).catch(function (e) { showToast('⚠ ' + e.message); });
};
window.selectChat = function (id) {
  var c = state.chats.filter(function (x) { return x.id === id; })[0], ids = [];
  if (c && c.peer) { ids = c.messages.filter(function (m) { return m.sender === 'in' && m.cid && !m.rs; }).map(function (m) { m.rs = 1; return m.cid; }); }
  orig.sel(id); var h = document.getElementById('tg-home'); if (h) h.style.display = 'none';
  if (!c || !c.peer) return;
  if (ids.length) api('send', { to: c.peer, body: { kind: 'read', ids: ids } }).catch(function () { });
  api('peer/' + c.peer).then(function (u) {
    var mins = u.seen ? (Date.now() - new Date(u.seen)) / 6e4 : 0;
    c.online = !!u.online; c.lastSeen = u.online ? 'آنلاین' : !u.seen || mins < 60 ? 'آخرین بازدید به‌تازگی' : 'آخرین بازدید ' + new Date(u.seen).toLocaleString('fa-IR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    if (state.activeChatId === id) renderActiveChatHeader();
  }).catch(function () { });
};
var close0 = closeMobileChat; window.closeMobileChat = function () { close0(); var h = document.getElementById('tg-home'); if (h) h.style.display = ''; };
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
    var d = cv.toDataURL('image/jpeg', .75), m = line({ id: 'm_' + Date.now(), sender: 'out', type: 'image', imageUrl: d, text: '', read: false });
    api('send', { to: c.peer, body: { cid: m.id, img: d } }).then(function () { c.messages.push(m); renderChatList(); renderMessages(); savePersistentState(); }).catch(function (er) { showToast('⚠ ' + er.message); });
  }; im.src = URL.createObjectURL(f);
};

// ===== تماس صوتی و تصویری =====
var ICE = [{ urls: 'stun:stun.l.google.com:19302' }], ringer, call = null;
function loadIce() { return api('ice').then(function (j) { ICE = j.servers; }).catch(function () { }); }
function active() { return cur(); }
function isBot(c) { return !!c.isBot; }
function peerOf(c) { return c.peer ? Promise.resolve(c.peer) : Promise.reject(new Error('این گفتگو تماس‌پذیر نیست')); }
function show() { parent.postMessage('coco-show', location.origin); }
function ring(on) {
  if (ringer) { clearInterval(ringer.t); if (ringer.a) ringer.a.close(); if (ringer.au) ringer.au.pause(); ringer = null; }
  if (on && localStorage.getItem('tgring')) { var au = new Audio(localStorage.getItem('tgring')); au.loop = true; au.play().catch(function () { }); ringer = { t: 0, a: null, au: au }; return; }
  if (window.CocoCall && CocoCall.ring) return CocoCall.ring(on);
  if (!on || !AC) return;
  var a = new AC(), n = 0, notes = [880, 988, 880, 988, 1047, 988];
  var one = function () { var o = a.createOscillator(), g = a.createGain(); o.type = 'square'; o.frequency.value = notes[n++ % notes.length]; g.gain.value = .15; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + .18); };
  ringer = { a: a, t: setInterval(one, 260) };
}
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
  el('tg-btns').innerHTML = (ringing ? b('yes', '📞 پاسخ', 'yes') : b('mic', '🎤 میکروفن') + b('cam', '📹 تصویر') + b('ear', '📱 گوشی') + b('spk', '🔊 اسپیکر') + (call.own ? b('noa', '🔇 بستن صدای اعضا') + b('nov', '🚫 بستن تصویر اعضا') : '')) + b('end', 'قطع', 'no');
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
  else if (a === 'ear' || a === 'spk') { if (window.CocoCall) { CocoCall.speaker(a === 'spk'); [].forEach.call(el('tg-btns').querySelectorAll('[data-a=ear],[data-a=spk]'), function (x) { x.classList.toggle('sel', x === t); }); } else alert('انتخاب خروجی صدا فقط در برنامه اندروید ممکن است'); }
  else if (a === 'noa' || a === 'nov') { all({ kind: 'ctl', ban: a === 'noa' ? 'audio' : 'video' }); t.textContent = 'انجام شد ✓'; }
}
function media0() {
  var c = call;
  return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: c.video ? { facingMode: 'user', width: { ideal: 640 } } : false }).then(function (s) {
    if (call !== c) { s.getTracks().forEach(function (t) { t.stop(); }); throw new Error('تماس قطع شد'); }
    c.st = s; var v = el('tg-me'); v.srcObject = s; v.style.display = c.video ? 'block' : 'none';
    if (window.CocoCall) CocoCall.speaker(false);
  });
}
function peer(id) {
  var c = call, pc = c.pcs[id] = new RTCPeerConnection({ iceServers: ICE });
  pc.ontrack = function (e) {
    var v = el('tg-v' + id); if (!v) { v = document.createElement('video'); v.id = 'tg-v' + id; v.autoplay = true; v.setAttribute('playsinline', ''); el('tg-vids').appendChild(v); v.srcObject = new MediaStream(); }
    v.srcObject.addTrack(e.track); v.play().catch(function () { });
  };
  pc.onconnectionstatechange = function () { if (call === c && pc.connectionState === 'failed') { alert('اتصال تماس برقرار نشد؛ برای این شبکه سرور TURN لازم است'); hang(true); }
    if (call === c && pc.connectionState === 'connected') { c.up = 1; beep(); el('tg-me').classList.add('mini'); el('tg-call').querySelector('small').textContent = 'متصل'; } };
  return pc;
}
function finish(pc, to, kind, make) {
  var c = call;
  return make.call(pc).then(function (d) { return pc.setLocalDescription(d); }).then(function () { return new Promise(function (ok) { if (pc.iceGatheringState === 'complete') return ok(); pc.onicegatheringstatechange = function () { if (pc.iceGatheringState === 'complete') ok(); }; setTimeout(ok, 4500); }); }).then(function () { if (call === c) return sig(to, { kind: kind, video: c.video, g: c.g, sdp: pc.localDescription.sdp }); });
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
  call = { id: me.id + '-' + Date.now(), video: !!video, pcs: {}, name: c.title }; screen('در حال زنگ زدن…'); beep(true);
  var mine = call; setTimeout(function () { if (call === mine && !mine.up) { alert('پاسخی داده نشد'); hang(true); } }, 45000);
  var who = c.gid ? api('group/' + c.gid).then(function (g) { if (g.ch && !g.own) throw new Error('فقط مالک کانال می‌تواند تماس بگیرد'); call.own = g.own; call.g = { id: c.gid, name: g.name, owner: g.owner }; screen('در حال زنگ زدن…'); return g.members.map(function (m) { return m.id; }).filter(function (i) { return i !== me.id; }).slice(0, 5); }) : peerOf(c).then(function (p) { return [p]; });
  who.then(function (ids) { return media0().then(function () { return Promise.all(ids.map(offer)); }); }).catch(bad);
}
function accept() {
  var c = call; beep(); screen('در حال اتصال…');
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
  Object.keys(c.pcs).forEach(drop); call = null; beep();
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
    show(); screen(b.video ? 'تماس تصویری ورودی' : 'تماس صوتی ورودی', true); beep(true);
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

var st = document.createElement('style');
st.textContent = '@keyframes pop{from{opacity:0;transform:translateY(16px) scale(.85)}}'+'#tg-call{position:fixed;inset:0;z-index:250;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding:20px;color:#fff;direction:rtl;background:linear-gradient(135deg,#1e1b4b,#6d28d9,#0e7490,#1e1b4b);background-size:300% 300%;animation:flow 8s ease infinite}@keyframes flow{50%{background-position:100% 100%}}#tg-call>b,#tg-call>small,#tg-btns{position:relative;z-index:3;text-shadow:0 1px 4px #000}#tg-call>b{font-size:24px}#tg-vids{position:absolute;inset:0;display:flex;flex-wrap:wrap}#tg-vids video{flex:1 1 45%;min-width:0;height:100%;max-height:100%;object-fit:cover}#tg-call #tg-me{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;z-index:1;transition:width .5s,height .5s,left .15s,top .15s,border-radius .5s}#tg-call #tg-me.mini{left:14px;top:14px;width:100px;height:140px;border-radius:16px;z-index:2}#tg-btns{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:16px}#tg-btns button{padding:12px 16px;border-radius:30px;background:#ffffff2e;color:#fff;animation:pop .3s}#tg-btns .sel{background:#fff;color:#111}#tg-btns .yes{background:#22c55e}#tg-btns .no{background:#ef4444}';;
document.head.appendChild(st);
window.startCall = function (t) { loadIce().then(function () { start(t === 'video'); }); };
loadIce();

window.cocoSupport = function () { var b = bot(); if (b) selectChat(b.id); };
function pill(id, text, css, fn) { var b = document.createElement('button'); b.id = id; b.textContent = text; b.style.cssText = 'position:fixed;z-index:60;padding:8px 14px;border-radius:20px;background:rgba(34,158,217,.9);color:#fff;font-size:12px;' + css; b.onclick = fn; document.body.appendChild(b); }
function username() {
  var v = document.createElement('div'); v.style.cssText = 'position:fixed;inset:0;z-index:300;background:#17212b;color:#fff;display:flex;flex-direction:column;justify-content:center;gap:12px;padding:28px;direction:rtl';
  v.innerHTML = '<h3>یک نام کاربری برای پیام‌رسان بسازید</h3><small>دوستانتان با این نام پیدایتان می‌کنند (انگلیسی، عدد و _)</small><input dir="ltr" maxlength="20" placeholder="username" style="padding:12px;border-radius:12px;background:#fff2;color:#fff"><button style="padding:12px;border-radius:12px;background:#229ED9">ثبت</button>';
  v.querySelector('button').onclick = function () { var u = v.querySelector('input').value.trim().toLowerCase(); api('username', { u: u }).then(function () { me.username = u; state.me.username = u; v.remove(); syncMyProfileUI(); savePersistentState(); }).catch(function (e) { showToast(e.message); }); };
  document.body.appendChild(v);
}
api('me').then(function (j) {
  me = j;
  return db().then(function (v) {
    var base = state.chats.filter(function (c) { return c.isBot || c.isSaved; });
    state.chats = v && v.chats ? v.chats : base;
    if (v) { Object.assign(state.settings, v.settings || {}); if (v.theme) state.theme = v.theme; if (v.wallpaper) state.wallpaper = v.wallpaper; if (v.me) Object.assign(state.me, v.me); }
    state.me.name = state.me.name && v ? state.me.name : me.name || me.username || 'من'; state.me.username = me.username || '';
    state.me.phone = ''; state.stories = state.stories.filter(function (s) { return s.isMe; });
    document.documentElement.setAttribute('data-theme', state.theme); document.documentElement.setAttribute('data-wallpaper', state.wallpaper);
    syncMyProfileUI(); renderStoriesStrip(); renderChatList(); if (window.innerWidth < 1180) closeMobileChat();
    if (!me.username) username();
    api('contacts').then(function (r) { r.items.forEach(function (u) { byPeer(u.id, u.username); }); renderChatList(); savePersistentState(); }).catch(function () { });
    pill('tg-home', '✦ هوش مصنوعی', 'bottom:86px;left:14px', function () { parent.postMessage('coco-home', location.origin); });
    if (me.admin) pill('tg-adm', '🛡 پنل', 'bottom:86px;left:130px', function () { parent.location.href = '/developer-panel.html'; });
    poll(); setInterval(poll, 3000);
  });
}).catch(fail);
})();
