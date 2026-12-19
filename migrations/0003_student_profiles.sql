CREATE TABLE IF NOT EXISTS student_profiles (
  student_number TEXT PRIMARY KEY,
  stage TEXT NOT NULL CHECK (stage IN ('middle-1','secondary-2')),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_number) REFERENCES students(student_number) ON UPDATE CASCADE ON DELETE CASCADE
);
