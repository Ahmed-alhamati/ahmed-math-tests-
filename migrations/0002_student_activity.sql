ALTER TABLE students ADD COLUMN last_activity_at TEXT;
UPDATE students SET last_activity_at = CURRENT_TIMESTAMP WHERE last_activity_at IS NULL;
