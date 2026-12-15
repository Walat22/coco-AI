window.cocoPush = function () {
  var C = window.Capacitor || (window.parent && window.parent.Capacitor), P = C && C.Plugins && C.Plugins.PushNotifications;
  if (!P || (C.isNativePlatform && !C.isNativePlatform())) return;
  P.addListener('registration', function (t) { fetch('/api/msgr/fcm', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: t.value }) }); });
  P.requestPermissions().then(function (r) { if (r.receive === 'granted') P.register(); }).catch(function () { });
};
// پل اپ اندروید (Capacitor) به همان رابط CocoCall که کد پیام‌رسان استفاده می‌کند
(function () {
  if (window.CocoCall) return;
  var C = window.Capacitor || (window.parent && window.parent.Capacitor);
  if (!C || !C.nativePromise || (C.isNativePlatform && !C.isNativePlatform())) return;
  function n(m, o) { return C.nativePromise('CocoAudio', m, o || {}).catch(function () { }); }
  window.CocoCall = {
    speaker: function (on) { n('speaker', { on: !!on }); }, bluetooth: function () { n('bluetooth'); }, auto: function () { n('auto'); },
    end: function () { n('end'); }, ring: function (on) { n('ring', { on: !!on }); }, notify: function (t, b) { n('notify', { title: t, text: b }); }
  };
})();
