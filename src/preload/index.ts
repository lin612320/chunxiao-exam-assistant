import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type Api } from '../shared/api'

const api: Api = {
  getSettings: () => ipcRenderer.invoke(IPC.settingsGet),
  saveSettings: (settings) => ipcRenderer.invoke(IPC.settingsSet, settings),
  setApiKey: (key) => ipcRenderer.invoke(IPC.apiKeySet, key),
  clearApiKey: () => ipcRenderer.invoke(IPC.apiKeyClear),
  testConnection: () => ipcRenderer.invoke(IPC.llmTest)
}

contextBridge.exposeInMainWorld('api', api)
