/* ابزارهای بدون هوش مصنوعی (فیلتر عکس، ساخت کلیپ، تگ موزیک)، زیرنویس، ارز و طلا */
I.arrup = 'M12 19V5M5 12l7-7 7 7';
I.arrdn = 'M12 5v14M5 12l7 7 7-7';
var FXT = null;
function stopTimers() { clearInterval(FXT); FXT = null; }
var _sh2 = show;
show = function (p) { if (p !== 'feat') stopTimers(); _sh2(p); };
function pickMulti(accept, multi, cb) { var f = document.createElement('input'); f.type = 'file'; f.accept = accept; f.multiple = !!multi; f.onchange = function () { cb([].slice.call(f.files)); }; f.click(); }
function loadImg(file, max, cb) {
  var im = new Image(), u = URL.createObjectURL(file);
  im.onload = function () { var s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); var o = new Image(); o.onload = function () { cb(o, c); }; o.src = c.toDataURL('image/jpeg', 0.92); };
  im.onerror = function () { toast('خواندن تصویر ممکن نشد'); }; im.src = u;
}
function fmtN(n, d) { n = Number(n); if (!isFinite(n)) return '—'; var a = Math.abs(n); return n.toLocaleString('en-US', { maximumFractionDigits: d !== undefined ? d : (a >= 100 ? 2 : a >= 1 ? 3 : 6) }); }
function chgHtml(c, big) {
  if (c === null || c === undefined || !isFinite(c)) return '<span class="chg" style="color:var(--mu)">—</span>';
  var up = c >= 0; return '<span class="chg ' + (up ? 'up' : 'dn') + '" style="display:inline-flex;align-items:center;direction:ltr"><span style="display:inline-flex;width:' + (big ? 20 : 14) + 'px;height:' + (big ? 20 : 14) + 'px">' + ic(up ? 'arrup' : 'arrdn').replace('<svg', '<svg style="width:100%;height:100%;stroke-width:2.6"') + '</span>' + Math.abs(c).toFixed(2) + '%</span>';
}
function drawChart(cv, pts, mini) {
  var dpr = window.devicePixelRatio || 1, w = cv.clientWidth || 300, h = cv.clientHeight || 200;
  cv.width = w * dpr; cv.height = h * dpr; var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  if (!pts || pts.length < 2) { if (!mini) { g.fillStyle = '#888'; g.font = '12px sans-serif'; g.textAlign = 'center'; g.fillText('داده کافی برای نمودار نیست (با گذشت زمان کامل می‌شود)', w / 2, h / 2); } return null; }
  var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; }), mn = Math.min.apply(null, ys), mx = Math.max.apply(null, ys);
  if (mx === mn) { mx += 1; mn -= 1; }
  var pad = mini ? 2 : 12, X = function (t) { return pad + (t - xs[0]) / ((xs[xs.length - 1] - xs[0]) || 1) * (w - 2 * pad); }, Y = function (v) { return h - pad - (v - mn) / (mx - mn) * (h - 2 * pad); };
  var up = ys[ys.length - 1] >= ys[0], col = up ? '#16a34a' : '#dc2626', i;
  if (!mini) { g.strokeStyle = 'rgba(128,128,128,.18)'; g.lineWidth = 1; for (i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, h * i / 4); g.lineTo(w, h * i / 4); g.stroke(); } g.fillStyle = '#888'; g.font = '10px sans-serif'; g.textAlign = 'left'; g.fillText(fmtN(mx), 4, 12); g.fillText(fmtN(mn), 4, h - 4); }
  g.beginPath(); pts.forEach(function (p, k) { if (k) g.lineTo(X(p[0]), Y(p[1])); else g.moveTo(X(p[0]), Y(p[1])); });
  g.lineWidth = mini ? 1.6 : 2.4; g.strokeStyle = col; g.lineJoin = 'round'; g.stroke();
  g.lineTo(X(xs[xs.length - 1]), h); g.lineTo(X(xs[0]), h); g.closePath();
  var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, up ? 'rgba(22,163,74,.28)' : 'rgba(220,38,38,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fill();
  if (!mini) { g.beginPath(); g.arc(X(xs[xs.length - 1]), Y(ys[ys.length - 1]), 4, 0, 7); g.fillStyle = col; g.fill(); }
  return { up: up, pct: (ys[ys.length - 1] / ys[0] - 1) * 100 };
}
function pageHead() { return head(CUR.i, CUR.k); }

