const r = require('express').Router();
const rateLimit = require('express-rate-limit');
const db = require('../db');
const A = require('../auth');
const { ah } = require('../util');
const push = require('../push');
const all = async (s, p) => (await db.q(s, p)).rows;
const admin = () => db.one('SELECT id FROM users WHERE email=$1', [A.adminEmail()]);
const has = (u, s) => String(u.blocked || '').split(',').includes(s);
const gate = (req, res, next) => (has(req.user, 'msg') && Number(req.body && req.body.to) !== 0 ? res.status(403).json({ error: 'دسترسی شما به پیام‌رسان محدود شده است' }) : next());
r.use('/msgr', A.requireAuth, rateLimit({ windowMs: 60000, max: 600, keyGenerator: (q) => 'm' + q.user.id }));
r.use('/msgr', (q, res, next) => db.q('UPDATE users SET last_seen=now() WHERE id=$1', [q.user.id]).then(() => next(), next));
const ONLINE = "(NOT u.hide_seen AND u.last_seen>now()-interval '45 seconds')";
r.get('/msgr/peer/:id', ah(async (q, res) => res.json(await db.one(`SELECT u.name,u.username,u.verified,u.bio,${ONLINE} AS online,CASE WHEN u.hide_seen THEN NULL ELSE u.last_seen END AS seen FROM users u WHERE u.id=$1`, [+q.params.id || 0]) || {})));
r.post('/msgr/settings', ah(async (q, res) => {
  const b = q.body || {};
  if (typeof b.bio === 'string') await db.q('UPDATE users SET bio=$1 WHERE id=$2', [b.bio.slice(0, 140), q.user.id]);
  if (typeof b.hide_seen === 'boolean') await db.q('UPDATE users SET hide_seen=$1 WHERE id=$2', [b.hide_seen, q.user.id]);
  res.json(await db.one('SELECT bio,hide_seen FROM users WHERE id=$1', [q.user.id]));
}));
r.get('/msgr/me', ah(async (q,res)=>{const a=await admin();res.json({id:q.user.id,username:q.user.username,admin:q.user.is_admin,support_id:a&&a.id||null,name:q.user.name||''});}));
r.post('/msgr/username', ah(async (q, res) => {
  const u = String(q.body.u || '').toLowerCase();
  if (!/^[a-z][a-z0-9_]{3,19}$/.test(u) || /^(admin|support|coco)/.test(u)) return res.status(400).json({ error: '۴ تا ۲۰ نویسه انگلیسی، عدد یا _ (شروع با حرف)' });
  if (await db.one('SELECT id FROM users WHERE lower(username)=$1 AND id<>$2', [u, q.user.id])) return res.status(409).json({ error: 'این نام کاربری گرفته شده' });
  await db.q('UPDATE users SET username=$1 WHERE id=$2', [u, q.user.id]);
  res.json({ ok: true });
}));
r.get('/msgr/find', ah(async (q, res) => {
  const u = await db.one('SELECT id,username,verified FROM users WHERE lower(username)=$1', [String(q.query.u || '').replace('@', '').toLowerCase()]);
  if (!u) return res.status(404).json({ error: 'کاربری پیدا نشد' });
  res.json(u);
}));
// ذخیره دائمی پیام؛ صف قدیمی صرفاً برای سازگاری نسخه‌های قبلی نگه داشته می‌شود.
r.post('/msgr/send', gate, ah(async (q,res)=>{
  const b=q.body||{}, to=(b.to===0||b.to==='0')?(await admin()||{}).id:Number(b.to);
  const text=String(b.text||'').slice(0,4000);
  const img=typeof b.img==='string'&&/^data:image\/(jpeg|png|webp);base64,/.test(b.img)&&b.img.length<700000?b.img:'';
  const clientId=typeof b.client_id==='string'&&/^[a-zA-Z0-9._:-]{8,100}$/.test(b.client_id)?b.client_id:null;
  if(!Number.isSafeInteger(to)||to<=0||to===q.user.id||(!text.trim()&&!img))return res.status(400).json({error:'گیرنده یا محتوای پیام معتبر نیست'});
  const recipient=await db.one('SELECT id FROM users WHERE id=$1 AND status=$2',[to,'active']);
  if(!recipient)return res.status(404).json({error:'حساب گیرنده پیدا نشد یا فعال نیست'});
  const key=[Number(q.user.id),Number(to)].sort((a,b)=>a-b).join(':');
  const body={text,img,support:b.to===0||b.to==='0'};
  let inserted=false, legacyId=null;
  const saved=await db.transaction(async tx=>{
    let row=clientId?await tx.one('SELECT id,sender_id,recipient_id,body,status,created_at,delivered_at,read_at,client_id,legacy_mq_id FROM dm_messages WHERE sender_id=$1 AND client_id=$2',[q.user.id,clientId]):null;
    if(!row){
      row=await tx.one(`INSERT INTO dm_messages(conversation_key,sender_id,recipient_id,client_id,body)
        VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING
        RETURNING id,sender_id,recipient_id,body,status,created_at,delivered_at,read_at,client_id`,[key,q.user.id,to,clientId,body]);
      if(row){inserted=true; const mq=await tx.one('INSERT INTO mq(src,dst,body) VALUES($1,$2,$3) RETURNING id',[q.user.id,to,body]);legacyId=mq&&mq.id;if(legacyId)await tx.q('UPDATE dm_messages SET legacy_mq_id=$1 WHERE id=$2',[legacyId,row.id]);}
      if(!row&&clientId)row=await tx.one('SELECT id,sender_id,recipient_id,body,status,created_at,delivered_at,read_at,client_id,legacy_mq_id FROM dm_messages WHERE sender_id=$1 AND client_id=$2',[q.user.id,clientId]);
    }
    return row;
  });
  if(!saved)return res.status(500).json({error:'ذخیره پیام انجام نشد'});
  if(inserted){
    const preview=text.trim()?text.trim().slice(0,120):'یک تصویر برای شما فرستاده شد';
    push.send(to,{title:'پیام جدید از @'+String(q.user.username||'کاربر'),body:preview,url:'/?open=msgr&from='+encodeURIComponent(String(q.user.id))}).catch(e=>console.warn('ارسال اعلان پیام ناموفق بود:',e.message));
  }
  res.json({ok:true,message:saved,message_id:saved.id,created_at:saved.created_at,legacy_id:legacyId});
}));

