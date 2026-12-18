// نگه‌داشتن پیام‌رسان در یک قاب تمام‌صفحه
(function () {
var f; document.addEventListener('pointerdown', function () { window.__touched = 1; }, true);
function frame() { if (!f && ME) { f = document.createElement('iframe'); f.src = '/messenger.html'; f.allow = 'microphone; camera'; f.style.cssText = 'background:#17212b;display:none;position:fixed;inset:0;width:100%;height:100%;border:0;z-index:40;background:#17212b'; document.body.appendChild(f); } return f; }
function show(on) { if (frame()) f.style.display = on ? 'block' : 'none'; }
var g = go; var gA = function (m) { return m === 'adm' ? (location.href = '/developer-panel.html', 1) : 0; }; go = function (m) { if (m === 'adm') { location.href = '/developer-panel.html'; return; } if ((m === 'msg' || m === 'sup') && ME) { show(true); if (m === 'sup' && f.contentWindow.cocoSupport) f.contentWindow.cocoSupport(); return; } show(false); return g(m); };
window.addEventListener('message', function (e) { if (e.origin !== location.origin) return; if (e.data === 'coco-home') go('home'); if (e.data === 'coco-show') show(true); });
window.addEventListener('popstate', function () { show(false); });
document.addEventListener('click', function (e) {
  if (e.target.closest('[data-do="msup"]')) go('sup');
  if (e.target.closest('[data-do="mrep"]')) api('POST', '/api/msgr/report', { text: 'پاسخ هوش مصنوعی: ' + e.target.closest('.m').querySelector('.t').textContent }).then(function () { toast('گزارش ارسال شد'); });
});
var code = new URLSearchParams(location.search).get('join'); if (code) localStorage.setItem('pj', code); code = localStorage.getItem('pj');
var t = setInterval(function () {
  if (!window.ME) return; clearInterval(t);
  if (!window.__first) { window.__first = 1; if (!window.__touched && performance.now() < 12000) setTimeout(function () { if (!window.__touched) go('msg'); }, 300); }
  setTimeout(function () { frame(); if (code) { go('msg'); setTimeout(function () { if (f.contentWindow.cocoJoin) { f.contentWindow.cocoJoin(code); localStorage.removeItem('pj'); } }, 4000); } }, code ? 0 : 6000);
}, 1000);
function aiTheme() {
  fetch('/api/msgr/themes', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
    var t = j.ai; if (!t || !t.id || localStorage.getItem('cocoThemeAi') === t.id) return; localStorage.setItem('cocoThemeAi', t.id);
    var s = document.documentElement.style; if (t.o1) { s.setProperty('--pr', t.o1); s.setProperty('--g1', t.o1); } if (t.o2) s.setProperty('--g2', t.o2);
    document.documentElement.classList.toggle('dark', !!t.dark); document.body.classList.toggle('dark', !!t.dark);
    var b = document.getElementById('cocoThemeBar'); if (!b) { b = document.createElement('div'); b.id = 'cocoThemeBar'; b.style.cssText = 'position:fixed;top:0;left:0;right:0;height:4px;z-index:30;pointer-events:none'; document.body.appendChild(b); } b.style.background = t.bg || t.o1;
  }).catch(function () { });
}
setInterval(function () { if (window.ME) aiTheme(); }, 60000); setTimeout(function () { if (window.ME) aiTheme(); }, 4000);
})();