/* =============== فیلتر عکس =============== */
var FILTERS = [['اصلی', ''], ['سیاه‌وسفید', 'grayscale(1)'], ['قدیمی', 'sepia(.8) contrast(1.1)'], ['گرم', 'sepia(.3) saturate(1.4) hue-rotate(-10deg)'], ['سرد', 'hue-rotate(20deg) saturate(1.2) brightness(1.05)'], ['درخشان', 'brightness(1.2) contrast(1.1) saturate(1.3)'], ['دراماتیک', 'contrast(1.4) saturate(1.2) brightness(.9)'], ['رویایی', 'blur(1.2px) brightness(1.1) saturate(1.2)'], ['وینتیج', 'sepia(.5) contrast(.9) brightness(1.1)'], ['نئون', 'saturate(2) contrast(1.2) hue-rotate(300deg)'], ['طلوع', 'sepia(.4) saturate(1.6) hue-rotate(-20deg) brightness(1.1)'], ['یخی', 'hue-rotate(180deg) saturate(.8) brightness(1.1)'], ['معکوس', 'invert(1)'], ['فیلم', 'contrast(1.2) saturate(.8) sepia(.2)'], ['پاستل', 'saturate(.7) brightness(1.15) contrast(.9)'], ['سینمایی', 'contrast(1.25) saturate(.9) hue-rotate(-8deg) brightness(.95)']];
var PF = { img: null, f: 0, b: 100, c: 100, s: 100, bl: 0, vg: false };
function photoPage() {
  PF.img = null;
  $('p-feat').innerHTML = pageHead() + '<div class="box"><button class="btn g" data-b data-c="#4c8dff" data-do="pfpick">انتخاب عکس</button><canvas id="pfc" class="pvc" style="display:none"></canvas><div class="fl" id="pff">' + FILTERS.map(function (f, i) { return '<button data-b data-c="#4c8dff" data-do="pffil" data-id="' + i + '"' + (i === 0 ? ' class="on"' : '') + '>' + f[0] + '</button>'; }).join('') + '</div>' +
    '<div class="sl"><span>روشنایی</span><input type="range" min="50" max="150" value="100" data-pf="b"></div><div class="sl"><span>کنتراست</span><input type="range" min="50" max="150" value="100" data-pf="c"></div><div class="sl"><span>اشباع رنگ</span><input type="range" min="0" max="200" value="100" data-pf="s"></div><div class="sl"><span>محوی</span><input type="range" min="0" max="6" step=".5" value="0" data-pf="bl"></div><label style="font-size:13px"><input type="checkbox" data-pf="vg" style="width:auto;margin:0 0 0 8px">وینیت (تیره‌شدن لبه‌ها)</label>' +
    '<div class="pair" style="margin-top:10px"><button class="btn g" data-b data-c="#2ec4b6" data-do="pfsave">ذخیره در دستگاه</button><button class="btn g" data-b data-c="#4c8dff" data-do="pfdl">دانلود</button></div></div>';
  show('feat');
}
function pfRender() {
  if (!PF.img) return; var cv = $('pfc'), im = PF.img; cv.style.display = 'block'; cv.width = im.width; cv.height = im.height; var g = cv.getContext('2d');
  if (!('filter' in g)) { toast('مرورگر شما فیلتر را پشتیبانی نمی‌کند؛ مرورگر را به‌روز کنید'); }
  g.filter = [FILTERS[PF.f][1], 'brightness(' + PF.b + '%)', 'contrast(' + PF.c + '%)', 'saturate(' + PF.s + '%)', PF.bl > 0 ? 'blur(' + PF.bl + 'px)' : ''].join(' ').trim();
  g.drawImage(im, 0, 0); g.filter = 'none';
  if (PF.vg) { var r = g.createRadialGradient(im.width / 2, im.height / 2, Math.min(im.width, im.height) * .35, im.width / 2, im.height / 2, Math.max(im.width, im.height) * .75); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(0,0,0,.65)'); g.fillStyle = r; g.fillRect(0, 0, im.width, im.height); }
}
function pfExport(cb) { $('pfc').toBlob(function (b) { cb(b, 'coco-photo-' + Date.now() + '.jpg'); }, 'image/jpeg', 0.92); }

/* =============== ساخت کلیپ با ۵۰ انیمیشن =============== */
var S = Math.sin, C = Math.cos, PI = Math.PI;
var MOTIONS = [
  ['زوم به داخل', function (p) { return { s: 1 + .25 * p }; }], ['زوم به بیرون', function (p) { return { s: 1.25 - .25 * p }; }],
  ['حرکت به راست', function (p) { return { s: 1.15, x: -.06 + .12 * p }; }], ['حرکت به چپ', function (p) { return { s: 1.15, x: .06 - .12 * p }; }],
  ['حرکت به بالا', function (p) { return { s: 1.15, y: .06 - .12 * p }; }], ['حرکت به پایین', function (p) { return { s: 1.15, y: -.06 + .12 * p }; }],
  ['چرخش ساعتگرد', function (p) { return { s: 1.25, r: -.08 + .16 * p }; }], ['چرخش پادساعتگرد', function (p) { return { s: 1.25, r: .08 - .16 * p }; }],
  ['لرزش', function (p) { return { s: 1.1, x: S(p * 60) * .008, y: C(p * 53) * .008 }; }], ['ضربان', function (p) { return { s: 1 + .06 * S(p * PI * 4) }; }],
  ['چرخش افقی', function (p) { return { sx: Math.max(.05, Math.abs(C(p * PI))) , s: 1.05 }; }], ['ورود از چپ', function (p) { return { x: -(1 - Math.min(1, p / .4)) }; }],
  ['ورود از راست', function (p) { return { x: (1 - Math.min(1, p / .4)) }; }], ['ورود از بالا', function (p) { return { y: -(1 - Math.min(1, p / .4)) }; }],
  ['ورود از پایین', function (p) { return { y: (1 - Math.min(1, p / .4)) }; }], ['ظاهر شدن آرام', function (p) { return { a: Math.min(1, p / .4), s: 1.05 }; }],
  ['وضوح تدریجی', function (p) { return { b: (1 - Math.min(1, p / .5)) * 8, s: 1.05 }; }], ['زوم چرخشی', function (p) { return { s: 1 + .3 * p, r: .2 * (1 - p) }; }],
  ['پرش', function (p) { return { s: 1.08, y: -Math.abs(S(p * PI * 3)) * .03 * (1 - p) }; }], ['تاب‌خوردن', function (p) { return { s: 1.15, r: S(p * PI * 2) * .05 }; }],
  ['کج به چپ', function (p) { return { s: 1.15, r: -.07 * p }; }], ['کج به راست', function (p) { return { s: 1.15, r: .07 * p }; }],
  ['موج', function (p) { return { s: 1.12, x: S(p * PI * 2) * .03, y: S(p * PI * 3) * .02 }; }], ['گلیچ', function (p) { var k = Math.floor(p * 18); return { s: 1.1, x: ((S(k * 91.7) * 43758) % 1 - .5) * .03, y: ((S(k * 12.9) * 12345) % 1 - .5) * .02, a: k % 5 === 0 ? .8 : 1 }; }],
  ['سرگردان', function (p) { return { s: 1.12, x: .04 * S(p * PI), y: .03 * C(p * PI) }; }]
];
var EASES = [['نرم', function (p) { return p * p * (3 - 2 * p); }], ['تند', function (p) { return 1 - Math.pow(1 - p, 3); }]];
var ANIMS = []; MOTIONS.forEach(function (m) { EASES.forEach(function (e) { ANIMS.push([m[0] + ' (' + e[0] + ')', m[1], e[1]]); }); });
var CL = { imgs: [], dur: 3, size: '9:16', music: null };
function clipPage() {
  CL.imgs = [];
  $('p-feat').innerHTML = pageHead() + '<div class="box"><button class="btn g" data-b data-c="#4c8dff" data-do="clpick">افزودن عکس‌ها (تا ۱۰ عدد)</button><div id="cts" class="fl"></div>' +
    '<h3>انیمیشن (۵۰ مورد)</h3><select id="cla">' + ANIMS.map(function (a, i) { return '<option value="' + i + '">' + (i + 1) + '. ' + a[0] + '</option>'; }).join('') + '</select>' +
    '<h3>فیلتر</h3><select id="clf">' + FILTERS.map(function (f, i) { return '<option value="' + i + '">' + f[0] + '</option>'; }).join('') + '</select>' +
    '<h3>مدت هر عکس</h3><div class="row">' + [2, 3, 4, 5].map(function (d) { return '<button class="opt' + (d === 3 ? ' on' : '') + '" data-b data-c="#4c8dff" data-do="cldur" data-v="' + d + '">' + d + ' ثانیه</button>'; }).join('') + '</div>' +
    '<h3>اندازه</h3><div class="row">' + [['9:16', 'عمودی'], ['1:1', 'مربع'], ['16:9', 'افقی']].map(function (s, i) { return '<button class="opt' + (i === 0 ? ' on' : '') + '" data-b data-c="#4c8dff" data-do="clsz" data-v="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>' +
    '<button class="btn g" style="margin-bottom:10px" data-b data-c="#2ec4b6" data-do="clmus" id="clmb">افزودن موزیک (اختیاری)</button><div class="note">هنگام ساخت، صفحه را باز نگه دارید؛ ساخت کلیپ هم‌زمان با پخش انجام می‌شود.</div><button class="btn" data-b data-c="#8b5cf6" data-do="clgo">ساخت کلیپ</button><div id="clp"></div></div><div class="box" id="out" style="display:none"></div>';
  CL.dur = 3; CL.size = '9:16'; CL.music = null; show('feat');
}
function clThumbs() { var e = $('cts'); if (e) e.innerHTML = CL.imgs.map(function (im, i) { return '<span class="att"><img src="' + im.src + '" alt=""><button data-do="cldel" data-id="' + i + '">×</button></span>'; }).join(''); }
function clMime() { var L = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']; for (var i = 0; i < L.length; i++) if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(L[i])) return L[i]; return ''; }
function clDraw(g, W, H, img, anim, filt, p, amul) {
  var o = anim[1](anim[2](p)); g.save();
  var f = [filt, o.b ? 'blur(' + o.b.toFixed(1) + 'px)' : ''].join(' ').trim(); g.filter = f || 'none';
  g.globalAlpha = (o.a === undefined ? 1 : o.a) * amul;
  var cov = Math.max(W / img.width, H / img.height), s = (o.s || 1) * cov;
  g.translate(W / 2 + (o.x || 0) * W, H / 2 + (o.y || 0) * H); g.rotate(o.r || 0); g.scale(s * (o.sx === undefined ? 1 : o.sx), s); g.drawImage(img, -img.width / 2, -img.height / 2); g.restore();
}
function clGo() {
  if (!CL.imgs.length) { toast('حداقل یک عکس انتخاب کنید'); return; }
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) { toast('این مرورگر ساخت ویدئو را پشتیبانی نمی‌کند'); return; }
  var lite = isLite(), dims = { '9:16': lite ? [540, 960] : [720, 1280], '1:1': lite ? [540, 540] : [720, 720], '16:9': lite ? [960, 540] : [1280, 720] }[CL.size], W = dims[0], H = dims[1], fps = lite ? 15 : 24;
  var anim = ANIMS[+$('cla').value], filt = FILTERS[+$('clf').value][1], imgs = CL.imgs.slice(), dur = CL.dur * 1000, total = imgs.length * dur;
  var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var g = cv.getContext('2d'), stream = cv.captureStream(fps), au = null, ac = null;
  if (CL.music) { try { var AC = window.AudioContext || window.webkitAudioContext; ac = new AC(); var dst = ac.createMediaStreamDestination(); au = new Audio(URL.createObjectURL(CL.music)); ac.createMediaElementSource(au).connect(dst); dst.stream.getAudioTracks().forEach(function (t) { stream.addTrack(t); }); } catch (e) { au = null; } }
  var mime = clMime(), chunks = [], rec; try { rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: lite ? 1500000 : 3500000 } : {}); } catch (e) { toast('شروع ضبط ممکن نشد'); return; }
  rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
  rec.onstop = function () { if (au) au.pause(); if (ac) try { ac.close(); } catch (x) { } $('clp').innerHTML = ''; var blob = new Blob(chunks, { type: (rec.mimeType || mime || 'video/webm').split(';')[0] }); showResult(blob, 'video', 'coco-clip-' + Date.now() + (/mp4/.test(blob.type) ? '.mp4' : '.webm')); };
  $('clp').innerHTML = '<div class="gen"><div class="shapes"><i class="s1"></i><i class="s2"></i><i class="s3"></i><i class="s4"></i></div><div class="gt" id="clt">در حال ساخت کلیپ...</div><div class="prog"><i></i></div></div>';
  rec.start(); if (au) au.play().catch(function () { });
  var t0 = performance.now();
  (function frame(now) {
    var el = now - t0;
    if (el >= total) { rec.stop(); return; }
    var idx = Math.min(imgs.length - 1, Math.floor(el / dur)), local = el - idx * dur, p = local / dur;
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    if (idx > 0 && local < 400) { clDraw(g, W, H, imgs[idx - 1], anim, filt, 1, 1); clDraw(g, W, H, imgs[idx], anim, filt, p, local / 400); } else clDraw(g, W, H, imgs[idx], anim, filt, p, 1);
    var t = $('clt'); if (t) t.textContent = 'در حال ساخت کلیپ... ' + Math.round(el / total * 100) + '٪';
    requestAnimationFrame(frame);
  })(t0);
}

/* =============== ویرایش تگ موزیک (MP3 / ID3) =============== */
var TG = { buf: null, start: 0, tags: {}, cover: null, name: 'song.mp3' };
function u8cat(a) { var n = 0, i, o, p = 0; a.forEach(function (x) { n += x.length; }); o = new Uint8Array(n); a.forEach(function (x) { o.set(x, p); p += x.length; }); return o; }
function decText(b) {
  if (!b.length) return ''; var enc = b[0], d = b.subarray(1), lab = 'utf-8';
  if (enc === 0) lab = 'windows-1252'; else if (enc === 1) { if (d[0] === 0xFF && d[1] === 0xFE) { lab = 'utf-16le'; d = d.subarray(2); } else if (d[0] === 0xFE && d[1] === 0xFF) { lab = 'utf-16be'; d = d.subarray(2); } else lab = 'utf-16le'; } else if (enc === 2) lab = 'utf-16be';
  try { return new TextDecoder(lab).decode(d).replace(/\0+$/g, '').replace(/\0/g, ' / '); } catch (e) { return ''; }
}
function id3Parse(u) {
  var out = { tags: {}, start: 0, cover: null }; if (u[0] !== 0x49 || u[1] !== 0x44 || u[2] !== 0x33) return out;
  var ver = u[3], fl = u[5], size = ((u[6] & 127) << 21) | ((u[7] & 127) << 14) | ((u[8] & 127) << 7) | (u[9] & 127), end = 10 + size, pos = 10;
  out.start = end + ((fl & 16) ? 10 : 0);
  if (fl & 64) { var es = ver === 4 ? (((u[pos] & 127) << 21) | ((u[pos + 1] & 127) << 14) | ((u[pos + 2] & 127) << 7) | (u[pos + 3] & 127)) : (((u[pos] << 24) | (u[pos + 1] << 16) | (u[pos + 2] << 8) | u[pos + 3]) + 4); pos += es; }
  while (pos + 10 <= end) {
    var id = String.fromCharCode(u[pos], u[pos + 1], u[pos + 2], u[pos + 3]); if (!/^[A-Z0-9]{4}$/.test(id)) break;
    var fs = ver === 4 ? (((u[pos + 4] & 127) << 21) | ((u[pos + 5] & 127) << 14) | ((u[pos + 6] & 127) << 7) | (u[pos + 7] & 127)) : ((u[pos + 4] << 24) | (u[pos + 5] << 16) | (u[pos + 6] << 8) | u[pos + 7]);
    if (fs <= 0 || pos + 10 + fs > end) break;
    var body = u.subarray(pos + 10, pos + 10 + fs); pos += 10 + fs;
    if (id[0] === 'T' && id !== 'TXXX') out.tags[id] = decText(body);
    else if (id === 'APIC') {
      var enc = body[0], i = 1, mime = ''; while (i < body.length && body[i] !== 0) mime += String.fromCharCode(body[i++]); i++; i++;
      if (enc === 0 || enc === 3) { while (i < body.length && body[i] !== 0) i++; i++; } else { while (i + 1 < body.length && !(body[i] === 0 && body[i + 1] === 0)) i += 2; i += 2; }
      out.cover = { mime: mime && mime.indexOf('/') > -1 ? mime : 'image/jpeg', data: body.slice(i) };
    }
  }
  return out;
}
function u16(t) { var o = new Uint8Array(2 + t.length * 2), i; o[0] = 0xFF; o[1] = 0xFE; for (i = 0; i < t.length; i++) { o[2 + i * 2] = t.charCodeAt(i) & 255; o[3 + i * 2] = t.charCodeAt(i) >> 8; } return o; }
function id3Frame(id, body) { var h = new Uint8Array(10), n = body.length, i; for (i = 0; i < 4; i++) h[i] = id.charCodeAt(i); h[4] = (n >>> 24) & 255; h[5] = (n >>> 16) & 255; h[6] = (n >>> 8) & 255; h[7] = n & 255; return u8cat([h, body]); }
function id3Build(tags, cover) {
  var fr = []; Object.keys(tags).forEach(function (id) { if (tags[id]) fr.push(id3Frame(id, u8cat([new Uint8Array([1]), u16(tags[id])]))); });
  if (cover) { var m = []; for (var i = 0; i < cover.mime.length; i++) m.push(cover.mime.charCodeAt(i)); fr.push(id3Frame('APIC', u8cat([new Uint8Array([0].concat(m, [0, 3, 0])), cover.data]))); }
  var body = u8cat(fr), n = body.length, h = new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0, (n >>> 21) & 127, (n >>> 14) & 127, (n >>> 7) & 127, n & 127]);
  return u8cat([h, body]);
}
var TFIELDS = [['TIT2', 'نام آهنگ'], ['TPE1', 'هنرمند'], ['TALB', 'آلبوم'], ['TPE2', 'هنرمند آلبوم'], ['TCON', 'ژانر'], ['TYER', 'سال انتشار'], ['TRCK', 'شماره ترک']];
function tagPage() {
  TG = { buf: null, start: 0, tags: {}, cover: null, name: 'song.mp3' };
  $('p-feat').innerHTML = pageHead() + '<div class="box"><div class="note">فقط فایل MP3 پشتیبانی می‌شود. هیچ فایلی روی سرور آپلود نمی‌شود؛ همه‌چیز روی دستگاه شما انجام می‌شود.</div><button class="btn g" data-b data-c="#4c8dff" data-do="tgpick">انتخاب فایل MP3</button><div id="tgf"></div></div>';
  show('feat');
}
function tagForm() {
  var h = '<div style="display:flex;align-items:center;margin:12px 0"><div id="tgcv" style="width:84px;height:84px;border-radius:16px;background:var(--bg);overflow:hidden;flex:none;display:flex;align-items:center;justify-content:center;color:var(--mu);font-size:11px">بدون کاور</div><div style="flex:1;margin-right:12px"><button class="sm" data-b data-c="#4c8dff" data-do="tgcov">تغییر کاور</button><button class="sm bad" data-b data-c="#ff5c8a" data-do="tgrmc">حذف کاور</button></div></div>';
  TFIELDS.forEach(function (f) { h += '<input data-tg="' + f[0] + '" placeholder="' + f[1] + '" value="' + esc(TG.tags[f[0]] || (f[0] === 'TYER' ? TG.tags.TDRC || '' : '')) + '">'; });
  $('tgf').innerHTML = h + '<button class="btn" data-b data-c="#8b5cf6" data-do="tgsave">ذخیره MP3 جدید</button>'; tagCover();
}
function tagCover() { var e = $('tgcv'); if (!e) return; if (TG.cover) { var im = document.createElement('img'); im.style.cssText = 'width:100%;height:100%;object-fit:cover'; im.src = URL.createObjectURL(new Blob([TG.cover.data], { type: TG.cover.mime })); e.innerHTML = ''; e.appendChild(im); } else e.textContent = 'بدون کاور'; }

