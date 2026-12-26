-- GAMGAM Mail storage foundation.
-- Apply only to the dedicated GAMGAM Mail D1 database; never use Nakla storage.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS gamgam_mailboxes (
  id TEXT PRIMARY KEY NOT NULL,
  owner_subject TEXT NOT NULL,
  address_normalized TEXT NOT NULL COLLATE NOCASE UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('provisioning','active','suspended')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK (updated_at >= created_at)
);
CREATE UNIQUE INDEX IF NOT EXISTS gamgam_mailboxes_owner_unique
  ON gamgam_mailboxes(owner_subject);
CREATE INDEX IF NOT EXISTS gamgam_mailboxes_status_address_idx
  ON gamgam_mailboxes(status, address_normalized);

CREATE TABLE IF NOT EXISTS gamgam_mail_messages (
  id TEXT PRIMARY KEY NOT NULL,
  mailbox_id TEXT NOT NULL REFERENCES gamgam_mailboxes(id) ON DELETE CASCADE,
  provider_message_id TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('inbound','outbound','draft')),
  folder TEXT NOT NULL CHECK (folder IN ('inbox','sent','drafts','spam','trash')),
  from_address TEXT NOT NULL,
  to_addresses_json TEXT NOT NULL,
  subject TEXT NOT NULL,
  text_body TEXT NOT NULL,
  received_at INTEGER NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0,1)),
  created_at INTEGER NOT NULL,
  UNIQUE(mailbox_id, provider_message_id)
);
CREATE INDEX IF NOT EXISTS gamgam_mail_messages_mailbox_folder_idx
  ON gamgam_mail_messages(mailbox_id, folder, received_at DESC, id);
CREATE INDEX IF NOT EXISTS gamgam_mail_messages_mailbox_unread_idx
  ON gamgam_mail_messages(mailbox_id, folder, is_read);
