import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type Api } from '../shared/api'

const api: Api = {
  getSettings: () => ipcRenderer.invoke(IPC.settingsGet),
  saveSettings: (settings) => ipcRenderer.invoke(IPC.settingsSet, settings),
  setApiKey: (key) => ipcRenderer.invoke(IPC.apiKeySet, key),
  clearApiKey: () => ipcRenderer.invoke(IPC.apiKeyClear),
  testConnection: () => ipcRenderer.invoke(IPC.llmTest),
  getSearchSettings: () => ipcRenderer.invoke(IPC.searchSettingsGet),
  saveSearchSettings: (settings) => ipcRenderer.invoke(IPC.searchSettingsSet, settings),
  setSearchApiKey: (key) => ipcRenderer.invoke(IPC.searchApiKeySet, key),
  clearSearchApiKey: () => ipcRenderer.invoke(IPC.searchApiKeyClear),
  testSearch: (query) => ipcRenderer.invoke(IPC.searchTest, query),
  listExams: () => ipcRenderer.invoke(IPC.examList),
  createExam: (spec) => ipcRenderer.invoke(IPC.examCreate, spec),
  getExam: (id) => ipcRenderer.invoke(IPC.examGet, id),
  saveBlueprint: (id, blueprint) => ipcRenderer.invoke(IPC.examSaveBlueprint, id, blueprint),
  generateExam: (id) => ipcRenderer.invoke(IPC.examGenerate, id),
  deleteExam: (id) => ipcRenderer.invoke(IPC.examDelete, id),
  listMaterials: () => ipcRenderer.invoke(IPC.materialList),
  pickMaterialFiles: () => ipcRenderer.invoke(IPC.materialPick),
  uploadMaterials: (paths) => ipcRenderer.invoke(IPC.materialUpload, paths),
  deleteMaterial: (id) => ipcRenderer.invoke(IPC.materialDelete, id)
}

contextBridge.exposeInMainWorld('api', api)