/* =============== زیرنویس (صوت ← Whisper ← SRT) =============== */
function encWav(f32, sr) {
  var n = f32.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), i;
  function ws(o, s) { for (var k = 0; k < s.length; k++) v.setUint8(o + k, s.charCodeAt(k)); }
  ws(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); ws(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); ws(36, 'data'); v.setUint32(40, n * 2, true);
  for (i = 0; i < n; i++) { var s = Math.max(-1, Math.min(1, f32[i])); v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7FFF, true); }
  return b;
}
function toWav16k(file) {
  var AC = window.AudioContext || window.webkitAudioContext, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  return file.arrayBuffer().then(function (buf) { return new Promise(function (res, rej) { new AC().decodeAudioData(buf, res, rej); }); }).then(function (ab) {
    if (ab.duration > 180) throw new Error('حداکثر مدت ۳ دقیقه است');
    var off = new OAC(1, Math.ceil(ab.duration * 16000), 16000), s = off.createBufferSource(); s.buffer = ab; s.connect(off.destination); s.start();
    return new Promise(function (res, rej) { var r = off.startRendering(); if (r && r.then) r.then(res, rej); else off.oncomplete = function (e) { res(e.renderedBuffer); }; });
  }).then(function (rb) { return encWav(rb.getChannelData(0), 16000); });
}
function subPage() {
  $('p-feat').innerHTML = pageHead() + '<div class="box">' + (audioHas('stt') ? mp('audio', 'fm', 'stt', true) : '<div class="note">مدل «گفتار به متن» (مثلاً Whisper در Groq) فعال نیست: «در انتظار اتصال سرویس».</div>') + '<div class="note" style="margin-top:8px">فایل ویدئو یا صوت (تا ۳ دقیقه) را انتخاب کنید؛ صدا روی دستگاه استخراج می‌شود و زیرنویس SRT ساخته می‌شود.</div><button class="btn" data-b data-c="#ff9a3c" data-do="subpick">انتخاب ویدئو / صوت</button><textarea id="srt" placeholder="زیرنویس اینجا نمایش داده می‌شود" style="margin-top:10px;min-height:160px;direction:ltr;text-align:left"></textarea><div class="pair"><button class="btn g" data-b data-c="#6c5cff" data-do="srtcopy">کپی</button><button class="btn g" data-b data-c="#4c8dff" data-do="srtdl">دانلود SRT</button></div></div><div class="box" id="out" style="display:none"></div>';
  show('feat');
}
function subRun(file) {
  var mid = getPick('fm'); if (!mid) { toast('مدل گفتار به متن فعال نیست'); return; }
  outLoad(['در حال استخراج صدا...', 'در حال ساخت زیرنویس...', 'لمس نهایی...']);
  toWav16k(file).then(function (wav) {
    var fr = new FileReader(); return new Promise(function (res) { fr.onload = function () { res(fr.result); }; fr.readAsDataURL(new Blob([wav], { type: 'audio/wav' })); });
  }).then(function (du) { return api('POST', '/api/audio/stt', { model_id: +mid, audio: du, fmt: 'srt' }); })
    .then(function (j) { clearInterval(GT); $('out').style.display = 'none'; $('srt').value = j.text || ''; if (!j.text) toast('صدایی تشخیص داده نشد'); })
    .catch(function (e) { outBox('<div class="note">' + esc(e.message || 'تبدیل ناموفق بود') + '</div>'); });
}

