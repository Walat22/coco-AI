// نگه‌داشتن پیام‌رسان در یک قاب تمام‌صفحه
(function () {
var f;
function frame() { if (!f && ME) { f = document.createElement('iframe'); f.src = '/messenger.html'; f.allow = 'microphone; camera'; f.style.cssText = 'display:none;position:fixed;inset:0;width:100%;height:100%;border:0;z-index:40;background:#17212b'; document.body.appendChild(f); } return f; }
function show(on) { if (frame()) f.style.display = on ? 'block' : 'none'; }
var g = go; var gA = function (m) { return m === 'adm' ? (location.href = '/developer-panel.html', 1) : 0; }; go = function (m) { if (m === 'adm') { location.href = '/developer-panel.html'; return; } if ((m === 'msg' || m === 'sup') && ME) { show(true); if (m === 'sup' && f.contentWindow.cocoSupport) f.contentWindow.cocoSupport(); return; } show(false); return g(m); };
window.addEventListener('message', function (e) { if (e.origin !== location.origin) return; if (e.data === 'coco-home') go('home'); if (e.data === 'coco-show') show(true); });
window.addEventListener('popstate', function () { show(false); });
document.addEventListener('click', function (e) {
  if (e.target.closest('[data-do="msup"]')) go('sup');
  if (e.target.closest('[data-do="mrep"]')) api('POST', '/api/msgr/report', { text: 'پاسخ هوش مصنوعی: ' + e.target.closest('.m').querySelector('.t').textContent }).then(function () { toast('گزارش ارسال شد'); });
});
var code = new URLSearchParams(location.search).get('join');
var t = setInterval(function () {
  if (!window.ME) return; clearInterval(t);
  if (!window.__first) { window.__first = 1; setTimeout(function () { go('msg'); }, 400); }
  setTimeout(function () { frame(); if (code) { go('msg'); setTimeout(function () { f.contentWindow.cocoJoin && f.contentWindow.cocoJoin(code); }, 4000); } }, code ? 0 : 6000);
}, 1000);
})();
