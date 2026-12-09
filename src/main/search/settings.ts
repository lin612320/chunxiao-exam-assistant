import { SearchSettingsSchema, type SearchSettings } from '../../shared/exam'
import { getDb } from '../db'

const SETTINGS_KEY = 'search_settings'

const DEFAULTS: SearchSettings = {
  provider: 'deepseek',
  baseUrl: 'https://api.deepseek.com',
  resultCount: 5
}

export function getSearchSettings(): SearchSettings {
  const row = getDb().prepare('SELECT value FROM app_meta WHERE key = ?').get(SETTINGS_KEY) as
    | { value: string }
    | undefined
  if (!row) return DEFAULTS
  const parsed = SearchSettingsSchema.safeParse(JSON.parse(row.value))
  return parsed.success ? parsed.data : DEFAULTS
}

export function setSearchSettings(settings: SearchSettings): void {
  getDb()
    .prepare(
      `INSERT INTO app_meta (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    )
    .run(SETTINGS_KEY, JSON.stringify(settings))
}
