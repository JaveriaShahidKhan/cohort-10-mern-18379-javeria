-- Phase 8 (Task 1): reminders, in-app notifications and notification preferences.
-- Timestamps are stored in UTC (Sequelize/MySQL); the reminder's IANA timezone is
-- kept alongside the instant for display and future recurrence expansion.
-- series_id groups recurring occurrences and the unique (series_id, remind_at)
-- key stops a recurrence from producing the same occurrence twice.

ALTER TABLE users
  ADD COLUMN notifications_enabled TINYINT(1) NOT NULL DEFAULT 1 AFTER password_hash,
  ADD COLUMN notify_upcoming TINYINT(1) NOT NULL DEFAULT 1 AFTER notifications_enabled;

CREATE TABLE IF NOT EXISTS reminders (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  note_id INT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NULL,
  remind_at DATETIME(6) NOT NULL,
  timezone VARCHAR(64) NOT NULL DEFAULT 'UTC',
  recurrence VARCHAR(20) NOT NULL DEFAULT 'none',
  recurrence_interval INT NOT NULL DEFAULT 1,
  series_id VARCHAR(36) NULL,
  completed_at DATETIME(6) NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY reminders_series_due_unique (series_id, remind_at),
  KEY reminders_user_due_idx (user_id, remind_at),
  KEY reminders_user_completed_idx (user_id, completed_at),
  KEY reminders_note_id (note_id),
  CONSTRAINT reminders_ibfk_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT reminders_ibfk_note FOREIGN KEY (note_id) REFERENCES notes (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS notifications (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  reminder_id INT NULL,
  kind VARCHAR(30) NOT NULL DEFAULT 'reminder_due',
  title VARCHAR(200) NOT NULL,
  body TEXT NULL,
  scheduled_for DATETIME(6) NOT NULL,
  delivered_at DATETIME(6) NULL,
  read_at DATETIME(6) NULL,
  delivery_status VARCHAR(20) NOT NULL DEFAULT 'pending',
  missed TINYINT(1) NOT NULL DEFAULT 0,
  error_message VARCHAR(255) NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY notifications_reminder_kind_scheduled_unique (reminder_id, kind, scheduled_for),
  KEY notifications_user_unread_idx (user_id, read_at, created_at),
  KEY notifications_reminder_idx (reminder_id),
  CONSTRAINT notifications_ibfk_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT notifications_ibfk_reminder FOREIGN KEY (reminder_id) REFERENCES reminders (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
