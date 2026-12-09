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
  }
]

let db: Database.Database | null = null

export function getDb(): Database.Database {
  if (db) return db
  db = new Database(join(app.getPath('userData'), 'chunxiao.sqlite'))
  db.pragma('journal_mode = WAL')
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