/* =============== ارز =============== */
var FX = { tab: 'crypto', list: { crypto: [], world: [] }, d: null };
var SPK = {};
function fxPage() {
  stopTimers(); FX.d = null;
  $('p-feat').innerHTML = pageHead() + '<div class="pair"><button class="btn' + (FX.tab === 'crypto' ? '' : ' g') + '" data-b data-c="#e9a319" data-do="fxtab" data-v="crypto">ارز دیجیتال</button><button class="btn' + (FX.tab === 'world' ? '' : ' g') + '" data-b data-c="#e9a319" data-do="fxtab" data-v="world">ارزهای جهانی</button></div><div class="note" style="margin-top:10px">' + (FX.tab === 'crypto' ? 'قیمت‌ها به تومان و حدوداً هر یک دقیقه به‌روز می‌شوند (CoinGecko).' : 'قیمت هر واحد ارز به تومان؛ منبع رایگان تقریباً روزی یک‌بار به‌روز می‌شود (Frankfurter).') + '</div><div id="fxl">در حال دریافت...</div>';
  show('feat'); fxLoad(); FXT = setInterval(fxLoad, 30000);
}
function fxLoad() {
  api('GET', '/api/fx/usd-toman').then(function (u) {
    FX.usdToman = Number(u.rate);
    if (!FX.usdToman || !isFinite(FX.usdToman)) throw new Error('نرخ تبدیل دلار معتبر نیست');
    return api('GET', '/api/fx/' + FX.tab);
  }).then(function (j) {
    var rows = FX.tab === 'crypto' ? j.coins : j.rates.slice();
    if (FX.tab === 'world') rows.unshift({ code: 'USD', name: 'دلار آمریکا', price: 1, change: null, chart: false });
    FX.list[FX.tab] = rows; var e = $('fxl'); if (!e || FX.d) return;
    SPK = {};
    e.innerHTML = rows.map(function (c, i) {
      var id = FX.tab === 'crypto' ? c.id : c.code; SPK[id] = c.spark;
      return '<button class="fxrow" style="animation-delay:' + Math.min(i, 12) * 35 + 'ms" data-b data-c="#e9a319" data-do="fxopen" data-id="' + esc(id) + '">' + (c.img ? '<img src="' + esc(c.img) + '" alt="" referrerpolicy="no-referrer">' : '<span class="cd2">' + esc(FX.tab === 'crypto' ? c.symbol : c.code) + '</span>') + '<span class="nm"><b>' + esc(c.name) + '</b><small>' + esc(FX.tab === 'crypto' ? c.symbol : c.code) + '</small></span>' + (FX.tab === 'crypto' ? '<canvas data-sp="' + esc(id) + '"></canvas>' : '') + '<span class="pr"><b>' + fmtN(c.price * FX.usdToman, 0) + ' تومان</b>' + chgHtml(c.change) + '</span></button>';
    }).join('') || '<div class="empty">داده‌ای نیست</div>';
    [].forEach.call(e.querySelectorAll('canvas[data-sp]'), function (cv) { var a = SPK[cv.getAttribute('data-sp')] || []; drawChart(cv, a.map(function (v, k) { return [k, v]; }), true); });
  }).catch(function (err) { var e = $('fxl'); if (e) e.innerHTML = '<div class="note">' + esc(err.message) + '</div>'; });
}
function fxOpen(id) {
  var it = (FX.list[FX.tab] || []).filter(function (c) { return (FX.tab === 'crypto' ? c.id : c.code) === id; })[0]; if (!it) return;
  FX.d = { kind: FX.tab, id: id, it: it, days: FX.tab === 'crypto' ? 1 : 7, pts: [] };
  stopTimers();
  var rng = FX.tab === 'crypto' ? [[1, '۲۴ ساعت'], [7, '۷ روز'], [30, '۳۰ روز']] : [[7, '۷ روز'], [30, '۳۰ روز']];
  $('p-feat').innerHTML = '<button class="sm" data-b data-c="#e9a319" data-do="fxback" style="margin-bottom:10px">بازگشت</button><div class="box"><div style="display:flex;align-items:center"><div style="flex:1"><b style="font-size:16px">' + esc(it.name) + '</b><br><small style="color:var(--mu)">' + esc(FX.tab === 'crypto' ? it.symbol : it.code) + '</small></div><div><div class="big" id="fxp">' + fmtN(it.price * FX.usdToman, 0) + ' تومان</div><div id="fxc" style="direction:ltr;text-align:right">' + chgHtml(it.change, 1) + '</div></div></div>' +
    '<div class="fl" id="fxr">' + rng.map(function (r, i) { return '<button data-b data-c="#e9a319" data-do="fxrng" data-v="' + r[0] + '"' + (i === 0 ? ' class="on"' : '') + '>' + r[1] + '</button>'; }).join('') + '</div><canvas class="chart" id="fxcv"></canvas><div class="stg" id="fxs"></div>' + (FX.tab === 'world' ? '<small style="color:var(--mu)">نرخ ارزهای جهانی روزی یک‌بار به‌روز می‌شود.</small>' : '<small style="color:var(--mu)">نمودار زنده هر ۳۰ ثانیه به‌روز می‌شود.</small>') + '</div>';
  fxChart(); fxStats();
  FXT = setInterval(fxTick, 60000);
}
function fxStats() {
  var it = FX.d.it, h = '';
  if (FX.d.kind === 'crypto') h = '<div class="sc">بیشترین ۲۴س<br><b>' + fmtN(it.high * FX.usdToman, 0) + ' تومان</b></div><div class="sc">کمترین ۲۴س<br><b>' + fmtN(it.low * FX.usdToman, 0) + ' تومان</b></div>';
  else h = '<div class="sc">قیمت هر واحد<br><b>' + fmtN(it.price * FX.usdToman, 0) + ' تومان</b></div><div class="sc">تغییر نسبت به روز قبل<br>' + chgHtml(it.change) + '</div>';
  if ($('fxs')) $('fxs').innerHTML = h;
}
function fxChart() {
  var d = FX.d; if (!d) return;
  if (d.kind === 'world' && d.id === 'USD') {
    var cv = $('fxcv'); if (cv) drawChart(cv, [], false);
    return;
  }
  api('GET', '/api/fx/' + (d.kind === 'crypto' ? 'crypto/' : 'world/') + encodeURIComponent(d.id) + '?days=' + d.days).then(function (j) {
    d.pts = (j.points || []).map(function (p) { return [p[0], p[1] * FX.usdToman]; });
    var cv = $('fxcv'); if (!cv) return; var r = drawChart(cv, d.pts, false);
    if (r && $('fxc')) $('fxc').innerHTML = chgHtml(r.pct, 1);
  }).catch(function () { var cv = $('fxcv'); if (cv) drawChart(cv, [], false); });
}
function fxTick() {
  var d = FX.d;
  if (!d) return;

  api('GET', '/api/fx/usd-toman').then(function (u) {
    FX.usdToman = Number(u.rate);
    if (!FX.usdToman || !isFinite(FX.usdToman)) throw new Error('نرخ تبدیل نامعتبر است');
    return api('GET', '/api/fx/' + (d.kind === 'crypto' ? 'crypto' : 'world'));
  }).then(function (j) {
    if (!FX.d || FX.d.id !== d.id || FX.d.kind !== d.kind) return;

    var it;
    if (d.kind === 'crypto') {
      it = (j.coins || []).filter(function (c) { return c.id === d.id; })[0];
    } else {
      it = d.id === 'USD'
        ? { code: 'USD', name: 'دلار آمریکا', price: 1, change: null }
        : (j.rates || []).filter(function (c) { return c.code === d.id; })[0];
    }

    if (!it) return;
    d.it = it;

    if ($('fxp')) $('fxp').textContent = fmtN(it.price * FX.usdToman, 0) + ' تومان';
    if ($('fxc')) $('fxc').innerHTML = chgHtml(it.change, 1);

    if (d.kind === 'crypto' && d.days === 1 && d.pts.length) {
      d.pts.push([Date.now(), it.price * FX.usdToman]);
      var r = drawChart($('fxcv'), d.pts, false);
      if (r && $('fxc')) $('fxc').innerHTML = chgHtml(r.pct, 1);
    }

    fxStats();
  }).catch(function () {});
}

