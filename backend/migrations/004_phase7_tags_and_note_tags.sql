-- Phase 7: private per-user tags and note-tag assignments.
-- normalized_name collapses case and repeated spaces so duplicates are blocked
-- by the unique (user_id, normalized_name) key. Deleting a tag only removes its
-- assignments; deleting a note removes its note_tags rows.

CREATE TABLE IF NOT EXISTS tags (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  name VARCHAR(40) NOT NULL,
  normalized_name VARCHAR(40) NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY tags_user_normalized_unique (user_id, normalized_name),
  KEY tags_user_id (user_id),
  CONSTRAINT tags_ibfk_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS note_tags (
  note_id INT NOT NULL,
  tag_id INT NOT NULL,
  created_at DATETIME NOT NULL,
  PRIMARY KEY (note_id, tag_id),
  KEY note_tags_tag_note_idx (tag_id, note_id),
  CONSTRAINT note_tags_ibfk_note FOREIGN KEY (note_id) REFERENCES notes (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT note_tags_ibfk_tag FOREIGN KEY (tag_id) REFERENCES tags (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
