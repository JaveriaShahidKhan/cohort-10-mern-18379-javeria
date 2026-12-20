-- Phase 5: private per-user favorites and recent-note activity.
-- Unique (user_id, note_id) on both tables prevents duplicate rows; cascading
-- foreign keys clean up activity when a user or note is deleted.

CREATE TABLE IF NOT EXISTS favorites (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  note_id INT NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY favorites_user_note_unique (user_id, note_id),
  KEY favorites_user_id (user_id),
  KEY favorites_note_id (note_id),
  CONSTRAINT favorites_ibfk_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT favorites_ibfk_note FOREIGN KEY (note_id) REFERENCES notes (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS recent_notes (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  note_id INT NOT NULL,
  viewed_at DATETIME(6) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY recent_notes_user_note_unique (user_id, note_id),
  KEY recent_notes_user_viewed (user_id, viewed_at),
  KEY recent_notes_note_id (note_id),
  CONSTRAINT recent_notes_ibfk_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT recent_notes_ibfk_note FOREIGN KEY (note_id) REFERENCES notes (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
