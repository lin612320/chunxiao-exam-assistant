import { LlmSettingsSchema, type LlmSettings } from '../shared/types'
import { getDb } from './db'

const SETTINGS_KEY = 'llm_settings'

const DEFAULTS: LlmSettings = {
  baseUrl: 'https://api.deepseek.com',
  model: 'deepseek-chat',
  temperature: 0.7
}

export function getLlmSettings(): LlmSettings {
  const row = getDb().prepare('SELECT value FROM app_meta WHERE key = ?').get(SETTINGS_KEY) as
    | { value: string }
    | undefined
  if (!row) return DEFAULTS
  const parsed = LlmSettingsSchema.safeParse(JSON.parse(row.value))
  return parsed.success ? parsed.data : DEFAULTS
}

export function setLlmSettings(settings: LlmSettings): void {
  getDb()
    .prepare(
      `INSERT INTO app_meta (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    )
    .run(SETTINGS_KEY, JSON.stringify(settings))
}
