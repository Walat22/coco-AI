/* Service Worker کوکو: دریافت اعلان Push حتی وقتی برنامه بسته است */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data.json(); } catch (x) { d = { title: 'کوکو', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'کوکو', { body: d.body || '', icon: '/icon-192.png', badge: '/icon-192.png', lang: 'fa', dir: 'rtl', data: { url: d.url || '/' } }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var u = (e.notification.data && e.notification.data.url) || '/';
  try { var parsed = new URL(u, self.location.origin); if (parsed.origin !== self.location.origin) u = '/'; else u = parsed.pathname + parsed.search + parsed.hash; } catch (x) { u = '/'; }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (l) {
    for (var i = 0; i < l.length; i++) { if ('focus' in l[i]) { var c = l[i]; return ('navigate' in c ? c.navigate(u) : Promise.resolve(c)).then(function (x) { return x.focus(); }); } }
    return self.clients.openWindow(u);
  }));
});
