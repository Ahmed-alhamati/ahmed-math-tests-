-- Learning platform foundation.
-- This migration is additive: existing students, exams, access codes and attempts remain intact.

CREATE TABLE IF NOT EXISTS education_stages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS grade_levels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  stage_id INTEGER NOT NULL REFERENCES education_stages(id),
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  UNIQUE(stage_id, name)
);

CREATE TABLE IF NOT EXISTS academic_terms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  starts_on TEXT,
  ends_on TEXT,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  code TEXT UNIQUE,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS student_groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  grade_level_id INTEGER REFERENCES grade_levels(id),
  academic_term_id INTEGER REFERENCES academic_terms(id),
  notes TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS student_group_members (
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  group_id INTEGER NOT NULL REFERENCES student_groups(id) ON DELETE CASCADE,
  joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(student_id, group_id)
);

CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  subject_id INTEGER NOT NULL REFERENCES subjects(id),
  grade_level_id INTEGER REFERENCES grade_levels(id),
  academic_term_id INTEGER REFERENCES academic_terms(id),
  publisher TEXT,
  edition TEXT,
  original_filename TEXT,
  storage_key TEXT,
  source_url TEXT,
  processing_status TEXT NOT NULL DEFAULT 'metadata_only'
    CHECK(processing_status IN ('metadata_only','uploaded','indexed','error')),
  notes TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS book_units (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  unit_number TEXT,
  title TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE(book_id, unit_number)
);

CREATE TABLE IF NOT EXISTS lessons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  unit_id INTEGER NOT NULL REFERENCES book_units(id) ON DELETE CASCADE,
  lesson_number TEXT,
  title TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE(unit_id, lesson_number)
);

CREATE TABLE IF NOT EXISTS lesson_materials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  material_type TEXT NOT NULL CHECK(material_type IN ('summary','explanation','example','exercise','teacher_note')),
  title TEXT,
  content TEXT NOT NULL,
  approval_status TEXT NOT NULL DEFAULT 'draft'
    CHECK(approval_status IN ('draft','approved','archived')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS lesson_progress (
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'not_started'
    CHECK(status IN ('not_started','in_progress','completed','needs_review')),
  last_position TEXT,
  teacher_notes TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(student_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS exam_curriculum (
  exam_id INTEGER PRIMARY KEY REFERENCES exams(id) ON DELETE CASCADE,
  subject_id INTEGER REFERENCES subjects(id),
  grade_level_id INTEGER REFERENCES grade_levels(id),
  academic_term_id INTEGER REFERENCES academic_terms(id),
  lesson_id INTEGER REFERENCES lessons(id),
  approval_status TEXT NOT NULL DEFAULT 'approved'
    CHECK(approval_status IN ('draft','approved','archived')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_grade_levels_stage ON grade_levels(stage_id);
CREATE INDEX IF NOT EXISTS idx_groups_grade ON student_groups(grade_level_id);
CREATE INDEX IF NOT EXISTS idx_group_members_group ON student_group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_books_subject_grade ON books(subject_id, grade_level_id);
CREATE INDEX IF NOT EXISTS idx_units_book ON book_units(book_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_lessons_unit ON lessons(unit_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_lesson_materials_status ON lesson_materials(lesson_id, approval_status);
CREATE INDEX IF NOT EXISTS idx_lesson_progress_student ON lesson_progress(student_id, status);
