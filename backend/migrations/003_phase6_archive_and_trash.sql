-- Phase 6: archive and trash state on notes.
-- A note is active when both timestamps are NULL, archived when archived_at is set
-- and trashed_at is NULL, and in Trash when trashed_at is set. The composite index
-- supports the per-user active, archive and trash listings.
ALTER TABLE notes
  ADD COLUMN archived_at DATETIME(6) NULL AFTER category,
  ADD COLUMN trashed_at DATETIME(6) NULL AFTER archived_at;

CREATE INDEX notes_user_archive_trash_idx ON notes (user_id, trashed_at, archived_at);
