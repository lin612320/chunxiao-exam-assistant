import { safeStorage } from 'electron'
import { getDb } from './db'

export const API_KEY_SECRET = 'llm_api_key'

export function setSecret(key: string, plainText: string): void {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('当前系统无法提供安全存储，API Key 不能保存')
  }
  const ciphertext = safeStorage.encryptString(plainText).toString('base64')
  getDb()
    .prepare(
      `INSERT INTO secrets (key, ciphertext, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET ciphertext = excluded.ciphertext, updated_at = excluded.updated_at`
    )
    .run(key, ciphertext, new Date().toISOString())
}

export function getSecret(key: string): string | null {
  const row = getDb().prepare('SELECT ciphertext FROM secrets WHERE key = ?').get(key) as
    | { ciphertext: string }
    | undefined
  if (!row) return null
  return safeStorage.decryptString(Buffer.from(row.ciphertext, 'base64'))
}

export function hasSecret(key: string): boolean {
  return getDb().prepare('SELECT 1 FROM secrets WHERE key = ?').get(key) !== undefined
}

export function clearSecret(key: string): void {
  getDb().prepare('DELETE FROM secrets WHERE key = ?').run(key)
}
