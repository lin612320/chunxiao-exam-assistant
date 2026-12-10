import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type Api } from '../shared/api'
import type { UpdateState } from '../shared/types'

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
  listCustomQuestionTypes: () => ipcRenderer.invoke(IPC.customTypesList),
  saveCustomQuestionTypes: (types) => ipcRenderer.invoke(IPC.customTypesSave, types),
  addCustomQuestionType: (input) => ipcRenderer.invoke(IPC.customTypeAdd, input),
  listExams: () => ipcRenderer.invoke(IPC.examList),
  createExam: (spec) => ipcRenderer.invoke(IPC.examCreate, spec),
  getExam: (id) => ipcRenderer.invoke(IPC.examGet, id),
  saveBlueprint: (id, blueprint) => ipcRenderer.invoke(IPC.examSaveBlueprint, id, blueprint),
  generateExam: (id) => ipcRenderer.invoke(IPC.examGenerate, id),
  deleteExam: (id) => ipcRenderer.invoke(IPC.examDelete, id),
  updateQuestion: (examId, question) =>
    ipcRenderer.invoke(IPC.examQuestionUpdate, examId, question),
  deleteQuestion: (examId, questionId) =>
    ipcRenderer.invoke(IPC.examQuestionDelete, examId, questionId),
  reorderQuestions: (examId, orderedIds) =>
    ipcRenderer.invoke(IPC.examQuestionReorder, examId, orderedIds),
  addQuestion: (examId, type, score) =>
    ipcRenderer.invoke(IPC.examQuestionAdd, examId, { type, score }),
  regenerateQuestion: (examId, questionId, feedback) =>
    ipcRenderer.invoke(IPC.examQuestionRegenerate, examId, questionId, feedback),
  exportExam: (examId, format, variant) =>
    ipcRenderer.invoke(IPC.examExport, examId, format, variant),
  startAttempt: (examId) => ipcRenderer.invoke(IPC.attemptStart, examId),
  getAttempt: (id) => ipcRenderer.invoke(IPC.attemptGet, id),
  listAttempts: (examId) => ipcRenderer.invoke(IPC.attemptList, examId),
  answerQuestion: (attemptId, questionId, answer) =>
    ipcRenderer.invoke(IPC.attemptAnswer, attemptId, questionId, answer),
  submitAttempt: (attemptId) => ipcRenderer.invoke(IPC.attemptSubmit, attemptId),
  listWrongBook: () => ipcRenderer.invoke(IPC.wrongBookList),
  dismissWrongBookEntry: (questionId) =>
    ipcRenderer.invoke(IPC.wrongBookDismiss, questionId),
  listMaterials: () => ipcRenderer.invoke(IPC.materialList),
  pickMaterialFiles: () => ipcRenderer.invoke(IPC.materialPick),
  uploadMaterials: (paths) => ipcRenderer.invoke(IPC.materialUpload, paths),
  deleteMaterial: (id) => ipcRenderer.invoke(IPC.materialDelete, id),
  getAppVersion: () => ipcRenderer.invoke(IPC.appVersion),
  checkForUpdates: () => ipcRenderer.invoke(IPC.updateCheck),
  installUpdate: () => ipcRenderer.invoke(IPC.updateInstall),
  onUpdateState: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, state: UpdateState): void => listener(state)
    ipcRenderer.on(IPC.updateState, handler)
    return () => ipcRenderer.removeListener(IPC.updateState, handler)
  }
}

contextBridge.exposeInMainWorld('api', api)
