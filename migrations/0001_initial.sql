CREATE TABLE tenants (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  brand_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE groups (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  name TEXT NOT NULL,
  city TEXT,
  region TEXT,
  interest TEXT NOT NULL,
  max_members INTEGER NOT NULL DEFAULT 6 CHECK (max_members <= 6),
  meeting_url TEXT,
  meeting_access_code TEXT,
  facilitator_name TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE members (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  first_name TEXT NOT NULL,
  last_initial TEXT NOT NULL,
  preferred_name TEXT,
  city TEXT,
  zip_code TEXT,
  age INTEGER,
  faith_status TEXT NOT NULL,
  group_interest TEXT NOT NULL,
  confidential_prayer_request TEXT,
  access_code_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined')),
  group_id TEXT REFERENCES groups(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login_at TEXT
);

CREATE TABLE intakes (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  member_id TEXT NOT NULL UNIQUE REFERENCES members(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined')),
  review_notes TEXT,
  group_id TEXT REFERENCES groups(id),
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  subject_type TEXT NOT NULL CHECK (subject_type IN ('member','admin')),
  member_id TEXT REFERENCES members(id),
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  ip_hash TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TEXT NOT NULL
);
CREATE INDEX idx_sessions_member ON sessions(member_id);
CREATE INDEX idx_sessions_expiry ON sessions(expires_at);

CREATE TABLE devotionals (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  date TEXT NOT NULL,
  title TEXT NOT NULL,
  scripture_reference TEXT NOT NULL,
  scripture_text TEXT NOT NULL,
  song_title TEXT,
  song_url TEXT,
  image_url TEXT,
  reflection TEXT NOT NULL,
  discussion_questions_json TEXT NOT NULL,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (tenant_id, date)
);

CREATE TABLE prayer_requests (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  member_id TEXT NOT NULL REFERENCES members(id),
  body TEXT NOT NULL,
  visibility TEXT NOT NULL CHECK (visibility IN ('private','group','regional','national')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT
);
CREATE INDEX idx_prayer_requests_board ON prayer_requests(tenant_id, status, visibility, created_at);

CREATE TABLE prayer_updates (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES prayer_requests(id),
  member_id TEXT NOT NULL REFERENCES members(id),
  body TEXT NOT NULL,
  is_praise INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE testimonies (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  member_id TEXT NOT NULL REFERENCES members(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT
);

CREATE TABLE resources (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  category TEXT NOT NULL CHECK (category IN ('crisis','church','basic_needs','bible','discipleship')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  url TEXT,
  phone TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE group_messages (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES groups(id),
  member_id TEXT NOT NULL REFERENCES members(id),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_group_messages ON group_messages(group_id, created_at);

CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);

INSERT INTO tenants (id, slug, name) VALUES ('tenant_default', 'ten15', 'Ten15 Men''s Prayer Group');

INSERT INTO resources (id, tenant_id, category, title, description, url, phone, sort_order) VALUES
('res_988', 'tenant_default', 'crisis', '988 Suicide & Crisis Lifeline', 'Call or text 988 for free, confidential support 24/7. If there is immediate danger, call 911.', 'https://988lifeline.org/', '988', 1),
('res_911', 'tenant_default', 'crisis', 'Emergency help', 'If you or someone else may be in immediate danger, call 911 now.', NULL, '911', 2),
('res_211', 'tenant_default', 'basic_needs', '211 community resources', 'Find local food, shelter, utility, and basic-needs assistance.', 'https://www.211.org/', '211', 3),
('res_findhelp', 'tenant_default', 'basic_needs', 'FindHelp', 'Search local food, housing, health, and financial assistance programs by ZIP code.', 'https://www.findhelp.org/', NULL, 4),
('res_bible', 'tenant_default', 'bible', 'Bible.com / YouVersion', 'Read scripture and follow Bible reading plans.', 'https://www.bible.com/', NULL, 5);

INSERT INTO devotionals (
  id, tenant_id, date, title, scripture_reference, scripture_text, song_title, reflection, discussion_questions_json, created_by
) VALUES (
  'dev_romans_10_15', 'tenant_default', '2026-01-01', 'Beautiful feet', 'Romans 10:15',
  'And how shall they preach, except they be sent? as it is written, How beautiful are the feet of them that preach the gospel of peace, and bring glad tidings of good things!',
  NULL,
  'Ten15 exists so no man has to carry his life alone. God sends ordinary men to bring good news, strength, and presence to one another. Today, receive that care honestly and become that care for another man.',
  '["Where have you been tempted to carry life alone?", "Who is one man you can encourage today?"]',
  'system_seed'
);
