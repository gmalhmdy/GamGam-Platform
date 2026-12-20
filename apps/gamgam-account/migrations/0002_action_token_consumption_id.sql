-- Bind each successful action-token consumption to a unique operation.
-- consumed_at has only second-level precision; it must never authorize a later
-- batch statement by itself, because retries can occur in the same second.
ALTER TABLE gamgam_action_tokens ADD COLUMN consumption_id TEXT;
ALTER TABLE gamgam_sessions ADD COLUMN rotation_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS gamgam_action_tokens_consumption_id_idx
  ON gamgam_action_tokens(consumption_id)
  WHERE consumption_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS gamgam_sessions_rotation_id_idx
  ON gamgam_sessions(rotation_id)
  WHERE rotation_id IS NOT NULL;
