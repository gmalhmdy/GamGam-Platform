-- GAMGAM central identity storage.
-- Apply only to a dedicated GAMGAM D1 database; never reuse Nakla databases.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS gamgam_accounts (
  subject TEXT PRIMARY KEY NOT NULL,
  email_normalized TEXT NOT NULL UNIQUE,
  email_verified_at INTEGER,
  status TEXT NOT NULL CHECK (status IN ('pending_verification','active','disabled')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK ((status != 'active') OR email_verified_at IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS gamgam_credentials (
  subject TEXT PRIMARY KEY NOT NULL REFERENCES gamgam_accounts(subject) ON DELETE CASCADE,
  password_hash TEXT NOT NULL,
  password_algorithm TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS gamgam_sessions (
  session_hash TEXT PRIMARY KEY NOT NULL,
  subject TEXT NOT NULL REFERENCES gamgam_accounts(subject) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER,
  CHECK (expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS gamgam_sessions_subject_idx ON gamgam_sessions(subject, expires_at);

CREATE TABLE IF NOT EXISTS gamgam_action_tokens (
  token_hash TEXT PRIMARY KEY NOT NULL,
  subject TEXT NOT NULL REFERENCES gamgam_accounts(subject) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('email_verification','password_reset')),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  consumed_at INTEGER,
  CHECK (expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS gamgam_action_tokens_subject_idx ON gamgam_action_tokens(subject, purpose, expires_at);

CREATE TABLE IF NOT EXISTS gamgam_authorization_codes (
  code_hash TEXT PRIMARY KEY NOT NULL,
  client_id TEXT NOT NULL,
  redirect_uri TEXT NOT NULL,
  code_challenge TEXT NOT NULL,
  subject TEXT NOT NULL REFERENCES gamgam_accounts(subject) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  consumed_at INTEGER,
  CHECK (expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS gamgam_authorization_codes_expiry_idx ON gamgam_authorization_codes(expires_at);
