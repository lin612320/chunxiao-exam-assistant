import type { ConnectionTestResult, LlmSettings, SettingsView } from './types'

export const IPC = {
  settingsGet: 'settings:get',
  settingsSet: 'settings:set',
  apiKeySet: 'apikey:set',
  apiKeyClear: 'apikey:clear',
  llmTest: 'llm:test'
} as const

export type Api = {
  getSettings(): Promise<SettingsView>
  saveSettings(settings: LlmSettings): Promise<void>
  setApiKey(key: string): Promise<void>
  clearApiKey(): Promise<void>
  testConnection(): Promise<ConnectionTestResult>
}
