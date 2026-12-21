-- Make note categories optional. Existing notes keep whatever category they
-- already have; new notes may omit a category and are stored as NULL.
ALTER TABLE notes
  MODIFY COLUMN category VARCHAR(20) NULL DEFAULT NULL;
