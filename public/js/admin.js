/* پنل توسعه‌دهنده: فقط UI؛ کنترل دسترسی واقعی در سرور انجام می‌شود */
var AD = { tab: 'stats', open: null, q: '', f: 'all', mx: null, jt: null };
var ROLES = [['chat', 'گفت‌وگو'], ['teach', 'تدریس'], ['code', 'کد'], ['image', 'تصویر'], ['video', 'ویدئو'], ['audio', 'صوت']];
var A_ = '/api/admin/';
function admin() {
  var T = [['stats', 'آمار'], ['users', 'کاربران'], ['plans', 'پلن‌ها'], ['ai', 'هوش مصنوعی'], ['res', 'منابع آموزشی'], ['pay', 'درگاه‌ها'], ['gold', 'طلا'], ['tix', 'پشتیبانی'], ['ntf', 'اعلان‌ها'], ['set', 'تنظیمات'], ['logs', 'گزارش‌ها']];
  clearTimeout(AD.jt);
  $('p-adm').innerHTML = '<div class="tabs">' + T.map(function (t) { return '<button data-b data-c="#6c5cff" data-do="adtab" data-id="' + t[0] + '"' + (t[0] === AD.tab ? ' class="on" style="background:var(--pr)"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div><div id="ad"></div>';
  ({ stats: adStats, users: adUsers, plans: adPlans, ai: adAi, res: adRes, pay: adPay, gold: adGold, tix: adTix, ntf: adNtf, set: adSet, logs: adLogs })[AD.tab]();
}
function adErr(e) { $('ad').innerHTML = '<div class="note">' + esc(e.message) + '</div>'; }
function adStats() {
  api('GET', A_ + 'stats').then(function (s) {
    var R = [['کاربران', s.users], ['اشتراک فعال', s.active_subs], ['گفت‌وگوها', s.chats], ['مصرف امروز', s.usage_today], ['درآمد (تومان)', s.revenue]];
    $('ad').innerHTML = R.map(function (r) { return '<div class="box plan"><b>' + r[0] + '</b><span>' + esc(r[1]) + '</span></div>'; }).join('');
  }).catch(adErr);
}
function adUsers() {
  var q = ($('aq') && $('aq').value) || '';
  Promise.all([api('GET', A_ + 'users?q=' + encodeURIComponent(q)), api('GET', A_ + 'plans')]).then(function (r) {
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
  api('GET', A_ + 'plans').then(function (j) {
    $('ad').innerHTML = j.plans.map(function (p) {
      return '<div class="box"><b>' + esc(p.code) + '</b><input id="pn' + p.id + '" value="' + esc(p.name) + '" placeholder="نام"><input id="pd' + p.id + '" type="number" value="' + p.days + '" placeholder="مدت (روز)"><input id="pp' + p.id + '" type="number" value="' + p.price + '" placeholder="قیمت (تومان)"><input id="pf' + p.id + '" value="' + esc((p.features || []).join('، ')) + '" placeholder="امکانات (با ، جدا کنید)"><input id="ps' + p.id + '" value="' + esc(p.sku || '') + '" placeholder="شناسه محصول مایکت (SKU) - اختیاری" dir="ltr"><label style="font-size:13px"><input type="checkbox" id="pa' + p.id + '" style="width:auto;margin:0 0 0 8px"' + (p.active ? ' checked' : '') + '>فعال</label><button class="btn g" style="margin-top:8px" data-b data-c="#6c5cff" data-do="plansave" data-id="' + p.id + '">ذخیره</button></div>';
    }).join('') + '<div class="box"><h3>پلن جدید</h3><input id="nc" placeholder="کد انگلیسی (مثلاً yearly)" dir="ltr"><input id="nn" placeholder="نام"><input id="nd" type="number" placeholder="مدت (روز)"><input id="np" type="number" placeholder="قیمت (تومان)"><input id="ns" placeholder="شناسه محصول مایکت (SKU) - اختیاری" dir="ltr"><button class="btn" data-b data-c="#6c5cff" data-do="plannew">ساخت پلن</button></div>';
  }).catch(adErr);
}
/* ---- هوش مصنوعی: برای هر کلید یک بخش بازشونده + جستجو + اعتبارسنجی واقعی ---- */
function adAi() {
  Promise.all([api('GET', A_ + 'providers'), api('GET', A_ + 'models')]).then(function (r) {
    var ps = r[0].providers, ms = r[1].models, q = (AD.q || '').toLowerCase(), f = AD.f;
    function match(m) {
      if (f === 'nocredit') return m.status === 'nocredit';
      if (f === 'bad') return m.status === 'failed';
      if (m.status === 'failed') return false;
      if (f === 'free' && !m.is_free) return false;
      if (f === 'pro' && m.is_free) return false;
      return !q || (m.model_id + ' ' + (m.label || '')).toLowerCase().indexOf(q) > -1;
    }
    var FL = [['all', 'همه'], ['free', 'رایگان'], ['pro', 'PRO'], ['nocredit', 'بدون اعتبار'], ['bad', 'خراب‌ها']];
    var h = '<div class="box"><b>گزینه‌های رایگان (کلید رایگان بگیرید و اینجا بگذارید)</b><div style="font-size:12px;line-height:24px;color:var(--mu);margin-top:6px">• Groq: چت سریع + تبدیل گفتار به متن (Whisper)، سهمیه رایگان<br>• Google Gemini: چت، سهمیه رایگان (تصویر رایگان نیست)<br>• OpenRouter: مدل‌های متنی با پسوند :free<br>• Cloudflare Workers AI: تصویر (FLUX) و چت با سهمیه رایگان روزانه؛ آدرس پایه را با شناسه حساب خود تکمیل کنید<br>• Pollinations: تصویر و صدا با کلید رایگان (آزمایشی)<br>ویدئو و بیشتر مدل‌های تصویر/صدا با Replicate و اعتبار پولی کار می‌کنند.</div></div><div class="note">برای هر ارائه‌دهنده: کلید را ذخیره کنید ← «آزمایش اتصال» ← «دریافت و اعتبارسنجی». هر مدل متنی یک درخواست کوچک واقعی می‌گیرد؛ فقط مدل‌های سالم برای کاربران نمایش داده می‌شوند و مدل‌های خراب پنهان می‌شوند. اگر حساب ارائه‌دهنده اعتبار نداشته باشد، مدل‌ها تأیید نمی‌شوند.</div>' +
      '<div class="pair"><input id="msq" placeholder="جستجوی مدل (نام)" value="' + esc(AD.q) + '" style="margin:0"><button class="btn g" style="flex:none;width:80px" data-b data-c="#6c5cff" data-do="msearch">جستجو</button></div>' +
      '<div class="chips" style="margin:8px 0">' + FL.map(function (x) { return '<button class="opt' + (f === x[0] ? ' on' : '') + '" data-b data-c="#6c5cff" data-do="mfil" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<button class="btn g" style="margin-bottom:12px" data-b data-c="#ffc83d" data-do="autotier">تعیین خودکار: ۲ مدل رایگان برای هر خدمت (بقیه PRO)</button>';
    ps.forEach(function (p) {
      var pm = ms.filter(function (m) { return m.provider_id === p.id; }), shown = pm.filter(match), good = pm.filter(function (m) { return m.status === 'ok' && m.enabled; }).length, bad = pm.filter(function (m) { return m.status === 'failed'; }).length, nc = pm.filter(function (m) { return m.status === 'nocredit'; }).length;
      var open = AD.open === p.id || ((q || f !== 'all') && shown.length > 0);
      h += '<div class="box" style="padding:0;overflow:hidden"><button class="lsel" style="border:0" data-b data-c="#6c5cff" data-do="provtoggle" data-id="' + p.id + '"><span><b>' + esc(p.name) + '</b> <span class="pill ' + (p.status === 'ok' ? 'ok' : p.status === 'error' ? 'er' : '') + '">' + (p.status === 'ok' ? 'متصل' : p.status === 'error' ? 'خطا' : 'آزمایش نشده') + '</span> <span class="pill">' + (p.has_key ? 'کلید ••••' + esc(p.key_hint || '') : 'بدون کلید') + '</span><br><small style="color:var(--mu)">' + good + ' مدل سالم از ' + pm.length + (bad ? ' · ' + bad + ' خراب' : '') + (nc ? ' · ' + nc + ' بدون اعتبار' : '') + '</small></span>' + ic('chev') + '</button>';
      if (open) {
        h += '<div style="padding:0 12px 12px">' + (p.last_error ? '<small class="er" style="display:block;margin-bottom:6px">' + esc(p.last_error) + '</small>' : '') +
          '<input id="u' + p.id + '" value="' + esc(p.base_url) + '" dir="ltr" placeholder="آدرس پایه API"><button class="sm" data-b data-c="#4c8dff" data-do="kurl" data-id="' + p.id + '" style="margin-bottom:8px">ذخیره آدرس</button><input id="k' + p.id + '" type="password" placeholder="API Key جدید" dir="ltr" autocomplete="off"><div class="row">' + (p.id === 'replicate' ? '<button class="sm" data-b data-c="#ff9a3c" data-do="recrep">افزودن مدل‌های پیشنهادی</button>' : '') + '<button class="sm" data-b data-c="#6c5cff" data-do="kset" data-id="' + p.id + '">ذخیره کلید</button><button class="sm" data-b data-c="#2ec4b6" data-do="ktest" data-id="' + p.id + '">آزمایش اتصال</button><button class="sm" data-b data-c="#4c8dff" data-do="ksync" data-id="' + p.id + '">دریافت و اعتبارسنجی</button><button class="sm" data-b data-c="#4c8dff" data-do="kverify" data-id="' + p.id + '">اعتبارسنجی مجدد</button><button class="sm" data-b data-c="#ff9a3c" data-do="kverimg" data-id="' + p.id + '">اعتبارسنجی تصاویر (هزینه دارد)</button><button class="sm' + (p.enabled ? ' on' : '') + '" data-b data-c="#ffb020" data-do="ken" data-id="' + p.id + '" data-v="' + (p.enabled ? '0' : '1') + '">' + (p.enabled ? 'فعال' : 'غیرفعال') + '</button><button class="sm bad" data-b data-c="#ff5c8a" data-do="kdel" data-id="' + p.id + '">حذف کلید</button></div><div id="job-' + p.id + '"></div>';
        h += shown.map(function (m) {
          var x = AD.mx === m.id, rs = m.roles || [];
          var row = '<div class="lsel" style="display:block;padding:8px 0"><button style="display:flex;align-items:center;width:100%;text-align:right" data-do="mexp" data-id="' + m.id + '"><b dir="ltr" style="flex:1;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;text-align:right">' + esc(m.model_id) + '</b>' + (m.is_free ? '<span class="bd fr">رایگان</span>' : '<span class="bd pro">PRO</span>') + '<span class="pill ' + (m.status === 'ok' ? 'ok' : m.status === 'failed' ? 'er' : '') + '">' + (m.status === 'ok' ? 'سالم' : m.status === 'failed' ? 'خراب' : m.status === 'nocredit' ? 'بدون اعتبار' : 'تأییدنشده') + '</span></button>';
          if (x) {
            row += '<div style="margin-top:6px">' + rs.map(function (r2) { return '<i class="rl">' + esc((ROLES.filter(function (q2) { return q2[0] === r2; })[0] || [0, r2])[1]) + '</i>'; }).join('') + '</div>' + (m.last_error ? '<small class="er" style="display:block;margin-top:4px">' + esc(m.last_error) + '</small>' : '') +
              '<div class="row" style="margin-top:6px">' + ROLES.map(function (x2) { return '<button class="sm' + (rs.indexOf(x2[0]) > -1 ? ' on' : '') + '" data-b data-c="#6c5cff" data-do="mrole" data-id="' + m.id + '" data-v="' + x2[0] + '" data-roles="' + esc(rs.join(',')) + '">' + x2[1] + '</button>'; }).join('') + '</div><div class="row">' +
              '<select id="mkk' + m.id + '" style="width:auto;margin:0 0 0 6px;padding:5px">' + ['text', 'image', 'video', 'audio'].map(function (k) { return '<option value="' + k + '"' + (m.kind === k ? ' selected' : '') + '>' + ({ text: 'متنی', image: 'تصویری', video: 'ویدئویی', audio: 'صوتی' })[k] + '</option>'; }).join('') + '</select><button class="sm" data-b data-c="#4c8dff" data-do="mkind" data-id="' + m.id + '">ثبت نوع</button>' +
              '<button class="sm' + (m.enabled ? ' on' : '') + '" data-b data-c="#ffb020" data-do="men" data-id="' + m.id + '" data-v="' + (m.enabled ? '0' : '1') + '">' + (m.enabled ? 'فعال' : 'غیرفعال') + '</button><button class="sm" data-b data-c="#ffc83d" data-do="mfree" data-id="' + m.id + '" data-v="' + (m.is_free ? '0' : '1') + '">' + (m.is_free ? 'تبدیل به PRO' : 'تبدیل به رایگان') + '</button><button class="sm' + (m.is_default ? ' on' : '') + '" data-b data-c="#2ec4b6" data-do="mdef" data-id="' + m.id + '">پیش‌فرض</button><button class="sm" data-b data-c="#4c8dff" data-do="mtest" data-id="' + m.id + '">آزمایش واقعی</button><button class="sm bad" data-b data-c="#ff5c8a" data-do="mdel" data-id="' + m.id + '">حذف</button>' + (m.status !== 'ok' ? '<button class="sm" data-b data-c="#ff9a3c" data-do="mok" data-id="' + m.id + '">فعال‌سازی بدون آزمایش</button>' : '') + '</div>' +
              (m.kind === 'audio' || m.kind === 'video' ? '<div class="row"><input id="mtx' + m.id + '" value="' + esc(m.txt_field || '') + '" placeholder="نام فیلد متن این مدل (مثلاً text)" dir="ltr" style="margin:6px 0"><button class="sm" data-b data-c="#4c8dff" data-do="mtxt" data-id="' + m.id + '">ثبت فیلد</button></div>' : '') +
              (m.kind === 'video' ? '<div class="row"><input id="mim' + m.id + '" value="' + esc(m.img_field || '') + '" placeholder="نام فیلد تصویر مرجع این مدل (مثلاً start_image)" dir="ltr" style="margin:6px 0"><button class="sm" data-b data-c="#4c8dff" data-do="mimg" data-id="' + m.id + '">ثبت فیلد</button></div>' : '');
          }
          return row + '</div>';
        }).join('') || '<div class="empty">' + (pm.length ? 'مدلی با این فیلتر نیست' : 'ابتدا کلید را ذخیره و «دریافت و اعتبارسنجی» را بزنید') + '</div>';
        h += '</div>';
      }
      h += '</div>';
    });
    h += '<div class="box"><h3>ارائه‌دهنده سفارشی (سازگار با OpenAI)</h3><input id="cid" placeholder="شناسه انگلیسی" dir="ltr"><input id="cnm" placeholder="نام"><input id="cur" placeholder="https://.../v1" dir="ltr"><button class="btn g" data-b data-c="#6c5cff" data-do="provnew">افزودن</button></div>' +
      '<div class="box"><h3>افزودن دستی مدل (مثلاً Replicate: owner/name)</h3><select id="mp">' + ps.map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + '</option>'; }).join('') + '</select><input id="mi" placeholder="شناسه مدل" dir="ltr"><select id="mk"><option value="text">متنی</option><option value="image">تصویری</option><option value="video">ویدئویی</option><option value="audio">صوتی</option></select><button class="btn g" data-b data-c="#6c5cff" data-do="modelnew">افزودن مدل</button></div>';
    $('ad').innerHTML = h;
    if (AD.open) adJob(AD.open, false);
  }).catch(adErr);
}
function adJob(pid, was) {
  clearTimeout(AD.jt);
  if (AD.tab !== 'ai') return;
  api('GET', A_ + 'providers/' + pid + '/verify-status').then(function (j) {
    var job = j.job, e = $('job-' + pid); if (!e) return;
    if (job.running) { e.innerHTML = '<div class="note">در حال اعتبارسنجی واقعی مدل‌ها: ' + job.done + ' از ' + job.total + ' (سالم ' + job.ok + '، خراب ' + job.failed + '، بدون اعتبار ' + (job.nocredit || 0) + ')</div><div class="prog"><i></i></div>'; AD.jt = setTimeout(function () { adJob(pid, true); }, 2000); }
    else if (was) { adAi(); }
    else if (job.total) e.innerHTML = '<div class="note">آخرین اعتبارسنجی: سالم ' + job.ok + '، خراب ' + job.failed + '، بدون اعتبار ' + (job.nocredit || 0) + '، ردشده ' + job.skipped + (job.note ? ' — ' + esc(job.note) : '') + '</div>';
  }).catch(function () { });
}
function adRes() {
  api('GET', A_ + 'resources').then(function (j) {
    var so = EDS.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + '</option>'; }).join('');
    var gs = []; EDS.forEach(function (s) { s.grades.forEach(function (g) { if (gs.indexOf(g) < 0) gs.push(g); }); });
    var KN = { video: 'ویدئو', podcast: 'پادکست', pdf: 'جزوه PDF' };
    $('ad').innerHTML = '<div class="note">فقط لینک ثبت می‌شود (یوتیوب، آپارات، اسپاتیفای، فایل مستقیم https یا لینک PDF). «لینک دانلود» اختیاری است و فقط وقتی کاربر خودش بخواهد به او داده می‌شود؛ هیچ فایلی روی سرور ذخیره نمی‌شود.</div><div class="box"><h3>افزودن منبع</h3><select id="rs">' + so + '</select><select id="rg"><option value="">همه پایه‌ها</option>' + gs.map(function (g) { return '<option>' + esc(g) + '</option>'; }).join('') + '</select><select id="rk"><option value="video">ویدئو</option><option value="podcast">پادکست</option><option value="pdf">جزوه PDF</option></select><input id="rt" placeholder="عنوان"><input id="ru" placeholder="لینک پخش/مشاهده (https)" dir="ltr"><input id="rd" placeholder="لینک مستقیم دانلود (اختیاری)" dir="ltr"><button class="btn" data-b data-c="#6c5cff" data-do="resnew">افزودن</button></div>' +
      (j.resources.map(function (x) { return '<div class="box"><b>' + esc(x.title) + '</b><small style="color:var(--mu);display:block;margin:4px 0">' + esc(x.section) + (x.grade ? ' · ' + esc(x.grade) : '') + ' · ' + (KN[x.kind] || x.kind) + (x.has_download ? ' · دارای لینک دانلود' : '') + ' · شناسه ' + x.id + '</small><button class="sm bad" data-b data-c="#ff5c8a" data-do="resdel" data-id="' + x.id + '">حذف</button></div>'; }).join('') || '<div class="empty">منبعی ثبت نشده</div>');
  }).catch(adErr);
}
function adPay() {
  api('GET', A_ + 'gateways').then(function (j) {
    var h = '<div class="note">کلیدها رمزنگاری‌شده در سرور ذخیره می‌شوند و به مرورگر برنمی‌گردند.</div>';
    j.gateways.forEach(function (g) {
      h += '<div class="box"><b>' + esc(g.name) + '</b> <span class="pill ' + (g.enabled ? 'ok' : '') + '">' + (g.enabled ? 'فعال' : 'غیرفعال') + '</span> <span class="pill">' + (g.has_secret ? 'کلید ثبت شده' : 'بدون کلید') + '</span>';
      if (g.id === 'zarinpal') h += '<input id="gz" type="password" placeholder="Merchant ID زرین‌پال" dir="ltr" autocomplete="off" style="margin-top:8px">';
      if (g.id === 'myket') h += '<div class="note" style="margin-top:8px">این اتصال برای پرداخت مستقیم Web Application مایکت در وب‌اپ و PWA است. توکن دسترسی فقط در سرور نگهداری می‌شود. کلید عمومی RSA را از بخش محصولات درون‌برنامه‌ای پنل مایکت دریافت و اینجا وارد کنید؛ سرور با آن امضای callback را بررسی می‌کند. برای هر پلن، شناسه محصول (SKU) دقیق را در تب پلن‌ها ثبت کنید. مسیر قدیمی تأیید خرید APK نیز جداگانه حفظ شده است.</div><input id="gp" placeholder="نام بسته برنامه (package name)" value="' + esc(g.package) + '" dir="ltr"><input id="gr" placeholder="کلید عمومی RSA مایکت (Base64)" value="' + esc(g.rsa_public) + '" dir="ltr"><input id="gt" type="password" placeholder="توکن دسترسی (Access Token) مایکت" dir="ltr" autocomplete="off">';
      h += '<label style="font-size:13px"><input type="checkbox" id="ge-' + g.id + '" style="width:auto;margin:0 0 0 8px"' + (g.enabled ? ' checked' : '') + '>فعال</label><button class="btn g" style="margin-top:8px" data-b data-c="#6c5cff" data-do="gwsave" data-id="' + g.id + '">ذخیره</button></div>';
    });
    h += '<div class="box"><b>کافه‌بازار</b><div class="note" style="margin-top:8px">هنوز پشتیبانی نمی‌شود (به مستندات تأیید خرید سمت سرور نیاز دارد).</div></div>';
    $('ad').innerHTML = h;
  }).catch(adErr);
}
function adGold() {
  Promise.all([api('GET', A_ + 'gold'), api('GET', A_ + 'gold/orders').catch(function () { return { orders: [] }; })]).then(function (r) {
    var g = r[0], o = r[1].orders || [], kv = function (b) { return esc(Object.keys(b).slice(0, 5).map(function (k) { return k + ': ' + (typeof b[k] === 'object' ? '' : b[k]); }).join(' · ')); };
    var h = '<div class="note">این بخش به API وال‌گلد وصل است. قیمت بازار برای کاربران بدون کلید هم نمایش داده می‌شود؛ کلید فقط برای دیدن موجودی و ثبت سفارش از حساب خود شما لازم است. کلید رمزنگاری‌شده در سرور می‌ماند.</div>' +
      '<div class="box"><b>توکن (Bearer) وال‌گلد</b> <span class="pill ' + (g.configured ? 'ok' : '') + '">' + (g.configured ? 'ثبت شده' : 'ثبت نشده') + '</span><input id="gk" type="password" dir="ltr" placeholder="توکن API وال‌گلد" autocomplete="off" style="margin-top:8px"><button class="btn g" data-b data-c="#e9a319" data-do="goldkey">ذخیره کلید</button></div>';
    if (g.configured) {
      h += g.error ? '<div class="note">' + esc(g.error) + '</div>' : '<div class="box"><h3>موجودی حساب</h3>' + ((g.balances || []).map(function (b) { return '<div class="lsel" style="display:block;font-size:12px;direction:ltr;text-align:left">' + kv(b) + '</div>'; }).join('') || '<div class="empty">—</div>') + '</div>';
      h += '<div class="box"><h3>ثبت سفارش از حساب خودتان</h3><div class="note">این سفارش واقعی است و از موجودی حساب وال‌گلد شما انجام می‌شود (پرداخت کاربران اینجا دخالتی ندارد).</div><select id="gos"><option value="GLD_18C_750TMN">طلای ۱۸ عیار</option><option value="SLV_925TMN">نقره ۹۲۵</option></select><select id="goi"><option value="buy">خرید</option><option value="sell">فروش</option></select><input id="goa" type="number" step="0.001" placeholder="مقدار (گرم)"><button class="btn" data-b data-c="#e9a319" data-do="goldorder">ثبت سفارش</button></div>';
      h += '<div class="box"><h3>سفارش‌های اخیر</h3>' + (o.map(function (b) { return '<div class="lsel" style="display:block;font-size:12px;direction:ltr;text-align:left">' + kv(b) + '</div>'; }).join('') || '<div class="empty">سفارشی نیست</div>') + '</div>';
    }
    $('ad').innerHTML = h;
  }).catch(adErr);
}
function adTix() {
  api('GET', A_ + 'tickets').then(function (j) {
    $('ad').innerHTML = j.tickets.map(function (t) {
      return '<div class="box"><b>' + esc(t.subject) + '</b> <span class="pill">' + (t.status === 'open' ? 'باز' : t.status === 'answered' ? 'پاسخ داده شد' : 'بسته') + '</span><small dir="ltr" style="display:block;color:var(--mu);text-align:right;margin:4px 0">' + esc(t.email) + ' · ' + fdate(t.created_at) + '</small><div style="line-height:24px;font-size:13px;margin-bottom:8px">' + esc(t.body) + '</div>' + (t.reply ? '<div class="note" style="background:#1a9d5a18;color:#1a9d5a">پاسخ شما: ' + esc(t.reply) + '</div>' : '') + '<textarea id="tr' + t.id + '" placeholder="پاسخ شما (برای کاربر اعلان هم ارسال می‌شود)"></textarea><div class="row"><button class="sm" data-b data-c="#2ec4b6" data-do="tixreply" data-id="' + t.id + '">ارسال پاسخ</button><button class="sm bad" data-b data-c="#ff5c8a" data-do="tixclose" data-id="' + t.id + '">بستن</button></div></div>';
    }).join('') || '<div class="empty">پیامی از کاربران نرسیده است</div>';
  }).catch(adErr);
}
function adNtf() {
  api('GET', A_ + 'notifications').then(function (j) {
    $('ad').innerHTML = '<div class="note">' + (j.push ? 'اعلان Push فعال است؛ ' + j.subs + ' دستگاه ثبت شده است. اعلان حتی وقتی برنامه بسته است در Chrome/نسخه PWA کاربر نمایش داده می‌شود.' : 'اعلان Push روی سرور پیکربندی نشده است (VAPID_PUBLIC / VAPID_PRIVATE). اطلاعیه فقط داخل برنامه، در بخش زنگوله، نمایش داده می‌شود.') + '</div><div class="box"><h3>ارسال اطلاعیه به همه کاربران</h3><input id="nt" placeholder="عنوان"><textarea id="nb" placeholder="متن اطلاعیه (مثلاً: نسخه جدید منتشر شد)"></textarea><label style="font-size:13px"><input type="checkbox" id="np2" style="width:auto;margin:0 0 0 8px" checked>ارسال Push به دستگاه‌ها</label><button class="btn" style="margin-top:8px" data-b data-c="#6c5cff" data-do="ntfsend">ارسال</button></div><h3>اطلاعیه‌های قبلی</h3>' + (j.items.map(function (x) { return '<div class="box"><b>' + esc(x.title) + '</b> <small style="color:var(--mu)">' + fdate(x.created_at) + '</small><div style="margin-top:4px;font-size:13px;line-height:22px">' + esc(x.body) + '</div></div>'; }).join('') || '<div class="empty">—</div>');
  }).catch(adErr);
}
function themeBox(th, on) {
  var all = Object.keys(SEASONS); on = on || all;
  return '<label style="font-size:12px;color:var(--mu)">حالت تم</label><select id="sth"><option value="auto"' + (th === 'auto' ? ' selected' : '') + '>خودکار (بر اساس تاریخ)</option><option value="none"' + (th === 'none' ? ' selected' : '') + '>بدون تم</option>' + all.map(function (k) { return '<option value="' + k + '"' + (th === k ? ' selected' : '') + '>همیشه: ' + esc(SEASONS[k].name) + '</option>'; }).join('') + '</select>' +
    '<h3 style="margin-top:12px">تم‌های فعال در حالت خودکار</h3>' + all.map(function (k) { return '<div class="tg"><label for="thc_' + k + '">' + esc(SEASONS[k].name) + '<small>' + esc(SEASONS[k].hint) + '</small></label><input type="checkbox" class="thc" id="thc_' + k + '" value="' + k + '"' + (on.indexOf(k) > -1 ? ' checked' : '') + '><button class="sm" data-b data-c="#6c5cff" data-do="thprev" data-id="' + k + '">پیش‌نمایش</button></div>'; }).join('') + '<button class="sm" style="margin-top:8px" data-b data-c="#6c5cff" data-do="thprev" data-id="">پایان پیش‌نمایش</button>';
}
function adSet() {
  Promise.all([api('GET', A_ + 'settings'), api('GET', A_ + 'search')]).then(function (r) {
    var s = r[0], se = r[1], a = s.app || {}, l = s.limits || {}, th = a.theme || 'auto';
    $('ad').innerHTML = '<div class="box"><h3>برنامه</h3><input id="sn" value="' + esc(a.name) + '" placeholder="نام برنامه"><input id="sl" value="' + esc(a.logo) + '" placeholder="آدرس https لوگو" dir="ltr"><label style="font-size:12px;color:var(--mu)">رنگ اصلی</label><input id="sc" type="color" value="' + esc(a.color || '#6c5cff') + '" style="height:44px"><input id="sa" value="' + esc(a.notice) + '" placeholder="اطلاعیه صفحه اصلی">' + themeBox(th, a.themes_on) + '</div>' +
      '<div class="box"><h3>مصرف و امنیت</h3><input id="sd" type="number" value="' + esc(l.daily) + '" placeholder="سقف درخواست روزانه هر کاربر"><label style="font-size:13px"><input type="checkbox" id="sr" style="width:auto;margin:0 0 0 8px"' + (l.require_subscription !== false ? ' checked' : '') + '>اشتراک فعال لازم باشد</label></div><button class="btn" style="margin-bottom:12px" data-b data-c="#6c5cff" data-do="setsave">ذخیره تنظیمات</button>' +
      '<div class="box"><h3>دسترسی هوش مصنوعی به اینترنت</h3><div class="note">بدون کلید جستجو، هوش مصنوعی به اینترنت دسترسی ندارد. Tavily یا Brave برای جستجوی وب و کلید YouTube Data API برای پیدا کردن ویدیوی آموزشی (فقط ویدیوهای قابل نمایش و ایمن).</div><select id="sp"><option value="">غیرفعال</option><option value="tavily"' + (se.provider === 'tavily' ? ' selected' : '') + '>Tavily</option><option value="brave"' + (se.provider === 'brave' ? ' selected' : '') + '>Brave Search</option></select><input id="sk" type="password" placeholder="' + (se.has_key ? 'کلید جستجو ثبت شده؛ برای تغییر کلید جدید را بنویسید' : 'کلید API جستجو') + '" dir="ltr" autocomplete="off"><input id="sy" type="password" placeholder="' + (se.has_yt ? 'کلید YouTube ثبت شده؛ برای تغییر کلید جدید را بنویسید' : 'کلید YouTube Data API (اختیاری)') + '" dir="ltr" autocomplete="off"><button class="btn g" data-b data-c="#4c8dff" data-do="searchsave">ذخیره تنظیمات جستجو</button></div>';
  }).catch(adErr);
}
function adLogs() {
  api('GET', A_ + 'logs').then(function (j) {
    $('ad').innerHTML = '<div class="box"><h3>خطاهای API</h3>' + (j.errors.map(function (e) { return '<div class="lsel" style="display:block"><b>' + esc(e.provider_id || '—') + '</b> <small style="color:var(--mu)">' + fdate(e.created_at) + '</small><br><small class="er">' + esc(e.message) + '</small></div>'; }).join('') || '<div class="empty">خطایی ثبت نشده</div>') + '</div><div class="box"><h3>رویدادهای مدیریتی</h3>' + (j.audit.map(function (e) { return '<div class="lsel" style="display:block"><b>' + esc(e.action) + '</b> <small style="color:var(--mu)">' + fdate(e.created_at) + '</small></div>'; }).join('') || '<div class="empty">—</div>') + '</div>';
  }).catch(adErr);
}
function adDo(p, ok) { return p.then(function () { if (ok) toast(ok); admin(); }).catch(function (e) { toast(e.message); }); }
document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.id === 'msq') { AD.q = e.target.value.trim(); adAi(); } });
function adminClick(d, b, id) {
  var v = b.getAttribute('data-v');
  if (d === 'adtab') { AD.tab = id; admin(); }
  else if (d === 'adsearch') adUsers();
  else if (d === 'msearch') { AD.q = $('msq').value.trim(); adAi(); }
  else if (d === 'mfil') { AD.f = v; adAi(); }
  else if (d === 'provtoggle') { AD.open = AD.open === id ? null : id; adAi(); }
  else if (d === 'mexp') { AD.mx = AD.mx === +id ? null : +id; adAi(); }
  else if (d === 'ublock') adDo(api('PUT', A_ + 'users/' + id + '/status', { status: v }), 'انجام شد');
  else if (d === 'ugrant') adDo(api('POST', A_ + 'users/' + id + '/plan', { plan_id: +$('up' + id).value }), 'اشتراک ثبت شد');
  else if (d === 'udel') { if (confirm('حساب و تمام داده‌های این کاربر حذف شود؟')) adDo(api('DELETE', A_ + 'users/' + id), 'حذف شد'); }
  else if (d === 'plansave') adDo(api('PUT', A_ + 'plans/' + id, { name: $('pn' + id).value, days: +$('pd' + id).value, price: +$('pp' + id).value, sku: $('ps' + id).value, features: $('pf' + id).value.split(/[،,]/).map(function (x) { return x.trim(); }).filter(Boolean), active: $('pa' + id).checked }), 'ذخیره شد');
  else if (d === 'plannew') adDo(api('POST', A_ + 'plans', { code: $('nc').value, name: $('nn').value, days: +$('nd').value, price: +$('np').value, sku: $('ns').value }), 'پلن ساخته شد');
  else if (d === 'kset') { var k = $('k' + id).value; if (!k) { toast('کلید را وارد کنید'); return; } adDo(api('PUT', A_ + 'providers/' + id, { api_key: k }), 'کلید ذخیره شد'); }
  else if (d === 'ktest') api('POST', A_ + 'providers/' + id + '/test', {}).then(function () { toast('اتصال موفق؛ ارائه‌دهنده فعال شد'); adAi(); }).catch(function (e) { toast(e.message); adAi(); });
  else if (d === 'ksync') api('POST', A_ + 'providers/' + id + '/sync', {}).then(function (j) { toast(j.note || (j.count + ' مدل پیدا شد؛ اعتبارسنجی شروع شد')); AD.open = id; adAi(); setTimeout(function () { adJob(id, true); }, 800); }).catch(function (e) { toast(e.message); });
  else if (d === 'kverify' || d === 'kverimg') api('POST', A_ + 'providers/' + id + '/verify', { images: d === 'kverimg' }).then(function () { toast('اعتبارسنجی شروع شد'); setTimeout(function () { adJob(id, true); }, 600); }).catch(function (e) { toast(e.message); });
  else if (d === 'ken') adDo(api('PUT', A_ + 'providers/' + id, { enabled: v === '1' }));
  else if (d === 'kdel') { if (confirm('کلید حذف شود؟')) adDo(api('DELETE', A_ + 'providers/' + id + '/key'), 'حذف شد'); }
  else if (d === 'provnew') adDo(api('POST', A_ + 'providers', { id: $('cid').value, name: $('cnm').value, base_url: $('cur').value }), 'افزوده شد');
  else if (d === 'modelnew') adDo(api('POST', A_ + 'models', { provider_id: $('mp').value, model_id: $('mi').value, kind: $('mk').value }), 'افزوده شد');
  else if (d === 'mkind') adDo(api('PUT', A_ + 'models/' + id, { kind: $('mkk' + id).value }), 'ثبت شد');
  else if (d === 'men') adDo(api('PUT', A_ + 'models/' + id, { enabled: v === '1' }));
  else if (d === 'mdef') adDo(api('PUT', A_ + 'models/' + id, { is_default: true }), 'پیش‌فرض شد');
  else if (d === 'mdel') { if (confirm('مدل حذف شود؟')) adDo(api('DELETE', A_ + 'models/' + id)); }
  else if (d === 'mrole') { var cur = b.getAttribute('data-roles').split(',').filter(Boolean), ix = cur.indexOf(v); if (ix > -1) cur.splice(ix, 1); else cur.push(v); adDo(api('PUT', A_ + 'models/' + id, { roles: cur })); }
  else if (d === 'mfree') adDo(api('PUT', A_ + 'models/' + id, { is_free: v === '1' }));
  else if (d === 'mimg') adDo(api('PUT', A_ + 'models/' + id, { img_field: $('mim' + id).value.trim() }), 'ثبت شد');
  else if (d === 'mtest') { toast('در حال آزمایش واقعی مدل...'); api('POST', A_ + 'models/' + id + '/test', {}).then(function () { toast('مدل سالم است ✓'); adAi(); }).catch(function (e) { toast(e.message); adAi(); }); }
  else if (d === 'kurl') adDo(api('PUT', A_ + 'providers/' + id, { base_url: $('u' + id).value.trim() }), 'آدرس ذخیره شد');
  else if (d === 'recrep') adDo(api('POST', A_ + 'providers/replicate/recommended', {}), 'مدل‌های پیشنهادی اضافه شد؛ آن‌ها را آزمایش یا فعال کنید');
  else if (d === 'mtxt') adDo(api('PUT', A_ + 'models/' + id, { txt_field: $('mtx' + id).value.trim() }), 'ثبت شد');
  else if (d === 'mok') { if (confirm('این مدل بدون آزمایش فعال شود؟ اگر کار نکند کاربران خطا می‌بینند.')) adDo(api('PUT', A_ + 'models/' + id, { status: 'ok', enabled: true }), 'فعال شد'); }
  else if (d === 'thprev') { PREVIEW = id || null; applySeason(); home(); toast(id ? 'پیش‌نمایش تم (ذخیره نمی‌شود)' : 'پیش‌نمایش پایان یافت'); }
  else if (d === 'goldkey') adDo(api('PUT', A_ + 'gold', { key: $('gk').value }), 'کلید ذخیره شد');
  else if (d === 'goldorder') { if (confirm('سفارش واقعی ثبت شود؟')) api('POST', A_ + 'gold/order', { symbol: $('gos').value, side: $('goi').value, amount: $('goa').value }).then(function () { toast('سفارش ثبت شد'); adGold(); }).catch(function (e) { toast(e.message); }); }
  else if (d === 'autotier') adDo(api('POST', A_ + 'models/auto-tier', {}), 'برای هر خدمت ۲ مدل رایگان تعیین شد');
  else if (d === 'resnew') adDo(api('POST', A_ + 'resources', { section: $('rs').value, grade: $('rg').value, kind: $('rk').value, title: $('rt').value, url: $('ru').value, download_url: $('rd').value }), 'افزوده شد');
  else if (d === 'resdel') adDo(api('DELETE', A_ + 'resources/' + id), 'حذف شد');
  else if (d === 'gwsave') {
    var body = { enabled: $('ge-' + id).checked };
    if (id === 'zarinpal') body.merchant_id = $('gz').value;
    if (id === 'myket') { body.package = $('gp').value; body.token = $('gt').value; body.rsa_public = $('gr').value; }
    adDo(api('PUT', A_ + 'gateways/' + id, body), 'ذخیره شد');
  }
  else if (d === 'tixreply') adDo(api('PUT', A_ + 'tickets/' + id, { reply: $('tr' + id).value }), 'پاسخ ارسال شد');
  else if (d === 'tixclose') adDo(api('PUT', A_ + 'tickets/' + id, { status: 'closed' }), 'بسته شد');
  else if (d === 'ntfsend') adDo(api('POST', A_ + 'notifications', { title: $('nt').value, body: $('nb').value, push: $('np2').checked }), 'اطلاعیه ارسال شد');
  else if (d === 'searchsave') adDo(api('PUT', A_ + 'search', { provider: $('sp').value, key: $('sk').value, yt_key: $('sy').value }), 'ذخیره شد');
  else if (d === 'setsave') api('PUT', A_ + 'settings', { app: { name: $('sn').value, logo: $('sl').value, color: $('sc').value, notice: $('sa').value, theme: $('sth').value, themes_on: [].filter.call(document.querySelectorAll('.thc'), function (x) { return x.checked; }).map(function (x) { return x.value; }) }, limits: { daily: +$('sd').value, require_subscription: $('sr').checked } }).then(function () { toast('ذخیره شد'); return api('GET', '/api/config'); }).then(function (c) { CFG = c; SEARCH = !!c.search; applySeason(); home(); adSet(); }).catch(function (e) { toast(e.message); });
}
