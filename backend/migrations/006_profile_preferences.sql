-- Task 2: per-user preference for AI suggestions. The preference is stored now
-- and defaults to off; no automatic AI analysis runs in this phase.
ALTER TABLE users
  ADD COLUMN ai_suggestions_enabled TINYINT(1) NOT NULL DEFAULT 0 AFTER password_hash;