/* =============== طلا و نقره (وال‌گلد) =============== */
var GD = { sym: 'GLD_18C_750TMN', range: '24h', mk: [], pts: [] };
function goldPage() {
  stopTimers();
  $('p-feat').innerHTML = pageHead() + '<div style="margin:-4px 0 10px"><span class="tag nw" style="position:static;display:inline-block">جدید</span></div><div id="gm">در حال دریافت...</div><div class="box" id="gbox" style="display:none"><b id="gnm"></b><div class="big" id="gp" style="font-size:23px;margin-top:4px"></div><div id="gc" style="direction:ltr;text-align:right"></div><div class="fl" id="gr">' + [['1h', '۱ ساعت'], ['24h', '۲۴ ساعت'], ['7d', '۷ روز']].map(function (r) { return '<button data-b data-c="#e9a319" data-do="grng" data-v="' + r[0] + '"' + (r[0] === GD.range ? ' class="on"' : '') + '>' + r[1] + '</button>'; }).join('') + '</div><canvas class="chart" id="gcv"></canvas><small style="color:var(--mu)">قیمت آخرین معامله بازار وال‌گلد؛ نمودار با ذخیره قیمت‌ها در طول زمان کامل می‌شود.</small></div>' +
    '<div class="box" id="gcalc" style="display:none"><h3>ماشین‌حساب</h3><input id="gg" type="number" step="0.001" placeholder="مقدار (گرم)"><input id="gt" type="number" placeholder="مبلغ (تومان)"><div class="pair"><button class="btn" data-b data-c="#e9a319" data-do="gtrade" data-v="buy">خرید</button><button class="btn g" data-b data-c="#e9a319" data-do="gtrade" data-v="sell">فروش</button></div><button class="btn g" style="margin-top:8px" data-b data-c="#e9a319" data-do="gwallet">کیف پول</button></div>';
  show('feat'); goldLoad(true); FXT = setInterval(function () { goldLoad(false); }, 30000);
}
function goldLoad(first) {
  api('GET', '/api/gold/markets').then(function (j) {
    GD.mk = j.markets || []; var m = GD.mk.filter(function (x) { return x.symbol === GD.sym; })[0] || GD.mk[0]; if (!m) { $('gm').innerHTML = '<div class="empty">بازاری یافت نشد</div>'; return; }
    GD.sym = m.symbol;
    $('gm').innerHTML = '<div class="fl">' + GD.mk.map(function (x) { return '<button class="' + (x.symbol === GD.sym ? 'on' : '') + '" data-b data-c="#e9a319" data-do="gsym" data-id="' + esc(x.symbol) + '">' + esc(x.name || x.symbol) + '</button>'; }).join('') + '</div>';
    $('gbox').style.display = 'block'; $('gcalc').style.display = 'block'; $('gnm').textContent = (m.name || m.symbol) + ' (هر گرم)';
    $('gp').textContent = fmtN(m.last, 0) + ' تومان'; $('gc').innerHTML = chgHtml(m.change, 1);
    if (first || true) goldChart();
  }).catch(function (e) { var g = $('gm'); if (g) g.innerHTML = '<div class="note">' + esc(e.message) + '</div>'; });
}
function goldChart() {
  api('GET', '/api/gold/history?symbol=' + encodeURIComponent(GD.sym) + '&range=' + GD.range).then(function (j) { var cv = $('gcv'); if (!cv) return; var r = drawChart(cv, j.points || [], false); if (r && $('gc')) $('gc').innerHTML = chgHtml(r.pct, 1); }).catch(function () { });
}
function walletPage() {
  infoPage('کیف پول طلا', '<div id="wl">در حال دریافت...</div>');
  api('GET', '/api/gold/wallet').then(function (j) { $('wl').innerHTML = '<div class="stg"><div class="sc">طلا<br><b>' + fmtN(j.gold, 3) + ' گرم</b></div><div class="sc">نقره<br><b>' + fmtN(j.silver, 3) + ' گرم</b></div></div><div class="note" style="margin-top:10px">' + esc(j.note || '') + '</div>'; }).catch(function (e) { $('wl').textContent = e.message; });
}

