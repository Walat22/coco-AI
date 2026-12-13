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
function dmMap(x) {
  var mine=String(x.sender_id)===String(me.id), body=x.body||{};
  return {serverId:x.id,legacyId:x.legacy_mq_id||null,clientId:x.client_id||'',me:mine?1:0,t:body.text||'',img:body.img||'',at:+new Date(x.created_at),delivery:x.read_at?'read':(x.delivered_at||x.status==='delivered'?'delivered':'sent')};
}
function peerFor(id){return String(id)==='0'?Number(me.support_id||0):Number(id);}
function refreshHistory(id){
  var peer=peerFor(id);if(!peer)return Promise.resolve();
  return api('GET','/api/msgr/history/'+peer+'?limit=100').then(function(j){
    var c=chat(id,S.c[id]&&S.c[id].n||(id==='0'?'پشتیبانی کوکو':'کاربر '+peer));
    var remote=(j.messages||[]).map(dmMap).filter(function(m){return m.at>(c.cut||0)&&!(c.gone||{})[m.serverId];}),known={};remote.forEach(function(m){known[String(m.serverId)]=1;if(m.legacyId)known[String(m.legacyId)]=1;});var keep=(c.m||[]).filter(function(m){return !m.serverId||!known[String(m.serverId)];});c.m=keep.concat(remote).sort(function(a,b){return a.at-b.at;});c.hasMore=!!j.has_more;c.nextBefore=j.next_before||null;c.u=0;
    return api('GET','/api/msgr/status/'+peer).then(function(st){var by={};(st.items||[]).forEach(function(x){by[String(x.id)]=x;});c.m.forEach(function(m){var z=by[String(m.serverId)];if(z)m.delivery=z.read_at?'read':(z.delivered_at?'delivered':'sent');});}).catch(function(){}).then(save);
  });
}
var olderBusy=false;
function loadOlder(){
 if(olderBusy||cur===null)return;var c=S.c[cur],peer=peerFor(cur);if(!c||!c.hasMore||!c.nextBefore||!peer)return;
 olderBusy=true;var pane=$('mxm'),height=pane?pane.scrollHeight:0,top=pane?pane.scrollTop:0;
 api('GET','/api/msgr/history/'+peer+'?limit=100&before_id='+encodeURIComponent(c.nextBefore)).then(function(j){c.m=(j.messages||[]).map(dmMap).concat(c.m);c.hasMore=!!j.has_more;c.nextBefore=j.next_before||null;return save().then(draw).then(function(){var p=$('mxm');if(p)p.scrollTop=p.scrollHeight-height+top;});}).catch(fail).then(function(){olderBusy=false;});
}
box.addEventListener('scroll',function(e){if(e.target&&e.target.id==='mxm'&&e.target.scrollTop<35)loadOlder();},true);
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
  if(!me||!S||busy||!window.ME||ME.id!==me.id)return Promise.resolve();
  busy=true;
  return api('GET','/api/msgr/threads').then(function(j){
    (j.items||[]).forEach(function(x){
      var id=String(me.admin?x.peer_id:(Number(x.peer_id)===Number(me.support_id)?0:x.peer_id));
      var c=chat(id,x.username||(id==='0'?'پشتیبانی کوکو':'کاربر '+x.peer_id));c.v=x.verified;c.on=x.online;c.u=Number(x.unread||0);if(id==='0')c.sup=1;
      if(x.body&&!c.m.some(function(m){return String(m.serverId||'')===String(x.last_id)||(x.legacy_mq_id&&String(m.serverId||'')===String(x.legacy_mq_id));})){c.m.push(dmMap({id:x.last_id,legacy_mq_id:x.legacy_mq_id,sender_id:x.last_sender_id,recipient_id:String(x.last_sender_id)===String(me.id)?x.peer_id:me.id,body:x.body,created_at:x.created_at,status:'sent'}));}
    });
    return api('GET','/api/msgr/pending').then(function(p){(p.items||[]).sort(function(a,b){return Number(a.id)-Number(b.id);}).forEach(function(x){var id=String(me.admin?x.sender_id:(Number(x.sender_id)===Number(me.support_id)?0:x.sender_id)),c=chat(id,id==='0'?'پشتیبانی کوکو':'کاربر '+x.sender_id);if(!c.m.some(function(m){return String(m.serverId)===String(x.id)||(x.legacy_mq_id&&String(m.serverId)===String(x.legacy_mq_id));})){c.m.push(dmMap(x));}});});
  }).then(function(){if(box.className==='on'&&cur!==null&&peerFor(cur)){var id=cur;return api('GET','/api/msgr/peer/'+peerFor(id)).then(function(u){S.c[id].p=u;return refreshHistory(id);});}return save();}).then(function(){pollErrorShown=false;draw();}).catch(function(e){if(!pollErrorShown){toast('همگام‌سازی پیام‌ها ناموفق بود: '+(e.message||'خطای ارتباط'));pollErrorShown=true;}}).then(function(){busy=false;});
}
var flt = 'all', query = '', emo = false;
var P = { back: 'M9 5l7 7-7 7', chat: 'M4 5h16v11H10l-6 4z', user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-8 16-8 16 0', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', flag: 'M5 21V4h13l-3 4 3 4H5', pen: 'M4 20l4-1L20 7l-3-3L5 16z', send: 'M20 12L4 4l3 8-3 8zM7 12h13', clip: 'M19 11l-8 8a5 5 0 01-7-7l9-9a3 3 0 015 5l-9 9a1 1 0 01-2-2l8-8', smile: 'M12 21a9 9 0 100-18 9 9 0 000 18zM8 14q4 4 8 0M9 9v1M15 9v1', more: 'M12 5v1M12 12v1M12 19v1', menu: 'M4 6h16M4 12h16M4 18h16' };
function ic(n) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + P[n] + '"/></svg>'; }
function btn(a, t, v, c) { return '<button data-mx="' + a + '" data-v="' + (v == null ? '' : v) + '" class="' + (c || '') + '">' + t + '</button>'; }
function name(id) { var c = S.c[id]; return esc(c.n) + (+id === 0 || c.v ? TICK : ''); }
function hm(t) { return new Date(t).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }); }
function day(t) { return new Date(t).toLocaleDateString('fa-IR', { month: 'long', day: 'numeric' }); }
function av(id) { return '<span class="av' + (S.c[id] && S.c[id].on ? ' on' : '') + '" style="background:hsl(' + (id * 67 + 260) % 360 + ',60%,52%)">' + (+id === 0 ? ic('chat') : esc(S.c[id].n.charAt(0).toUpperCase())) + '</span>'; }
function item(a, v, pic, title, sub, side) { return btn(a, pic + '<span class="tx"><b>' + title + '</b><small>' + sub + '</small></span>' + (side || ''), v, 'row'); }
function head(title, left, right) { return '<div class="mh">' + left + '<span class="ti">' + title + '</span>' + (right || '') + '</div>'; }
function filter() { var q = query.toLowerCase(); [].forEach.call(box.querySelectorAll('.ml .row'), function (r) { r.style.display = r.textContent.toLowerCase().indexOf(q) < 0 ? 'none' : ''; }); }
function home() {
  var ids = Object.keys(S.c).filter(function (id) { return !(me.admin && +id === 0); }).sort(function (a, b) { return (S.c[b].pin || 0) - (S.c[a].pin || 0) || last(b) - last(a); }), body;
  if (tab === 'chat') body = ids.filter(function (id) { return flt === 'all' || (flt === 'new' ? S.c[id].u : S.c[id].sup); }).map(function (id) { var c = S.c[id], m = c.m[c.m.length - 1]; return item('open', id, av(id), name(id), esc(m ? (m.me ? 'شما: ' : '') + (m.t || '🖼 عکس') : 'برای شروع گفتگو بزنید'), '<span class="sd">' + (m ? hm(m.at) : '') + (c.u ? '<i>' + (+c.u).toLocaleString('fa-IR') + '</i>' : '') + '</span>'); }).join('') || '<p>گفتگویی نیست</p>';
  else if (tab === 'people') body = item('new', '', '<span class="av">' + ic('pen') + '</span>', 'افزودن مخاطب', 'با نام کاربری پیدا کنید') + item('invite', '', '<span class="av">' + ic('user') + '</span>', 'دعوت دوستان', 'کپی متن دعوت') + ids.filter(function (id) { return +id; }).map(function (id) { return item('open', id, av(id), name(id), '@' + esc(S.c[id].n)); }).join('');
  else if (tab === 'set') body = '<div class="mx-set-profile">' + av(me.id) + '<span><b>' + esc(me.name || me.username) + '</b><small dir="ltr">@' + esc(me.username) + '</small></span>' + btn('copyme', 'کپی') + '</div>' + [['sProfile', 'user', 'ویرایش پروفایل', 'درباره من'], ['sUser', 'pen', 'نام کاربری', '@' + esc(me.username)], ['sPrivacy', 'gear', 'حریم خصوصی', 'آخرین بازدید و آنلاین بودن'], ['sNotif', 'flag', 'اعلان‌ها', 'اجازه اعلان دستگاه'], ['sLook', 'smile', 'ظاهر گفتگو', 'رنگ و اندازه متن'], ['wipe', 'menu', 'داده‌ها', 'پاک کردن حافظه موقت']].map(function (x) { return item(x[0], '', '<span class="av">' + ic(x[1]) + '</span>', x[2], x[3]); }).join('') + (me.admin ? '' : item('open', 0, av(0), 'ارتباط با پشتیبانی', 'مشکلات و درخواست تیک آبی'));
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
  var h = head(btn('profile', av(cur) + '<span class="tx"><b>' + name(cur) + '</b><small>' + (+cur === 0 ? 'ربات پشتیبانی' : seen(c.p)) + '</small></span>', '', 'who'), btn('back', ic('back')), btn('more', ic('more'))) + '<div class="msgs" id="mxm">';
  c.m.forEach(function (m, i) {
    var d = day(m.at); if (d !== prev) h += '<div class="dy">' + (prev = d) + '</div>';
    h += '<div class="b' + (m.me ? ' me' : '') + '" data-mx="msg" data-v="' + i + '">' + (m.img ? '<button type="button" class="mx-photo" data-mx="photo" data-v="' + i + '" aria-label="نمایش تمام صفحه تصویر"><img src="' + esc(m.img) + '" alt="تصویر ارسال‌شده"></button>' : '') + esc(m.t || '') + '<small>' + hm(m.at) + (m.me ? (m.delivery === 'read' ? ' <em>✓✓</em>' : m.delivery === 'delivered' ? ' ✓✓' : ' ✓') : '') + '</small></div>';
    if (m.kb && i === c.m.length - 1) h += '<div class="kbd">' + BOT.map(function (b) { return btn('bot', b[1], b[0]); }).join('') + '</div>';
  });
  h += '</div>';
  if (+cur === 0 && !c.started) return h + '<div class="mf">' + btn('start', 'شروع', '', 'go') + '</div>';
  if (reply) h += '<div class="rp"><span>↩ ' + esc(reply.slice(0, 60)) + '</span>' + btn('noreply', '✕') + '</div>';
  if (emo) h += '<div class="em">' + '😀 😂 🥰 😍 😎 🤔 😢 😡 👍 👎 🙏 👏 🔥 ❤️ 🎉 🌹'.split(' ').map(function (x) { return btn('put', x, x); }).join('') + '</div>';
  return h + '<div class="mf">' + btn('emo', ic('smile')) + '<textarea id="mxi" rows="1" placeholder="پیام…"></textarea>' + (+cur === 0 ? btn('menu', ic('menu')) : btn('img', ic('clip'))) + btn('send', ic('send'), '', 'snd') + '</div>';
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
  var c = cur === null ? null : S.c[cur];
  if (a === 'profile') { var u = c.p || {}; sheet('<div class="pf">' + av(cur) + '<b>' + name(cur) + '</b><small>' + (+cur ? seen(c.p) : 'پشتیبانی رسمی') + '</small>' + (u.username ? '<small dir="ltr">@' + esc(u.username) + '</small>' : '') + '<p>' + esc(u.bio || '') + '</p></div>' + (u.username ? btn('copyu', 'کپی نام کاربری', u.username) : '') + btn('pin', c.pin ? 'برداشتن سنجاق' : 'سنجاق گفتگو')); }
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
  else if (a === 'more') sheet((+cur ? btn('repu', 'گزارش کاربر') : '') + btn('clear', 'پاک کردن تاریخچه') + (me.admin && +cur ? btn('verify', 'اعطای تیک آبی') + btn('limit', 'محدودیت دسترسی', cur) : ''));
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
function send(text, img) {
  var id = cur, sup = +id === 0, c = S.c[id];
  if (sending) return;
  if (sup && me.admin) return toast('پیام کاربران در گفتگوهای جداگانه می‌آید');
  var t = (reply ? '↩ ' + reply.slice(0, 60) + '\n' : '') + text;
  if (!t.trim() && !img) return;
  sending = true;
  var button = box.querySelector('.mf .snd');
  if (button) { button.classList.add('sending'); button.setAttribute('aria-busy', 'true'); }
  var clientId=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():('coco-'+Date.now()+'-'+Math.random().toString(36).slice(2));
  api('POST', '/api/msgr/send', { to: sup ? 0 : +id, text: sup && c.topic ? '[' + c.topic + ']\n' + t : t, img: img, client_id: clientId }).then(function (result) {
    add(id, { me: 1, serverId: result.message_id, clientId:clientId, t: t, img: img, at:+new Date(result.created_at||Date.now()), delivery: 'sent' });
    reply = ''; c.topic = ''; var i = $('mxi'); if (i && !img) i.value = '';
    return save().then(draw).then(function(){refreshHistory(id).then(draw).catch(function(){});});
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
  else if (a === 'new') sheet('<input id="mxf" dir="ltr" placeholder="@username">' + btn('find', 'شروع گفتگو', '', 'pri'));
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
}, 20000);
// پس از بازگشت از پس‌زمینه، دریافت صف فوراً از سر گرفته می‌شود.
document.addEventListener('visibilitychange', function () { if (!document.hidden && window.ME) { if (me && me.id === ME.id) poll(); else load().then(poll).catch(function () {}); } });
window.addEventListener('online', function () { if (window.ME && me && me.id === ME.id) poll(); });
})();
