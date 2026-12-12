const express = require('express');
const rateLimit = require('express-rate-limit');
const db = require('../db');
const A = require('../auth');
const E = require('../edu');
const { ah, int } = require('../util');
const r = express.Router();
r.get('/edu/sections', A.requireAuth, (req, res) => {
  res.json({ sections: Object.keys(E.SECTIONS).map((k) => ({ id: k, name: E.SECTIONS[k].name, desc: E.SECTIONS[k].desc, grades: E.SECTIONS[k].grades })) });
});
// فهرست فقط لینک پخش را برمی‌گرداند؛ لینک دانلود در این پاسخ نیست
r.get('/edu/resources', A.requireAuth, ah(async (req, res) => {
  const s = E.SECTIONS[req.query.section];
  if (!s) return res.status(400).json({ error: 'بخش نامعتبر' });
  const grade = s.grades.indexOf(req.query.grade) > -1 ? req.query.grade : null;
  const kind = ['video', 'podcast', 'pdf'].indexOf(req.query.kind) > -1 ? req.query.kind : null;
  const x = await db.q(`SELECT id,grade,kind,title,url,(download_url IS NOT NULL) AS has_download FROM resources
    WHERE section=$1 AND ($2::text IS NULL OR grade IS NULL OR grade=$2) AND ($3::text IS NULL OR kind=$3) ORDER BY id DESC LIMIT 100`, [req.query.section, grade, kind]);
  res.json({ resources: x.rows });
}));
r.get('/edu/resource/:id', A.requireAuth, ah(async (req, res) => {
  const id = int(req.params.id);
  const x = id && await db.one('SELECT id,kind,title,url,(download_url IS NOT NULL) AS has_download FROM resources WHERE id=$1', [id]);
  if (!x) return res.status(404).json({ error: 'یافت نشد' });
  res.json({ resource: x });
}));
// فقط با درخواست صریح کاربر، لینک مستقیم دانلود از منبع به خود کاربر داده می‌شود؛ فایل روی سرور دانلود/ذخیره نمی‌شود
r.post('/edu/resources/:id/download', A.requireAuth, rateLimit({ windowMs: 60000, max: 20, keyGenerator: (req) => 'u' + req.user.id, message: { error: 'درخواست زیاد است' } }), ah(async (req, res) => {
  const id = int(req.params.id);
  const x = id && await db.one('SELECT download_url FROM resources WHERE id=$1', [id]);
  if (!x || !x.download_url) return res.status(404).json({ error: 'لینک دانلودی برای این مورد ثبت نشده است' });
  res.json({ url: x.download_url });
}));
module.exports = r;