// دریافت پیام‌های تازه: تحویل ثبت می‌شود، اما هیچ پیام دائمی حذف نمی‌شود.
r.get('/msgr/pending',ah(async(q,res)=>{
 const items=await all(`UPDATE dm_messages SET delivered_at=COALESCE(delivered_at,now()),status='delivered'
 WHERE recipient_id=$1 AND delivered_at IS NULL RETURNING id,sender_id,recipient_id,body,status,created_at,delivered_at,read_at,client_id,legacy_mq_id`,[q.user.id]);
 res.json({items});
}));

r.get('/msgr/threads',ah(async(q,res)=>{
 const items=await all(`SELECT DISTINCT ON(peer_id) peer_id,online,username,verified,last_id,last_sender_id,body,created_at,legacy_mq_id,unread FROM(
 SELECT CASE WHEN m.sender_id=$1 THEN m.recipient_id ELSE m.sender_id END peer_id,${ONLINE} online,u.username,u.verified,
 m.id last_id,m.sender_id last_sender_id,m.body,m.created_at,m.legacy_mq_id,
 (SELECT count(*)::int FROM dm_messages x WHERE x.sender_id=CASE WHEN m.sender_id=$1 THEN m.recipient_id ELSE m.sender_id END AND x.recipient_id=$1 AND x.read_at IS NULL) unread
 FROM dm_messages m JOIN users u ON u.id=CASE WHEN m.sender_id=$1 THEN m.recipient_id ELSE m.sender_id END
 WHERE m.sender_id=$1 OR m.recipient_id=$1) t ORDER BY peer_id,last_id DESC`,[q.user.id]);
 items.sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));res.json({items});
}));

r.get('/msgr/history/:peer',ah(async(q,res)=>{
 const peer=Number(q.params.peer),limit=Math.min(200,Math.max(1,Number(q.query.limit)||100)),before=Number(q.query.before_id)||null;
 if(!Number.isSafeInteger(peer)||peer<=0||peer===q.user.id)return res.status(400).json({error:'شناسه گفتگو معتبر نیست'});
 if(!await db.one('SELECT id FROM users WHERE id=$1 AND status=$2',[peer,'active']))return res.status(404).json({error:'کاربر پیدا نشد'});
 if(!before){
  await db.q(`UPDATE dm_messages SET delivered_at=COALESCE(delivered_at,now()),status='delivered' WHERE sender_id=$1 AND recipient_id=$2 AND delivered_at IS NULL`,[peer,q.user.id]);
  await db.q(`UPDATE dm_messages SET read_at=COALESCE(read_at,now()),delivered_at=COALESCE(delivered_at,now()),status='read' WHERE sender_id=$1 AND recipient_id=$2 AND read_at IS NULL`,[peer,q.user.id]);
 }
 const rows=await all(`SELECT id,sender_id,recipient_id,body,status,created_at,delivered_at,read_at,client_id,legacy_mq_id FROM dm_messages
 WHERE ((sender_id=$1 AND recipient_id=$2) OR (sender_id=$2 AND recipient_id=$1)) AND ($4::bigint IS NULL OR id<$4)
 ORDER BY id DESC LIMIT $3`,[q.user.id,peer,limit+1,before]);
 const has_more=rows.length>limit;if(has_more)rows.pop();rows.reverse();res.json({peer_id:peer,messages:rows,has_more,next_before:rows.length?rows[0].id:null});
}));
r.get('/msgr/status/:peer',ah(async(q,res)=>{const peer=Number(q.params.peer);if(!Number.isSafeInteger(peer)||peer<=0)return res.status(400).json({error:'شناسه نامعتبر'});res.json({items:await all('SELECT id,status,delivered_at,read_at FROM dm_messages WHERE sender_id=$1 AND recipient_id=$2 ORDER BY id DESC LIMIT 100',[q.user.id,peer])});}));

