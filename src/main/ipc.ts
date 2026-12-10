import { app, ipcMain } from 'electron'
import { IPC } from '../shared/api'
import {
  AddQuestionSchema,
  BlueprintItemSchema,
  CustomQuestionTypeInputSchema,
  CustomQuestionTypeListSchema,
  ExamSpecSchema,
  EXPORT_FORMATS,
  EXPORT_VARIANTS,
  QuestionSchema,
  SearchSettingsSchema
} from '../shared/exam'
import { LlmSettingsSchema } from '../shared/types'
import {
  answerQuestion,
  getAttemptById,
  listExamAttempts,
  listWrongBookEntries,
  removeWrongBookEntry,
  startAttempt,
  submitAttempt
} from './exam/attemptPipeline'
import { exportExam } from './export'
import {
  addQuestion,
  createExam,
  editQuestion,
  generateExam,
  moveQuestions,
  regenerateQuestion,
  removeQuestion,
  saveBlueprint
} from './exam/pipeline'
import {
  addCustomQuestionType,
  getCustomQuestionTypes,
  setCustomQuestionTypes
} from './exam/customTypes'
import { deleteExam, getExam, listExams } from './exam/repo'
import { testConnection } from './llm/ping'
import { pickMaterialFiles, uploadMaterials } from './materials'
import { deleteMaterial, listMaterials } from './materials/repo'
import { SEARCH_API_KEY_SECRET, testSearch } from './search'
import { getSearchSettings, setSearchSettings } from './search/settings'
import { API_KEY_SECRET, clearSecret, hasSecret, setSecret } from './secret'
import { getLlmSettings, setLlmSettings } from './settings'
import { checkForUpdates, installUpdate } from './updater'
import { z } from 'zod'

function requireText(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`${label}不能为空`)
  return value.trim()
}

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value)
  if (!result.success) throw new Error(result.error.issues[0].message)
  return result.data
}

export function registerIpc(): void {
  ipcMain.handle(IPC.settingsGet, () => ({
    ...getLlmSettings(),
    hasApiKey: hasSecret(API_KEY_SECRET)
  }))

  ipcMain.handle(IPC.settingsSet, (_event, payload: unknown) => {
    setLlmSettings(parse(LlmSettingsSchema, payload))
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
    setSearchSettings(parse(SearchSettingsSchema, payload))
  })

  ipcMain.handle(IPC.searchApiKeySet, (_event, key: unknown) => {
    setSecret(SEARCH_API_KEY_SECRET, requireText(key, '搜索 API Key '))
  })

  ipcMain.handle(IPC.searchApiKeyClear, () => {
    clearSecret(SEARCH_API_KEY_SECRET)
  })

  ipcMain.handle(IPC.searchTest, (_event, query: unknown) => testSearch(requireText(query, '搜索词')))

  ipcMain.handle(IPC.customTypesList, () => getCustomQuestionTypes())

  ipcMain.handle(IPC.customTypesSave, (_event, payload: unknown) => {
    const types = parse(CustomQuestionTypeListSchema, payload)
    setCustomQuestionTypes(types)
    return getCustomQuestionTypes()
  })

  ipcMain.handle(IPC.customTypeAdd, (_event, payload: unknown) =>
    addCustomQuestionType(parse(CustomQuestionTypeInputSchema, payload))
  )

  ipcMain.handle(IPC.examList, () => listExams())

  ipcMain.handle(IPC.examCreate, (_event, payload: unknown) => createExam(parse(ExamSpecSchema, payload)))

  ipcMain.handle(IPC.examGet, (_event, id: unknown) => getExam(requireText(id, '试卷 ID ')))

  ipcMain.handle(IPC.examSaveBlueprint, (_event, id: unknown, blueprint: unknown) => {
    saveBlueprint(requireText(id, '试卷 ID '), parse(z.array(BlueprintItemSchema), blueprint))
  })

  ipcMain.handle(IPC.examGenerate, (_event, id: unknown) => {
    void generateExam(requireText(id, '试卷 ID '))
  })

  ipcMain.handle(IPC.examDelete, (_event, id: unknown) => {
    deleteExam(requireText(id, '试卷 ID '))
  })

  ipcMain.handle(IPC.examQuestionUpdate, (_event, id: unknown, question: unknown) =>
    editQuestion(requireText(id, '试卷 ID '), parse(QuestionSchema, question))
  )

  ipcMain.handle(IPC.examQuestionDelete, (_event, id: unknown, questionId: unknown) => {
    removeQuestion(requireText(id, '试卷 ID '), requireText(questionId, '题目 ID '))
  })

  ipcMain.handle(IPC.examQuestionReorder, (_event, id: unknown, orderedIds: unknown) => {
    moveQuestions(requireText(id, '试卷 ID '), parse(z.array(z.string().min(1)), orderedIds))
  })

  ipcMain.handle(IPC.examQuestionAdd, (_event, id: unknown, payload: unknown) => {
    const { type, score } = parse(AddQuestionSchema, payload)
    return addQuestion(requireText(id, '试卷 ID '), type, score)
  })

  ipcMain.handle(
    IPC.examQuestionRegenerate,
    (_event, id: unknown, questionId: unknown, feedback: unknown) =>
      regenerateQuestion(
        requireText(id, '试卷 ID '),
        requireText(questionId, '题目 ID '),
        typeof feedback === 'string' ? feedback : undefined
      )
  )

  ipcMain.handle(IPC.examExport, (_event, id: unknown, format: unknown, variant: unknown) =>
    exportExam(
      requireText(id, '试卷 ID '),
      parse(z.enum(EXPORT_FORMATS), format),
      parse(z.enum(EXPORT_VARIANTS), variant)
    )
  )

  ipcMain.handle(IPC.attemptStart, (_event, id: unknown) =>
    startAttempt(requireText(id, '试卷 ID '))
  )

  ipcMain.handle(IPC.attemptGet, (_event, id: unknown) =>
    getAttemptById(requireText(id, '答题记录 ID '))
  )

  ipcMain.handle(IPC.attemptList, (_event, id: unknown) =>
    listExamAttempts(typeof id === 'string' && id !== '' ? id : undefined)
  )

  ipcMain.handle(
    IPC.attemptAnswer,
    (_event, attemptId: unknown, questionId: unknown, answer: unknown) => {
      answerQuestion(
        requireText(attemptId, '答题记录 ID '),
        requireText(questionId, '题目 ID '),
        typeof answer === 'string' ? answer : ''
      )
    }
  )

  ipcMain.handle(IPC.attemptSubmit, (_event, id: unknown) =>
    submitAttempt(requireText(id, '答题记录 ID '))
  )

  ipcMain.handle(IPC.wrongBookList, () => listWrongBookEntries())

  ipcMain.handle(IPC.wrongBookDismiss, (_event, questionId: unknown) => {
    removeWrongBookEntry(requireText(questionId, '题目 ID '))
  })

  ipcMain.handle(IPC.materialList, () => listMaterials())
  ipcMain.handle(IPC.materialPick, () => pickMaterialFiles())

  ipcMain.handle(IPC.materialUpload, (_event, paths: unknown) =>
    uploadMaterials(parse(z.array(z.string().min(1)), paths))
  )

  ipcMain.handle(IPC.materialDelete, (_event, id: unknown) => {
    deleteMaterial(requireText(id, '资料 ID '))
  })

  ipcMain.handle(IPC.appVersion, () => app.getVersion())

  ipcMain.handle(IPC.updateCheck, () => {
    checkForUpdates()
  })

  ipcMain.handle(IPC.updateInstall, () => {
    installUpdate()
  })
}