/* =============== رویدادها =============== */
document.addEventListener('input', function (e) {
  var t = e.target; if (!t || !t.getAttribute) return;
  var k = t.getAttribute('data-pf'); if (k) { PF[k] = k === 'vg' ? t.checked : +t.value; pfRender(); return; }
  if (t.id === 'gg' || t.id === 'gt') { var m = GD.mk.filter(function (x) { return x.symbol === GD.sym; })[0]; if (!m || !m.last) return; if (t.id === 'gg') $('gt').value = t.value ? Math.round(+t.value * m.last) : ''; else $('gg').value = t.value ? (+t.value / m.last).toFixed(3) : ''; }
});
document.addEventListener('click', function (e) {
  var b = e.target.closest ? e.target.closest('[data-do]') : null; if (!b) return;
  var d = b.getAttribute('data-do'), id = b.getAttribute('data-id'), v = b.getAttribute('data-v');
  if (d === 'pfpick') pickMulti('image/*', false, function (a) { loadImg(a[0], 1600, function (im) { PF.img = im; PF.f = 0; PF.b = PF.c = PF.s = 100; PF.bl = 0; PF.vg = false; pfRender(); }); });
  else if (d === 'pffil') { PF.f = +id; [].forEach.call($('pff').children, function (x, i) { x.className = i === PF.f ? 'on' : ''; }); pfRender(); }
  else if (d === 'pfsave' || d === 'pfdl') { if (!PF.img) { toast('ابتدا عکس را انتخاب کنید'); return; } pfExport(function (bl, nm) { if (d === 'pfdl') dl(bl, nm); else idbPut({ name: nm, type: bl.type, blob: bl, created: Date.now() }).then(function () { return saveAs(bl, nm); }).then(function () { toast('ذخیره شد'); }, function (x) { toast(x.message); }); }); }
  else if (d === 'clpick') pickMulti('image/*', true, function (a) { var left = 10 - CL.imgs.length; a.slice(0, left).forEach(function (f) { loadImg(f, 1280, function (im) { CL.imgs.push(im); clThumbs(); }); }); });
  else if (d === 'cldel') { CL.imgs.splice(+id, 1); clThumbs(); }
  else if (d === 'cldur') { CL.dur = +v; [].forEach.call(b.parentNode.children, function (x) { x.className = 'opt'; }); b.className = 'opt on'; }
  else if (d === 'clsz') { CL.size = v; [].forEach.call(b.parentNode.children, function (x) { x.className = 'opt'; }); b.className = 'opt on'; }
  else if (d === 'clmus') pickMulti('audio/*', false, function (a) { CL.music = a[0]; $('clmb').textContent = 'موزیک: ' + a[0].name.slice(0, 24); });
  else if (d === 'clgo') clGo();
  else if (d === 'tgpick') pickMulti('audio/mpeg,.mp3', false, function (a) { var f = a[0]; if (!/\.mp3$/i.test(f.name) && f.type !== 'audio/mpeg') { toast('فقط فایل MP3 پشتیبانی می‌شود'); return; } if (f.size > 60e6) { toast('حجم فایل حداکثر ۶۰ مگابایت'); return; } f.arrayBuffer().then(function (ab) { var u = new Uint8Array(ab), p = id3Parse(u); TG = { buf: u, start: p.start, tags: p.tags, cover: p.cover, name: f.name }; tagForm(); }); });
  else if (d === 'tgcov') pickMulti('image/*', false, function (a) { loadImg(a[0], 700, function (im, cv) { cv.toBlob(function (bl) { bl.arrayBuffer().then(function (ab) { TG.cover = { mime: 'image/jpeg', data: new Uint8Array(ab) }; tagCover(); }); }, 'image/jpeg', 0.88); }); });
  else if (d === 'tgrmc') { TG.cover = null; tagCover(); }
  else if (d === 'tgsave') {
    var tags = {}; [].forEach.call(document.querySelectorAll('[data-tg]'), function (i) { var val = i.value.trim(); if (val) tags[i.getAttribute('data-tg')] = val; });
    var out = u8cat([id3Build(tags, TG.cover), TG.buf.subarray(TG.start)]), bl = new Blob([out], { type: 'audio/mpeg' }), nm = (tags.TPE1 && tags.TIT2 ? tags.TPE1 + ' - ' + tags.TIT2 : TG.name.replace(/\.mp3$/i, '')).replace(/[\\/:*?"<>|]+/g, '_') + '.mp3';
    idbPut({ name: nm, type: 'audio/mpeg', blob: bl, created: Date.now() }).catch(function () { }).then(function () { return saveAs(bl, nm); }).then(function () { toast('فایل جدید ذخیره شد'); });
  }
  else if (d === 'subpick') pickMulti('video/*,audio/*', false, function (a) { if (a[0].size > 80e6) { toast('حجم فایل حداکثر ۸۰ مگابایت'); return; } subRun(a[0]); });
  else if (d === 'srtcopy') { var s1 = $('srt'); if (s1 && s1.value) copyText(s1.value); }
  else if (d === 'srtdl') { var s2 = $('srt'); if (s2 && s2.value) dl(new Blob([s2.value], { type: 'application/x-subrip' }), 'coco-subtitle.srt'); }
  else if (d === 'fxtab') { FX.tab = v; fxPage(); }
  else if (d === 'fxopen') fxOpen(id);
  else if (d === 'fxback') { FX.d = null; fxPage(); }
  else if (d === 'fxrng') { FX.d.days = +v; [].forEach.call($('fxr').children, function (x) { x.className = x === b ? 'on' : ''; }); fxChart(); }
  else if (d === 'gsym') { GD.sym = id; goldLoad(true); }
  else if (d === 'grng') { GD.range = v; [].forEach.call($('gr').children, function (x) { x.className = x === b ? 'on' : ''; }); goldChart(); }
  else if (d === 'gtrade') toast('خرید و فروش مستقیم برای کاربران بزودی فعال می‌شود');
  else if (d === 'gwallet') walletPage();
});