r.get('/msgr/inbox', ah(async (q, res) => {
  const device = String(q.query.device_id || ('legacy:' + q.user.id)).slice(0, 80);
  const items = await all(
    `SELECT m.id,m.src,m.body,m.created_at,u.username,u.verified,(u.email=$2) AS dev
       FROM mq m JOIN users u ON u.id=m.src
      WHERE m.dst=$1 AND NOT EXISTS (
        SELECT 1 FROM mq_receipts r WHERE r.message_id=m.id AND r.user_id=$1 AND r.device_id=$3
      ) ORDER BY m.id ASC LIMIT 50`,
    [q.user.id, A.adminEmail(), device]
  );
  res.json({ items });
}));
r.get('/msgr/status', ah(async (q, res) => {
  const ids = String(q.query.ids || '').split(',').map(Number).filter((n) => Number.isSafeInteger(n) && n > 0).slice(0, 50);
  if (!ids.length) return res.json({ items: [] });
  const items = await all(
    `SELECT m.id,(COUNT(r.message_id)>0) AS delivered
       FROM mq m LEFT JOIN mq_receipts r ON r.message_id=m.id
      WHERE m.src=$1 AND m.id=ANY($2::int[]) GROUP BY m.id`,
    [q.user.id, ids]
  );
  res.json({ items });
}));
r.post('/msgr/ack', ah(async (q, res) => {
  const ids = [].concat((q.body && q.body.ids) || []).map(Number).filter((n) => Number.isSafeInteger(n) && n > 0).slice(0, 100);
  const device = String(q.body && q.body.device_id || '').slice(0, 80);
  if (!/^[a-zA-Z0-9:_-]{8,80}$/.test(device)) return res.status(400).json({ error: 'شناسه دستگاه معتبر نیست' });
  if (ids.length) await db.q(
    `INSERT INTO mq_receipts(message_id,user_id,device_id)
     SELECT m.id,$1,$3 FROM mq m WHERE m.dst=$1 AND m.id=ANY($2::int[])
     ON CONFLICT(message_id,device_id) DO NOTHING`,
    [q.user.id, ids, device]
  );
  res.json({ ok: true, acknowledged: ids.length });
}));
r.post('/msgr/report', ah(async (q, res) => {
  await db.q('INSERT INTO reports(src,about,text) VALUES($1,$2,$3)', [q.user.id, +q.body.about || null, String(q.body.text || '').slice(0, 2000)]);
  res.json({ ok: true });
}));
r.get('/msgr/reports', A.requireAdmin, ah(async (q, res) => res.json({ items: await all('SELECT p.*,u.username,u.blocked FROM reports p LEFT JOIN users u ON u.id=COALESCE(p.about,p.src) ORDER BY p.id DESC LIMIT 50') })));
r.post('/msgr/restrict', A.requireAdmin, ah(async (q, res) => {
  await db.q('UPDATE users SET blocked=$1 WHERE id=$2', [['msg', 'ai'].filter((s) => [].concat(q.body.sections).includes(s)).join(','), +q.body.user]);
  res.json({ ok: true });
}));
r.post('/msgr/verify', A.requireAdmin, ah(async (q, res) => { await db.q('UPDATE users SET verified=true WHERE id=$1', [+q.body.user]); res.json({ ok: true }); }));
r.aiGate = (q, res, next) => (q.user && has(q.user, 'ai') && q.method === 'POST' && /^\/(chat|media|audio)/.test(q.path) ? res.status(403).json({ error: 'دسترسی شما به هوش مصنوعی محدود شده است' }) : next());
module.exports = r;
