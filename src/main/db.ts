import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'node:path'

type Migration = { name: string; sql: string }

const MIGRATIONS: Migration[] = [
  {
    name: '001_app_meta',
    sql: `CREATE TABLE app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`
  },
  {
    name: '002_secrets',
    sql: `CREATE TABLE secrets (
      key TEXT PRIMARY KEY,
      ciphertext TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`
  },
  {
    name: '003_exams',
    sql: `CREATE TABLE exams (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      spec_json TEXT NOT NULL,
      blueprint_json TEXT NOT NULL,
      sources_json TEXT NOT NULL,
      status TEXT NOT NULL,
      progress_step TEXT NOT NULL DEFAULT '',
      progress_done INTEGER NOT NULL DEFAULT 0,
      progress_total INTEGER NOT NULL DEFAULT 0,
      error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`
  },
  {
    name: '004_questions',
    sql: `CREATE TABLE questions (
      id TEXT PRIMARY KEY,
      exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
      seq INTEGER NOT NULL,
      type TEXT NOT NULL,
      score REAL NOT NULL,
      stem TEXT NOT NULL,
      options_json TEXT,
      answer TEXT NOT NULL,
      explanation TEXT NOT NULL,
      knowledge_points_json TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      source_kind TEXT NOT NULL,
      source_ref TEXT,
      review_status TEXT NOT NULL DEFAULT 'ok',
      review_note TEXT
    );
    CREATE INDEX idx_questions_exam ON questions(exam_id, seq)`
  },
  {
    name: '005_materials',
    sql: `CREATE TABLE materials (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      page_count INTEGER NOT NULL,
      chunk_count INTEGER NOT NULL,
      char_count INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE material_chunks (
      id TEXT PRIMARY KEY,
      material_id TEXT NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
      page_index INTEGER NOT NULL,
      seq INTEGER NOT NULL,
      text TEXT NOT NULL
    );
    CREATE INDEX idx_material_chunks ON material_chunks(material_id, seq)`
  },
  {
    name: '006_attempts',
    sql: `CREATE TABLE attempts (
      id TEXT PRIMARY KEY,
      exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      started_at TEXT NOT NULL,
      submitted_at TEXT,
      duration_seconds INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE attempt_answers (
      attempt_id TEXT NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL,
      question_json TEXT NOT NULL,
      seq INTEGER NOT NULL,
      answer TEXT NOT NULL DEFAULT '',
      score REAL NOT NULL DEFAULT 0,
      graded INTEGER NOT NULL DEFAULT 0,
      feedback TEXT,
      PRIMARY KEY (attempt_id, question_id)
    );
    CREATE INDEX idx_attempts_exam ON attempts(exam_id, started_at);
    CREATE TABLE wrong_book (
      question_id TEXT PRIMARY KEY,
      exam_id TEXT NOT NULL,
      question_json TEXT NOT NULL,
      wrong_count INTEGER NOT NULL DEFAULT 1,
      last_answer TEXT NOT NULL,
      last_wrong_at TEXT NOT NULL,
      dismissed INTEGER NOT NULL DEFAULT 0
    )`
  },
  {
    name: '007_exam_scope',
    sql: `ALTER TABLE exams ADD COLUMN scope_plan_json TEXT;
    ALTER TABLE exams ADD COLUMN local_hits INTEGER NOT NULL DEFAULT 0`
  },
  {
    name: '008_question_figure',
    sql: `ALTER TABLE questions ADD COLUMN figure_svg TEXT`
  }
]

let db: Database.Database | null = null

export function getDb(): Database.Database {
  if (db) return db
  db = new Database(join(app.getPath('userData'), 'chunxiao.sqlite'))
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  runMigrations(db)
  return db
}

function runMigrations(database: Database.Database): void {
  database.exec('CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)')
  const applied = new Set(
    database
      .prepare('SELECT name FROM migrations')
      .all()
      .map((row) => (row as { name: string }).name)
  )

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.name)) continue
    database.transaction(() => {
      database.exec(migration.sql)
      database
        .prepare('INSERT INTO migrations (name, applied_at) VALUES (?, ?)')
        .run(migration.name, new Date().toISOString())
    })()
  }
}
