import { ipcMain } from 'electron'
import { IPC } from '../shared/api'
import { BlueprintItemSchema, ExamSpecSchema, SearchSettingsSchema } from '../shared/exam'
import { LlmSettingsSchema } from '../shared/types'
import { createExam, generateExam, saveBlueprint } from './exam/pipeline'
import { deleteExam, getExam, listExams } from './exam/repo'
import { testConnection } from './llm/ping'
import { pickMaterialFiles, uploadMaterials } from './materials'
import { deleteMaterial, listMaterials } from './materials/repo'
import { SEARCH_API_KEY_SECRET, testSearch } from './search'
import { getSearchSettings, setSearchSettings } from './search/settings'
import { API_KEY_SECRET, clearSecret, hasSecret, setSecret } from './secret'
import { getLlmSettings, setLlmSettings } from './settings'
import { z } from 'zod'

function requireText(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`${label}不能为空`)
  return value.trim()
}

export function registerIpc(): void {
  ipcMain.handle(IPC.settingsGet, () => ({
    ...getLlmSettings(),
    hasApiKey: hasSecret(API_KEY_SECRET)
  }))

  ipcMain.handle(IPC.settingsSet, (_event, payload: unknown) => {
    setLlmSettings(LlmSettingsSchema.parse(payload))
  })

  ipcMain.handle(IPC.apiKeySet, (_event, key: unknown) => {
    setSecret(API_KEY_SECRET, requireText(key, 'API Key '))
  })

  ipcMain.handle(IPC.apiKeyClear, () => {
    clearSecret(API_KEY_SECRET)
  })

  ipcMain.handle(IPC.llmTest, () => testConnection())

  ipcMain.handle(IPC.searchSettingsGet, () => ({
    ...getSearchSettings(),
    hasApiKey: hasSecret(SEARCH_API_KEY_SECRET)
  }))

  ipcMain.handle(IPC.searchSettingsSet, (_event, payload: unknown) => {
    setSearchSettings(SearchSettingsSchema.parse(payload))
  })

  ipcMain.handle(IPC.searchApiKeySet, (_event, key: unknown) => {
    setSecret(SEARCH_API_KEY_SECRET, requireText(key, '搜索 API Key '))
  })

  ipcMain.handle(IPC.searchApiKeyClear, () => {
    clearSecret(SEARCH_API_KEY_SECRET)
  })

  ipcMain.handle(IPC.searchTest, (_event, query: unknown) => testSearch(requireText(query, '搜索词')))

  ipcMain.handle(IPC.examList, () => listExams())

  ipcMain.handle(IPC.examCreate, (_event, payload: unknown) => createExam(ExamSpecSchema.parse(payload)))

  ipcMain.handle(IPC.examGet, (_event, id: unknown) => getExam(requireText(id, '试卷 ID ')))

  ipcMain.handle(IPC.examSaveBlueprint, (_event, id: unknown, blueprint: unknown) => {
    saveBlueprint(requireText(id, '试卷 ID '), z.array(BlueprintItemSchema).parse(blueprint))
  })

  ipcMain.handle(IPC.examGenerate, (_event, id: unknown) => {
    void generateExam(requireText(id, '试卷 ID '))
  })

  ipcMain.handle(IPC.examDelete, (_event, id: unknown) => {
    deleteExam(requireText(id, '试卷 ID '))
  })

  ipcMain.handle(IPC.materialList, () => listMaterials())

  ipcMain.handle(IPC.materialPick, () => pickMaterialFiles())

  ipcMain.handle(IPC.materialUpload, (_event, paths: unknown) =>
    uploadMaterials(z.array(z.string().min(1)).parse(paths))
  )

  ipcMain.handle(IPC.materialDelete, (_event, id: unknown) => {
    deleteMaterial(requireText(id, '资料 ID '))
  })
}
