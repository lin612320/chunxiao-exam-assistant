import { create } from 'zustand'
import type { ConnectionTestResult, LlmSettings, SettingsView } from '@shared/types'

type AppState = {
  settings: SettingsView | null
  testResult: ConnectionTestResult | null
  testing: boolean
  loadSettings: () => Promise<void>
  saveSettings: (settings: LlmSettings) => Promise<void>
  setApiKey: (key: string) => Promise<void>
  clearApiKey: () => Promise<void>
  testConnection: () => Promise<void>
}

export const useAppStore = create<AppState>((set, get) => ({
  settings: null,
  testResult: null,
  testing: false,
  loadSettings: async () => {
    set({ settings: await window.api.getSettings() })
  },
  saveSettings: async (settings) => {
    await window.api.saveSettings(settings)
    await get().loadSettings()
  },
  setApiKey: async (key) => {
    await window.api.setApiKey(key)
    set({ testResult: null })
    await get().loadSettings()
  },
  clearApiKey: async () => {
    await window.api.clearApiKey()
    set({ testResult: null })
    await get().loadSettings()
  },
  testConnection: async () => {
    set({ testing: true })
    try {
      set({ testResult: await window.api.testConnection() })
    } finally {
      set({ testing: false })
    }
  }
}))
