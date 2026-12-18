// اتصال پنل توسعه‌دهندگان (طراحی دست‌نخورده) به داده‌های واقعی
(function () {
function api(u, m, b) { return fetch(u, { method: m || 'GET', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: b && JSON.stringify(b) }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || r.status); return j; }); }); }
function fresh() { renderAIProviders(); renderMessengerSections(); if (window.renderAIModeration) renderAIModeration(); }
function sync() {
  return Promise.all([api('/api/admin/providers'), api('/api/admin/users'), api('/api/msgr/themes').catch(function () { return null; })]).then(function (r) {
    var base = {}; defaultProviders.forEach(function (p) { base[p.id] = p; });
    state.providers = r[0].providers.map(function (p) { var d = base[p.slug || p.id] || base[String(p.name || '').toLowerCase()] || {}; return { id: String(p.id), name: p.name, key: p.has_key ? '••••' + (p.key_hint || '') : '', models: d.models || [p.name], enabled: p.enabled, status: p.status }; });
    state.users = r[1].users.map(function (u) { return { username: '@' + (u.username || u.email), id: u.id }; });
    if (r[2]) state.themes = { ai: (r[2].ai && r[2].ai.id) || state.themes.ai, msg: (r[2].msg && r[2].msg.id) || state.themes.msg };
    fresh();
  }).catch(function (e) { showToast('خطا در دریافت اطلاعات: ' + e.message, 'error'); });
}
window.saveProviderKey = function (id) {
  var i = document.getElementById('key-input-' + id), v = i ? i.value.trim() : ''; if (!v) return showToast('لطفاً کلید API را وارد کنید', 'error');
  checkingKeys[id] = true; openAccordions[id] = true; renderAIProviders();
  api('/api/admin/providers/' + id, 'PUT', { api_key: v }).then(function () { return api('/api/admin/providers/' + id + '/test', 'POST', {}).catch(function (e) { return { error: e.message }; }); }).then(function (t) { delete checkingKeys[id]; return sync().then(function () { showToast(t && t.error ? 'کلید ذخیره شد ولی تست ناموفق بود: ' + t.error : 'کلید ذخیره و سالم بود', t && t.error ? 'error' : 'success'); }); }).catch(function (e) { delete checkingKeys[id]; renderAIProviders(); showToast('ذخیره نشد: ' + e.message, 'error'); });
};
window.deleteProviderKey = function (id) { api('/api/admin/providers/' + id, 'PUT', { api_key: '' }).then(sync).then(function () { showToast('کلید حذف شد'); }).catch(function (e) { showToast(e.message, 'error'); }); };
window.toggleProvider = function (id) { var p = state.providers.filter(function (x) { return x.id === id; })[0]; api('/api/admin/providers/' + id, 'PUT', { enabled: !(p && p.enabled) }).then(sync).catch(function (e) { showToast(e.message, 'error'); }); };
var a0 = applyTheme;
window.applyTheme = function (id) { a0(id); api('/api/msgr/themes', 'POST', { target: themeTarget, theme: themesCatalog.filter(function (t) { return t.id === id; })[0] }).catch(function (e) { showToast('تم ذخیره نشد: ' + e.message, 'error'); }); };
sync(); setInterval(sync, 60000);
})();
