// اتصال داشبورد (بدون تغییر طراحی) به داده‌های واقعی
(function () {
var $ = function (i) { return document.getElementById(i); }, users = [];
function api(u, m, b) { return fetch(u, { method: m || 'GET', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: b && JSON.stringify(b) }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || r.status); return j; }); }); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function say(t) { if (window.showToast) showToast(t); else alert(t); }
function b(a, id, t, extra) { return '<button data-a="' + a + '" data-id="' + id + '" class="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium hover:bg-slate-200 active:scale-95 transition ' + (extra || '') + '">' + t + '</button>'; }
function card(u, m) {
  var bl = u.status === 'blocked';
  return '<div class="p-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 ai-user-item msg-user-item" data-name="' + esc(u.name || u.email) + '"><div><div class="text-sm font-bold text-slate-800">' + esc(u.name || u.email) + '</div><div class="text-xs text-slate-500" dir="ltr">' + esc(u.email) + ' · @' + esc(u.username || '-') + '</div></div><div class="flex gap-2 flex-wrap">' + b('st', u.id + ':' + (bl ? 'active' : 'blocked'), bl ? 'رفع مسدودی' : 'مسدود کردن') + (m ? b('lim', u.id + ':msg', 'محدودیت پیام‌رسان') + b('lim', u.id + ':ai', 'محدودیت AI') + b('lim', u.id + ':msg,ai', 'هر دو') + b('lim', u.id + ':', 'رفع محدودیت') : '') + '</div></div>';
}
window.renderAIUsers = function () { $('ai-users-list').innerHTML = users.map(function (u) { return card(u, 1); }).join(''); };
window.renderMsgUsers = function () { $('msg-users-list').innerHTML = users.map(function (u) { return card(u, 1); }).join(''); };
window.renderGlobalUsers = function () { $('global-users-list').innerHTML = users.map(function (u) { return card(u, 1); }).join(''); };
function load() { api('/api/admin/users').then(function (j) { users = j.users; renderAIUsers(); renderMsgUsers(); renderGlobalUsers(); }).catch(function (e) { say(e.message); }); }
// کلیدهای هوش مصنوعی
var provs = [], res = {};
$('tab-ai-users').insertAdjacentHTML('afterend', '<button id="tab-ai-keys" onclick="keysTab()" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 transition-all">کلیدهای AI</button>');
$('sub-ai-users').insertAdjacentHTML('afterend', '<div id="sub-ai-keys" class="hidden bg-white rounded-3xl border border-slate-200/80 overflow-hidden"></div>');
var sw = window.switchSubTab; window.switchSubTab = function (s, t) { $('sub-ai-keys').classList.add('hidden'); sw(s, t); };
window.keysTab = function () { ['sub-ai-settings', 'sub-ai-users'].forEach(function (i) { $(i).classList.add('hidden'); }); $('sub-ai-keys').classList.remove('hidden'); keys(); };
function badge(p) { var r = res[p.id], ok = r ? r.ok : p.status === 'ok'; var t = r ? (r.ok ? 'سالم · ' + r.ms + ' میلی‌ثانیه' : 'خراب: ' + r.err) : p.status === 'ok' ? 'سالم' : p.last_error ? 'خطا: ' + p.last_error : 'بررسی نشده'; return '<span class="text-xs px-2 py-1 rounded-lg ' + (ok ? 'bg-emerald-50 text-emerald-700' : r || p.last_error ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600') + '">' + esc(t) + '</span>'; }
function keys() {
  api('/api/admin/providers').then(function (j) {
    provs = j.providers.slice().sort(function (a, c) { var x = res[a.id], y = res[c.id]; return (y && y.ok ? 1 : 0) - (x && x.ok ? 1 : 0) || (x && y ? x.ms - y.ms : 0); });
    $('sub-ai-keys').innerHTML = '<div class="p-5 border-b border-slate-100 flex items-center justify-between"><h3 class="text-sm font-bold text-slate-800">کلیدهای هوش مصنوعی</h3>' + b('all', '', 'تست همه و رتبه‌بندی', 'bg-indigo-600 text-white') + '</div>' + provs.map(function (p) {
      return '<div class="p-4 sm:px-6 border-b border-slate-100 space-y-2"><div class="flex items-center justify-between gap-2"><b class="text-sm text-slate-800">' + esc(p.name) + '</b>' + badge(p) + '</div><div class="text-xs text-slate-500">' + (p.has_key ? 'کلید ذخیره شده: ••••' + esc(p.key_hint || '') : 'کلیدی ثبت نشده') + '</div><div class="flex gap-2 flex-wrap"><input id="k-' + p.id + '" dir="ltr" placeholder="کلید جدید" class="flex-1 min-w-[160px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs">' + b('key', p.id, 'ذخیره کلید') + b('test', p.id, 'تست سلامت') + b('tog', p.id + ':' + (p.enabled ? 0 : 1), p.enabled ? 'غیرفعال کردن' : 'فعال کردن') + '</div></div>';
    }).join('');
  }).catch(function (e) { say(e.message); });
}
function test(id) { var t = Date.now(); return api('/api/admin/providers/' + id + '/test', 'POST', {}).then(function (r) { res[id] = { ok: r.ok !== false && !r.error, ms: Date.now() - t, err: r.error || '' }; }).catch(function (e) { res[id] = { ok: false, ms: 9e9, err: e.message }; }); }
document.addEventListener('click', function (e) {
  var x = e.target.closest('[data-a]'); if (!x) return; var a = x.dataset.a, p = x.dataset.id.split(':');
  var done = function (m) { say(m || 'انجام شد'); }, bad = function (er) { say(er.message); };
  if (a === 'st') api('/api/admin/users/' + p[0] + '/status', 'PUT', { status: p[1] }).then(function () { done(); load(); }).catch(bad);
  else if (a === 'lim') api('/api/msgr/restrict', 'POST', { user: +p[0], sections: p[1] ? p[1].split(',') : [] }).then(function () { done('اعمال شد'); }).catch(bad);
  else if (a === 'key') { var v = $('k-' + p[0]).value.trim(); if (v) api('/api/admin/providers/' + p[0], 'PUT', { api_key: v }).then(function () { done('کلید ذخیره شد'); keys(); }).catch(bad); }
  else if (a === 'tog') api('/api/admin/providers/' + p[0], 'PUT', { enabled: p[1] === '1' }).then(function () { keys(); }).catch(bad);
  else if (a === 'test') { x.textContent = '…'; test(p[0]).then(keys); }
  else if (a === 'all') { x.textContent = 'در حال تست…'; provs.filter(function (q) { return q.has_key; }).reduce(function (pr, q) { return pr.then(function () { return test(q.id); }); }, Promise.resolve()).then(keys); }
});
// دکمه خانه کنار بازگشت
$('backBtn').insertAdjacentHTML('afterend', '<button id="homeBtn" class="p-2 rounded-xl hover:bg-slate-100 active:scale-95 transition" title="خانه">🏠</button>');
$('homeBtn').onclick = function () { state.history = []; navigateTo('home', 'داشبورد', '', false); };
$('view-messenger-hub').insertAdjacentHTML('beforeend', '<div id="tickets" class="bg-white rounded-3xl border border-slate-200/80 overflow-hidden mt-4"></div>');
function tickets() {
  api('/api/msgr/reports').then(function (j) {
    $('tickets').innerHTML = '<div class="p-5 border-b border-slate-100 text-sm font-bold text-slate-800">پیام‌های پشتیبانی و گزارش‌ها</div>' + (j.items.map(function (r) {
      return '<div class="p-4 sm:px-6 border-b border-slate-100 space-y-2"><div class="text-xs text-slate-500" dir="ltr">@' + esc(r.username || r.src) + '</div><div class="text-sm text-slate-800">' + esc(r.text) + '</div><div class="flex gap-2"><input id="r-' + r.id + '" placeholder="پاسخ شما" class="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs">' + b('ans', r.src + ':' + r.id, 'ارسال پاسخ') + b('lim', (r.about || r.src) + ':msg', 'محدود کردن') + '</div></div>';
    }).join('') || '<div class="p-6 text-sm text-slate-500">پیامی ثبت نشده</div>');
  }).catch(function () { });
}
document.addEventListener('click', function (e) { var x = e.target.closest('[data-a=ans]'); if (!x) return; var p = x.dataset.id.split(':'), v = $('r-' + p[1]).value.trim(); if (v) api('/api/msgr/send', 'POST', { to: +p[0], body: { sup: true, cid: 's' + Date.now(), text: v } }).then(function () { say('پاسخ ارسال شد'); $('r-' + p[1]).value = ''; }).catch(function (er) { say(er.message); }); });
tickets(); setInterval(tickets, 15000);
load(); setInterval(load, 30000);
})();
