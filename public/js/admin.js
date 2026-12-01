/* پنل توسعه‌دهنده: فقط UI؛ کنترل دسترسی واقعی در سرور انجام می‌شود */
var AD = { tab: 'stats' };
function admin() {
  var T = [['stats', 'آمار'], ['users', 'کاربران'], ['plans', 'پلن‌ها'], ['ai', 'هوش مصنوعی'], ['res', 'منابع آموزشی'], ['set', 'تنظیمات'], ['logs', 'گزارش‌ها']];
  $('p-adm').innerHTML = '<div class="tabs">' + T.map(function (t) { return '<button data-b data-c="#6c5cff" data-do="adtab" data-id="' + t[0] + '"' + (t[0] === AD.tab ? ' class="on" style="background:#6c5cff"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div><div id="ad"></div>';
  var f = { stats: adStats, users: adUsers, plans: adPlans, ai: adAi, res: adRes, set: adSet, logs: adLogs }[AD.tab];
  f();
}
function adErr(e) { $('ad').innerHTML = '<div class="note">' + esc(e.message) + '</div>'; }
function adStats() {
  api('GET', '/api/admin/stats').then(function (s) {
    var R = [['کاربران', s.users], ['اشتراک فعال', s.active_subs], ['گفت‌وگوها', s.chats], ['مصرف امروز', s.usage_today], ['درآمد (تومان)', s.revenue]];
    $('ad').innerHTML = R.map(function (r) { return '<div class="box plan"><b>' + r[0] + '</b><span>' + esc(r[1]) + '</span></div>'; }).join('');
  }).catch(adErr);
}
function adUsers() {
  var q = ($('aq') && $('aq').value) || '';
  Promise.all([api('GET', '/api/admin/users?q=' + encodeURIComponent(q)), api('GET', '/api/admin/plans')]).then(function (r) {
    var po = r[1].plans.map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + '</option>'; }).join('');
    $('ad').innerHTML = '<div class="pair"><input id="aq" placeholder="جستجو: ایمیل / نام / شناسه" value="' + esc(q) + '" style="margin:0"><button class="btn g" style="flex:none;width:80px" data-b data-c="#6c5cff" data-do="adsearch">جستجو</button></div><div style="height:10px"></div>' +
      (r[0].users.map(function (u) {
        return '<div class="box"><b dir="ltr" style="display:block;text-align:right">' + esc(u.email) + '</b><small style="color:var(--mu);line-height:22px;display:block">' + esc(u.name || '') + ' · @' + esc(u.username || '—') + '<br>تولد: ' + fdate(u.birth_date) + ' · عضویت: ' + fdate(u.created_at) + '<br>اشتراک تا: ' + fdate(u.sub_end) + ' · وضعیت: ' + (u.status === 'active' ? 'فعال' : 'مسدود') + '</small>' +
          '<div class="pair" style="margin-top:8px"><select id="up' + u.id + '" style="margin:0">' + po + '</select><button class="sm" data-b data-c="#2ec4b6" data-do="ugrant" data-id="' + u.id + '">اعطا/تمدید</button></div>' +
          '<button class="sm ' + (u.status === 'active' ? 'bad' : '') + '" data-b data-c="#ff5c8a" data-do="ublock" data-id="' + u.id + '" data-v="' + (u.status === 'active' ? 'blocked' : 'active') + '">' + (u.status === 'active' ? 'مسدودسازی' : 'فعال‌سازی مجدد') + '</button><button class="sm bad" data-b data-c="#ff5c8a" data-do="udel" data-id="' + u.id + '">حذف حساب</button></div>';
      }).join('') || '<div class="empty">کاربری یافت نشد</div>');
  }).catch(adErr);
}
function adPlans() {
  api('GET', '/api/admin/plans').then(function (j) {
    $('ad').innerHTML = j.plans.map(function (p) {
      return '<div class="box"><b>' + esc(p.code) + '</b><input id="pn' + p.id + '" value="' + esc(p.name) + '" placeholder="نام"><input id="pd' + p.id + '" type="number" value="' + p.days + '" placeholder="مدت (روز)"><input id="pp' + p.id + '" type="number" value="' + p.price + '" placeholder="قیمت (تومان)"><input id="pf' + p.id + '" value="' + esc((p.features || []).join('، ')) + '" placeholder="امکانات (با ، جدا کنید)"><label style="font-size:13px"><input type="checkbox" id="pa' + p.id + '" style="width:auto;margin:0 0 0 8px"' + (p.active ? ' checked' : '') + '>فعال</label><button class="btn g" style="margin-top:8px" data-b data-c="#6c5cff" data-do="plansave" data-id="' + p.id + '">ذخیره</button></div>';
    }).join('') + '<div class="box"><h3>پلن جدید</h3><input id="nc" placeholder="کد انگلیسی (مثلاً yearly)" dir="ltr"><input id="nn" placeholder="نام"><input id="nd" type="number" placeholder="مدت (روز)"><input id="np" type="number" placeholder="قیمت (تومان)"><button class="btn" data-b data-c="#6c5cff" data-do="plannew">ساخت پلن</button></div>';
  }).catch(adErr);
}
var ROLES = [['chat', 'گفت‌وگو'], ['teach', 'تدریس'], ['code', 'کد'], ['image', 'تصویر'], ['video', 'ویدئو'], ['audio', 'صوت']];
function adAi() {
  Promise.all([api('GET', '/api/admin/providers'), api('GET', '/api/admin/models')]).then(function (r) {
    var ps = r[0].providers, ms = r[1].models;
    var h = '<div class="note">کلیدها رمزنگاری‌شده در سرور ذخیره می‌شوند و به مرورگر برنمی‌گردند (فقط ۴ نویسه آخر برای شناسایی). بعد از «آزمایش اتصال» ارائه‌دهنده فعال می‌شود و «دریافت مدل‌ها» مدل‌ها را فعال و کاربردشان را خودکار تعیین می‌کند.</div>';
    h += ps.map(function (p) {
      return '<div class="box"><b>' + esc(p.name) + '</b> <span class="pill ' + (p.status === 'ok' ? 'ok' : p.status === 'error' ? 'er' : '') + '">' + (p.status === 'ok' ? 'متصل' : p.status === 'error' ? 'خطا' : 'آزمایش نشده') + '</span> <span class="pill">' + (p.has_key ? 'کلید ••••' + esc(p.key_hint || '') : 'بدون کلید') + '</span>' + (p.last_error ? '<small class="er" style="display:block;margin-top:6px">' + esc(p.last_error) + '</small>' : '') +
        '<input id="k' + p.id + '" type="password" placeholder="API Key جدید" dir="ltr" autocomplete="off" style="margin-top:8px"><div class="row"><button class="sm" data-b data-c="#6c5cff" data-do="kset" data-id="' + p.id + '">ذخیره کلید</button><button class="sm" data-b data-c="#2ec4b6" data-do="ktest" data-id="' + p.id + '">آزمایش اتصال</button><button class="sm" data-b data-c="#4c8dff" data-do="ksync" data-id="' + p.id + '">دریافت مدل‌ها</button><button class="sm" data-b data-c="#2ec4b6" data-do="kenall" data-id="' + p.id + '">فعال‌سازی همه مدل‌ها</button><button class="sm' + (p.enabled ? ' on' : '') + '" data-b data-c="#ffb020" data-do="ken" data-id="' + p.id + '" data-v="' + (p.enabled ? '0' : '1') + '">' + (p.enabled ? 'فعال' : 'غیرفعال') + '</button><button class="sm bad" data-b data-c="#ff5c8a" data-do="kdel" data-id="' + p.id + '">حذف کلید</button></div></div>';
    }).join('');
    h += '<div class="box"><h3>ارائه‌دهنده سفارشی (سازگار با OpenAI)</h3><input id="cid" placeholder="شناسه انگلیسی" dir="ltr"><input id="cnm" placeholder="نام"><input id="cur" placeholder="https://.../v1" dir="ltr"><button class="btn g" data-b data-c="#6c5cff" data-do="provnew">افزودن</button></div>';
    h += '<div class="box"><h3>افزودن دستی مدل</h3><select id="mp">' + ps.map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + '</option>'; }).join('') + '</select><input id="mi" placeholder="شناسه مدل (برای Replicate: owner/name)" dir="ltr"><select id="mk"><option value="text">متنی</option><option value="image">تصویری</option><option value="video">ویدئویی</option><option value="audio">صوتی</option></select><button class="btn g" data-b data-c="#6c5cff" data-do="modelnew">افزودن مدل</button></div><h3>مدل‌ها</h3>';
    h += ms.map(function (m) {
      var rs = m.roles || [];
      return '<div class="box"><div style="display:flex;align-items:center"><b dir="ltr" style="flex:1;text-align:right;font-size:12.5px;overflow:hidden;text-overflow:ellipsis">' + esc(m.model_id) + '</b>' + (m.is_free ? '<span class="bd fr">رایگان</span>' : '<span class="bd pro">PRO</span>') + '</div><small style="color:var(--mu)">' + esc(m.provider) + ' · کلید ' + (m.key_hint ? '••••' + esc(m.key_hint) : '—') + '</small>' +
        '<div class="row" style="margin-top:6px">' + ROLES.map(function (x) { return '<button class="sm' + (rs.indexOf(x[0]) > -1 ? ' on' : '') + '" data-b data-c="#6c5cff" data-do="mrole" data-id="' + m.id + '" data-v="' + x[0] + '" data-roles="' + esc(rs.join(',')) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<div class="row"><select id="mkk' + m.id + '" style="width:auto;margin:0 0 0 6px;padding:5px"><option value="text"' + (m.kind === 'text' ? ' selected' : '') + '>متنی</option><option value="image"' + (m.kind === 'image' ? ' selected' : '') + '>تصویری</option><option value="video"' + (m.kind === 'video' ? ' selected' : '') + '>ویدئویی</option><option value="audio"' + (m.kind === 'audio' ? ' selected' : '') + '>صوتی</option></select><button class="sm" data-b data-c="#4c8dff" data-do="mkind" data-id="' + m.id + '">ثبت نوع</button><button class="sm' + (m.enabled ? ' on' : '') + '" data-b data-c="#ffb020" data-do="men" data-id="' + m.id + '" data-v="' + (m.enabled ? '0' : '1') + '">' + (m.enabled ? 'فعال' : 'غیرفعال') + '</button><button class="sm" data-b data-c="#ffc83d" data-do="mfree" data-id="' + m.id + '" data-v="' + (m.is_free ? '0' : '1') + '">' + (m.is_free ? 'تبدیل به PRO' : 'تبدیل به رایگان') + '</button><button class="sm' + (m.is_default ? ' on' : '') + '" data-b data-c="#2ec4b6" data-do="mdef" data-id="' + m.id + '">پیش‌فرض</button><button class="sm bad" data-b data-c="#ff5c8a" data-do="mdel" data-id="' + m.id + '">حذف</button></div></div>';
    }).join('') || '<div class="empty">ابتدا کلید را ثبت و «دریافت مدل‌ها» را بزنید.</div>';
    $('ad').innerHTML = h;
  }).catch(adErr);
}
function adRes() {
  api('GET', '/api/admin/resources').then(function (j) {
    var so = EDS.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + '</option>'; }).join('');
    var gs = []; EDS.forEach(function (s) { s.grades.forEach(function (g) { if (gs.indexOf(g) < 0) gs.push(g); }); });
    $('ad').innerHTML = '<div class="note">فقط لینک پخش ثبت می‌شود (یوتیوب، آپارات، اسپاتیفای یا فایل مستقیم https). «لینک دانلود» اختیاری است و فقط وقتی کاربر خودش بخواهد به او داده می‌شود؛ هیچ فایلی روی سرور ذخیره نمی‌شود.</div><div class="box"><h3>افزودن منبع</h3><select id="rs">' + so + '</select><select id="rg"><option value="">همه پایه‌ها</option>' + gs.map(function (g) { return '<option>' + esc(g) + '</option>'; }).join('') + '</select><select id="rk"><option value="video">ویدئو</option><option value="podcast">پادکست</option></select><input id="rt" placeholder="عنوان"><input id="ru" placeholder="لینک پخش (https)" dir="ltr"><input id="rd" placeholder="لینک مستقیم دانلود (اختیاری)" dir="ltr"><button class="btn" data-b data-c="#6c5cff" data-do="resnew">افزودن</button></div>' +
      (j.resources.map(function (x) { return '<div class="box"><b>' + esc(x.title) + '</b><small style="color:var(--mu);display:block;margin:4px 0">' + esc(x.section) + (x.grade ? ' · ' + esc(x.grade) : '') + ' · ' + (x.kind === 'video' ? 'ویدئو' : 'پادکست') + (x.has_download ? ' · دارای لینک دانلود' : '') + '</small><button class="sm bad" data-b data-c="#ff5c8a" data-do="resdel" data-id="' + x.id + '">حذف</button></div>'; }).join('') || '<div class="empty">منبعی ثبت نشده</div>');
  }).catch(adErr);
}
function adSet() {
  api('GET', '/api/admin/settings').then(function (s) {
    var a = s.app || {}, l = s.limits || {};
    $('ad').innerHTML = '<div class="box"><h3>برنامه</h3><input id="sn" value="' + esc(a.name) + '" placeholder="نام برنامه"><input id="sl" value="' + esc(a.logo) + '" placeholder="آدرس https لوگو" dir="ltr"><label style="font-size:12px;color:var(--mu)">رنگ اصلی</label><input id="sc" type="color" value="' + esc(a.color || '#6c5cff') + '" style="height:44px"><input id="sa" value="' + esc(a.notice) + '" placeholder="اطلاعیه صفحه اصلی"></div><div class="box"><h3>مصرف و امنیت</h3><input id="sd" type="number" value="' + esc(l.daily) + '" placeholder="سقف درخواست روزانه هر کاربر"><label style="font-size:13px"><input type="checkbox" id="sr" style="width:auto;margin:0 0 0 8px"' + (l.require_subscription !== false ? ' checked' : '') + '>اشتراک فعال لازم باشد</label></div><div class="note">زبان‌های دیگر در نسخه بعد اضافه می‌شود.</div><button class="btn" data-b data-c="#6c5cff" data-do="setsave">ذخیره تنظیمات</button>';
  }).catch(adErr);
}
function adLogs() {
  api('GET', '/api/admin/logs').then(function (j) {
    $('ad').innerHTML = '<div class="box"><h3>خطاهای API</h3>' + (j.errors.map(function (e) { return '<div class="lsel" style="display:block"><b>' + esc(e.provider_id || '—') + '</b> <small style="color:var(--mu)">' + fdate(e.created_at) + '</small><br><small class="er">' + esc(e.message) + '</small></div>'; }).join('') || '<div class="empty">خطایی ثبت نشده</div>') + '</div><div class="box"><h3>رویدادهای مدیریتی</h3>' + (j.audit.map(function (e) { return '<div class="lsel" style="display:block"><b>' + esc(e.action) + '</b> <small style="color:var(--mu)">' + fdate(e.created_at) + '</small></div>'; }).join('') || '<div class="empty">—</div>') + '</div>';
  }).catch(adErr);
}
function adDo(p, ok) { return p.then(function () { if (ok) toast(ok); admin(); }).catch(function (e) { toast(e.message); }); }
function adminClick(d, b, id) {
  var A = '/api/admin/';
  if (d === 'adtab') { AD.tab = id; admin(); }
  else if (d === 'adsearch') adUsers();
  else if (d === 'ublock') adDo(api('PUT', A + 'users/' + id + '/status', { status: b.getAttribute('data-v') }), 'انجام شد');
  else if (d === 'ugrant') adDo(api('POST', A + 'users/' + id + '/plan', { plan_id: +$('up' + id).value }), 'اشتراک ثبت شد');
  else if (d === 'udel') { if (confirm('حساب و تمام داده‌های این کاربر حذف شود؟')) adDo(api('DELETE', A + 'users/' + id), 'حذف شد'); }
  else if (d === 'plansave') adDo(api('PUT', A + 'plans/' + id, { name: $('pn' + id).value, days: +$('pd' + id).value, price: +$('pp' + id).value, features: $('pf' + id).value.split(/[،,]/).map(function (x) { return x.trim(); }).filter(Boolean), active: $('pa' + id).checked }), 'ذخیره شد');
  else if (d === 'plannew') adDo(api('POST', A + 'plans', { code: $('nc').value, name: $('nn').value, days: +$('nd').value, price: +$('np').value }), 'پلن ساخته شد');
  else if (d === 'kset') { var k = $('k' + id).value; if (!k) { toast('کلید را وارد کنید'); return; } adDo(api('PUT', A + 'providers/' + id, { api_key: k }), 'کلید ذخیره شد'); }
  else if (d === 'ktest') api('POST', A + 'providers/' + id + '/test', {}).then(function () { toast('اتصال موفق'); admin(); }).catch(function (e) { toast(e.message); admin(); });
  else if (d === 'ksync') api('POST', A + 'providers/' + id + '/sync', {}).then(function (j) { toast(j.note || (j.count + ' مدل دریافت شد')); admin(); }).catch(function (e) { toast(e.message); });
  else if (d === 'kenall') adDo(api('POST', A + 'providers/' + id + '/enable-models', {}), 'همه مدل‌ها فعال شدند');
  else if (d === 'mrole') { var cur = b.getAttribute('data-roles').split(',').filter(Boolean), v = b.getAttribute('data-v'), ix = cur.indexOf(v); if (ix > -1) cur.splice(ix, 1); else cur.push(v); adDo(api('PUT', A + 'models/' + id, { roles: cur })); }
  else if (d === 'mfree') adDo(api('PUT', A + 'models/' + id, { is_free: b.getAttribute('data-v') === '1' }));
  else if (d === 'resnew') adDo(api('POST', A + 'resources', { section: $('rs').value, grade: $('rg').value, kind: $('rk').value, title: $('rt').value, url: $('ru').value, download_url: $('rd').value }), 'افزوده شد');
  else if (d === 'resdel') adDo(api('DELETE', A + 'resources/' + id), 'حذف شد');
  else if (d === 'ken') adDo(api('PUT', A + 'providers/' + id, { enabled: b.getAttribute('data-v') === '1' }));
  else if (d === 'kdel') { if (confirm('کلید حذف شود؟')) adDo(api('DELETE', A + 'providers/' + id + '/key'), 'حذف شد'); }
  else if (d === 'provnew') adDo(api('POST', A + 'providers', { id: $('cid').value, name: $('cnm').value, base_url: $('cur').value }), 'افزوده شد');
  else if (d === 'modelnew') adDo(api('POST', A + 'models', { provider_id: $('mp').value, model_id: $('mi').value, kind: $('mk').value }), 'افزوده شد');
  else if (d === 'mkind') adDo(api('PUT', A + 'models/' + id, { kind: $('mkk' + id).value }), 'ثبت شد');
  else if (d === 'men') adDo(api('PUT', A + 'models/' + id, { enabled: b.getAttribute('data-v') === '1' }));
  else if (d === 'mdef') adDo(api('PUT', A + 'models/' + id, { is_default: true }), 'پیش‌فرض شد');
  else if (d === 'mdel') { if (confirm('مدل حذف شود؟')) adDo(api('DELETE', A + 'models/' + id)); }
  else if (d === 'setsave') adDo(api('PUT', A + 'settings', { app: { name: $('sn').value, logo: $('sl').value, color: $('sc').value, notice: $('sa').value }, limits: { daily: +$('sd').value, require_subscription: $('sr').checked } }), 'ذخیره شد');
}
