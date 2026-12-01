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
CREATE TABLE IF NOT EXISTS plans(
  id SERIAL PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  days INT NOT NULL CHECK(days>0),
  price BIGINT NOT NULL CHECK(price>=0),
  features TEXT[] NOT NULL DEFAULT '{}',
  active BOOLEAN NOT NULL DEFAULT true,
  sort INT NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS subscriptions(
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id INT REFERENCES plans(id) ON DELETE SET NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS sub_user ON subscriptions(user_id, ends_at);
CREATE TABLE IF NOT EXISTS payments(
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id INT REFERENCES plans(id) ON DELETE SET NULL,
  amount BIGINT NOT NULL,
  authority TEXT UNIQUE,
  ref_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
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
-- پلن‌های اولیه (قیمت‌ها فقط مقدار اولیه‌اند و از پنل توسعه‌دهنده قابل تغییرند)
INSERT INTO plans(code,name,days,price,features,sort) VALUES
 ('weekly','هفتگی',7,20,ARRAY['دسترسی به چت و ابزارها'],1),
 ('monthly','یک‌ماهه',30,86,ARRAY['دسترسی به چت و ابزارها'],2),
 ('quarterly','سه‌ماهه',90,257,ARRAY['دسترسی به چت و ابزارها'],3),
 ('semiannual','شش‌ماهه',180,514,ARRAY['دسترسی به چت و ابزارها'],4)
ON CONFLICT(code) DO NOTHING;
INSERT INTO settings(key,value) VALUES
 ('app',  '{"name":"کوکو","logo":"","color":"#6c5cff","notice":""}'),
 ('limits','{"daily":50,"require_subscription":true}')
ON CONFLICT(key) DO NOTHING;
