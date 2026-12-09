import { ipcMain } from 'electron'
import { IPC } from '../shared/api'
import { LlmSettingsSchema } from '../shared/types'
import { testConnection } from './llm/ping'
import { API_KEY_SECRET, clearSecret, hasSecret, setSecret } from './secret'
import { getLlmSettings, setLlmSettings } from './settings'

export function registerIpc(): void {
  ipcMain.handle(IPC.settingsGet, () => ({
    ...getLlmSettings(),
    hasApiKey: hasSecret(API_KEY_SECRET)
  }))

  ipcMain.handle(IPC.settingsSet, (_event, payload: unknown) => {
    setLlmSettings(LlmSettingsSchema.parse(payload))
  })

  ipcMain.handle(IPC.apiKeySet, (_event, key: unknown) => {
    if (typeof key !== 'string' || key.trim() === '') {
      throw new Error('API Key 不能为空')
    }
    setSecret(API_KEY_SECRET, key.trim())
  })

  ipcMain.handle(IPC.apiKeyClear, () => {
    clearSecret(API_KEY_SECRET)
  })

  ipcMain.handle(IPC.llmTest, () => testConnection())
}
