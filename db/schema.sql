-- Coco AI Free: schema جدید هیچ جدول پرداخت/اشتراک/درگاه ایجاد نمی‌کند.
-- جدول‌های قدیمی احتمالی عمداً DROP نمی‌شوند تا داده‌های نصب‌های قبلی دست‌نخورده بمانند.
CREATE TABLE IF NOT EXISTS users(
  id SERIAL PRIMARY KEY,
  google_sub TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  birth_date DATE,
  username TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'active',
  profile_done BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS providers(
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  base_url TEXT NOT NULL,
  api_key_enc TEXT,
  enabled BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'unknown',
  last_error TEXT
);
CREATE TABLE IF NOT EXISTS models(
  id SERIAL PRIMARY KEY,
  provider_id TEXT NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  model_id TEXT NOT NULL,
  label TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'text',
  enabled BOOLEAN NOT NULL DEFAULT false,
  is_default BOOLEAN NOT NULL DEFAULT false,
  UNIQUE(provider_id, model_id)
);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS chats(
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'گفت‌وگوی جدید',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS messages(
  id SERIAL PRIMARY KEY,
  chat_id INT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  model TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS msg_chat ON messages(chat_id, id);
CREATE TABLE IF NOT EXISTS usage(
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  count INT NOT NULL DEFAULT 0,
  PRIMARY KEY(user_id, day)
);
CREATE TABLE IF NOT EXISTS audit_log(
  id SERIAL PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  detail JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS api_errors(
  id SERIAL PRIMARY KEY,
  provider_id TEXT,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- مهاجرت‌ها (روی دیتابیس موجود هم امن است)
ALTER TABLE users ALTER COLUMN google_sub DROP NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false;
UPDATE users SET email_verified=true WHERE google_sub IS NOT NULL AND email_verified=false;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS key_hint TEXT;
ALTER TABLE models ADD COLUMN IF NOT EXISTS roles TEXT[] NOT NULL DEFAULT '{}';
UPDATE models SET roles = CASE WHEN kind='text' THEN ARRAY['chat','teach'] ELSE ARRAY[kind] END WHERE roles='{}';
ALTER TABLE chats ADD COLUMN IF NOT EXISTS section TEXT;
ALTER TABLE chats ADD COLUMN IF NOT EXISTS grade TEXT;
CREATE TABLE IF NOT EXISTS login_requests(
  id TEXT PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS resources(
  id SERIAL PRIMARY KEY,
  section TEXT NOT NULL,
  grade TEXT,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  download_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE models ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'unverified';
ALTER TABLE models ADD COLUMN IF NOT EXISTS last_error TEXT;
ALTER TABLE models ADD COLUMN IF NOT EXISTS img_field TEXT;
-- یک‌بار: مدل‌های فعال قبلی «تأییدشده» حساب می‌شوند تا لیست کاربران ناگهان خالی نشود (بعد از مهاجرت، «اعتبارسنجی مدل‌ها» را اجرا کنید)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM settings WHERE key='m_status') THEN
    UPDATE models SET status='ok' WHERE enabled;
    INSERT INTO settings(key,value) VALUES('m_status','true');
  END IF;
END $$;
ALTER TABLE models ADD COLUMN IF NOT EXISTS txt_field TEXT;
-- یک‌بار: وضعیت‌های «سالم» قدیمی (که واقعاً آزمایش نشده بودند) دوباره بررسی شوند؛ بعد از استقرار اعتبارسنجی خودکار انجام می‌شود
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM settings WHERE key='m_status2') THEN
    UPDATE models SET status='unverified' WHERE status='ok' AND provider_id<>'replicate';
    INSERT INTO settings(key,value) VALUES('m_status2','true');
  END IF;
END $$;
ALTER TABLE users ADD COLUMN IF NOT EXISTS prefs JSONB NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS price_ticks(
  id BIGSERIAL PRIMARY KEY,
  symbol TEXT NOT NULL,
  price NUMERIC NOT NULL,
  ts TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS price_ticks_s ON price_ticks(symbol, ts);
-- مدل‌های متنی بینا (تصویر) و دارای ورودی PDF
UPDATE models SET roles=array_append(roles,'vision') WHERE kind='text' AND NOT ('vision'=ANY(roles)) AND model_id ~* '(gpt-4o|gpt-4\.1|gpt-5|o4-mini|vision|-vl|gemini|claude|llama-4|llama-3\.2-(11|90)b|pixtral|llava|grok-.*vision)';
UPDATE models SET roles=array_append(roles,'pdf') WHERE kind='text' AND NOT ('pdf'=ANY(roles)) AND model_id ~* '(gpt-4o|gpt-4\.1|gpt-5|gemini|claude)';
CREATE TABLE IF NOT EXISTS tickets(
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  reply TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  replied_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS notifications(
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS push_subs(
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT UNIQUE NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS notif_seen INT NOT NULL DEFAULT 0;
INSERT INTO settings(key,value) VALUES
 ('app',  '{"name":"کوکو","logo":"","color":"#6c5cff","notice":""}'),
 ('limits','{"daily":50}')
ON CONFLICT(key) DO NOTHING;

-- رسانه‌های خصوصی پیام‌ها: فایل در دیتابیس نگهداری می‌شود تا به دیسک موقت میزبان وابسته نباشد.
ALTER TABLE messages ADD COLUMN IF NOT EXISTS attachments JSONB NOT NULL DEFAULT '[]'::jsonb;
CREATE TABLE IF NOT EXISTS media_files(
  id BIGSERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message_id INT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  mime TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK(size_bytes > 0),
  data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS media_message_idx ON media_files(message_id);
CREATE INDEX IF NOT EXISTS media_user_idx ON media_files(user_id, id);
-- توکن‌های FCM مستقل از Web Push ذخیره می‌شوند؛ تکرار توکن به‌روزرسانی می‌شود.
CREATE TABLE IF NOT EXISTS fcm_tokens(
  id BIGSERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL DEFAULT 'android',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fcm_user_idx ON fcm_tokens(user_id);

ALTER TABLE users ADD COLUMN IF NOT EXISTS blocked TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS verified BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS mq(id SERIAL PRIMARY KEY, src INT REFERENCES users(id) ON DELETE CASCADE, dst INT REFERENCES users(id) ON DELETE CASCADE, body JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS mq_dst_id_idx ON mq(dst,id);
-- رسید تحویل به‌ازای هر دستگاه؛ یک گوشی با تأیید پیام، صف گوشی دیگر را پاک نمی‌کند.
CREATE TABLE IF NOT EXISTS mq_receipts(
  message_id INT NOT NULL REFERENCES mq(id) ON DELETE CASCADE,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  delivered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(message_id, device_id)
);
CREATE INDEX IF NOT EXISTS mq_receipts_user_device_idx ON mq_receipts(user_id, device_id, message_id);
-- تاریخچه دائمی پیام خصوصی؛ صف mq و رسیدهای دستگاهی برای سازگاری قدیمی حفظ می‌شوند.
CREATE TABLE IF NOT EXISTS dm_messages(
  id BIGSERIAL PRIMARY KEY,
  conversation_key TEXT NOT NULL,
  sender_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id TEXT,
  legacy_mq_id INT,
  body JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent' CHECK(status IN ('sent','delivered','read')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  CHECK(sender_id <> recipient_id)
);
ALTER TABLE dm_messages ADD COLUMN IF NOT EXISTS legacy_mq_id INT;
CREATE UNIQUE INDEX IF NOT EXISTS dm_legacy_mq_unique ON dm_messages(legacy_mq_id);
CREATE UNIQUE INDEX IF NOT EXISTS dm_sender_client_unique ON dm_messages(sender_id,client_id) WHERE client_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS dm_conversation_order_idx ON dm_messages(conversation_key,id);
CREATE INDEX IF NOT EXISTS dm_recipient_unread_idx ON dm_messages(recipient_id,read_at,id);
CREATE INDEX IF NOT EXISTS dm_sender_recipient_idx ON dm_messages(sender_id,recipient_id,id);
-- انتقال پیام‌های هنوز موجود در صف قدیمی به تاریخچه دائمی، بدون تکثیر در اجرای مجدد.
DELETE FROM mq WHERE id IN (SELECT legacy_mq_id FROM dm_messages WHERE delivered_at IS NOT NULL AND legacy_mq_id IS NOT NULL);
CREATE TABLE IF NOT EXISTS reports(id SERIAL PRIMARY KEY, src INT REFERENCES users(id) ON DELETE CASCADE, about INT, text TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now());

ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS hide_seen BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '';
DELETE FROM notifications WHERE user_id IS NOT NULL AND title LIKE 'پیام جدید از @%';
ALTER TABLE users ADD COLUMN IF NOT EXISTS photo TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS mcfg(k TEXT PRIMARY KEY, v TEXT);
ALTER TABLE users ADD COLUMN IF NOT EXISTS hide_photo BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS mg(id SERIAL PRIMARY KEY, name TEXT NOT NULL, ch BOOLEAN NOT NULL DEFAULT false, owner INT REFERENCES users(id) ON DELETE CASCADE, code TEXT UNIQUE NOT NULL, members INT[] NOT NULL);
ALTER TABLE mg ADD COLUMN IF NOT EXISTS pub BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS fcm_tokens(token TEXT PRIMARY KEY, user_id INT REFERENCES users(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS mc(owner INT REFERENCES users(id) ON DELETE CASCADE, peer INT REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY(owner,peer));
