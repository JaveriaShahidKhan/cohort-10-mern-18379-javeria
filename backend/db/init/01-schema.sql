-- Runs once, on a fresh MySQL data volume, against MYSQL_DATABASE.
-- No USE statement on purpose: the entrypoint already selects the database.

CREATE TABLE IF NOT EXISTS tasks (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(120) NOT NULL,
  completed TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

INSERT INTO tasks (title, completed) VALUES
  ('Read the Cohort 10 brief', 1),
  ('Wire React to the Node API', 1),
  ('Ship the MySQL-backed CRUD', 0);
