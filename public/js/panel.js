(function () {
var A = '/api/admin', $ = function (i) { return document.getElementById(i); };
function call(u, m, b) { return fetch(u, { method: m || 'GET', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: b && JSON.stringify(b) }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || r.status); return j; }); }); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function btn(a, id, t, c) { return '<button data-a="' + a + '" data-id="' + id + '" style="margin:3px;padding:6px 12px;border-radius:10px;background:' + (c || '#334155') + ';color:#fff">' + t + '</button>'; }
function users(list, wrap) {
  return '<div style="display:grid;gap:10px;padding:8px">' + list.map(function (u) {
    var b = u.status === 'blocked';
    return '<div style="background:#1e293b;color:#fff;border-radius:14px;padding:12px"><b>' + esc(u.name || u.email) + '</b> <small dir="ltr">' + esc(u.email) + ' · @' + esc(u.username || '-') + '</small><br>' + btn('st', u.id + (b ? ':active' : ':blocked'), b ? 'رفع مسدودی حساب' : 'مسدود کردن حساب', b ? '#16a34a' : '#dc2626') + (wrap === 'm' ? btn('lim', u.id + ':msg', 'محدود کردن پیام‌رسان') + btn('lim', u.id + ':ai', 'محدود کردن هوش مصنوعی') + btn('lim', u.id + ':', 'رفع محدودیت') : '') + '</div>';
  }).join('') + '</div>';
}
function load() {
  call(A + '/users').then(function (j) { $('ai-content-users').innerHTML = users(j.users, 'a'); $('msg-content-users').innerHTML = users(j.users, 'm'); }).catch(function (e) { $('ai-content-users').textContent = e.message; });
  call('/api/msgr/reports').then(function (j) { $('msg-content-messages').innerHTML = '<div style="display:grid;gap:10px;padding:8px">' + (j.items.map(function (r) { return '<div style="background:#1e293b;color:#fff;border-radius:14px;padding:12px"><b dir="ltr">@' + esc(r.username || r.src) + '</b><p>' + esc(r.text) + '</p>' + btn('lim', (r.about || r.src) + ':msg', 'محدود کردن پیام‌رسان') + '</div>'; }).join('') || '<p style="padding:20px;color:#94a3b8">گزارشی ثبت نشده</p>') + '</div>'; }).catch(function () { });
  call(A + '/stats').then(function (s) { var p = document.querySelectorAll('#page-overview p'); [].forEach.call(p, function (e) { if (e.textContent.trim() === '0') e.textContent = ({ 0: s.users, 1: s.usage_today, 2: s.users, 3: s.chats })[[].indexOf.call(document.querySelectorAll('#page-overview p'), e) / 2 | 0] || 0; }); }).catch(function () { });
}
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-a]'); if (!b) return; var p = b.dataset.id.split(':');
  var r = b.dataset.a === 'st' ? call(A + '/users/' + p[0] + '/status', 'PUT', { status: p[1] }) : call('/api/msgr/restrict', 'POST', { user: +p[0], sections: p[1] ? [p[1]] : [] });
  r.then(function () { b.textContent = 'انجام شد ✓'; }).catch(function (x) { alert(x.message); });
});
load(); setInterval(load, 20000);
})();
