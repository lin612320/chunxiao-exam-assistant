import type { ConnectionTestResult, LlmSettings, SettingsView, UpdateState } from './types'
import type {
  Attempt,
  AttemptSummary,
  BlueprintItem,
  CustomQuestionType,
  CustomQuestionTypeInput,
  Exam,
  ExamSpec,
  ExamSummary,
  ExportFormat,
  ExportVariant,
  MaterialSummary,
  Question,
  QuestionType,
  SearchSettings,
  SearchSettingsView,
  SearchTestResult,
  WrongBookEntry
} from './exam'

export const IPC = {
  settingsGet: 'settings:get',
  settingsSet: 'settings:set',
  apiKeySet: 'apikey:set',
  apiKeyClear: 'apikey:clear',
  llmTest: 'llm:test',
  searchSettingsGet: 'search:settings:get',
  searchSettingsSet: 'search:settings:set',
  searchApiKeySet: 'search:apikey:set',
  searchApiKeyClear: 'search:apikey:clear',
  searchTest: 'search:test',
  customTypesList: 'custom-types:list',
  customTypesSave: 'custom-types:save',
  customTypeAdd: 'custom-type:add',
  examList: 'exam:list',
  examCreate: 'exam:create',
  examGet: 'exam:get',
  examSaveBlueprint: 'exam:save-blueprint',
  examGenerate: 'exam:generate',
  examDelete: 'exam:delete',
  examQuestionUpdate: 'exam:question:update',
  examQuestionDelete: 'exam:question:delete',
  examQuestionReorder: 'exam:question:reorder',
  examQuestionAdd: 'exam:question:add',
  examQuestionRegenerate: 'exam:question:regenerate',
  examExport: 'exam:export',
  attemptStart: 'attempt:start',
  attemptGet: 'attempt:get',
  attemptList: 'attempt:list',
  attemptAnswer: 'attempt:answer',
  attemptSubmit: 'attempt:submit',
  wrongBookList: 'wrong-book:list',
  wrongBookDismiss: 'wrong-book:dismiss',
  materialList: 'material:list',
  materialPick: 'material:pick',
  materialUpload: 'material:upload',
  materialDelete: 'material:delete',
  appVersion: 'app:version',
  updateCheck: 'update:check',
  updateInstall: 'update:install',
  updateState: 'update:state'
} as const

export type Api = {
  getSettings(): Promise<SettingsView>
  saveSettings(settings: LlmSettings): Promise<void>
  setApiKey(key: string): Promise<void>
  clearApiKey(): Promise<void>
  testConnection(): Promise<ConnectionTestResult>
  getSearchSettings(): Promise<SearchSettingsView>
  saveSearchSettings(settings: SearchSettings): Promise<void>
  setSearchApiKey(key: string): Promise<void>
  clearSearchApiKey(): Promise<void>
  testSearch(query: string): Promise<SearchTestResult>
  listCustomQuestionTypes(): Promise<CustomQuestionType[]>
  saveCustomQuestionTypes(types: CustomQuestionType[]): Promise<CustomQuestionType[]>
  addCustomQuestionType(input: CustomQuestionTypeInput): Promise<CustomQuestionType[]>
  listExams(): Promise<ExamSummary[]>
  createExam(spec: ExamSpec): Promise<Exam>
  getExam(id: string): Promise<Exam | null>
  saveBlueprint(id: string, blueprint: BlueprintItem[]): Promise<void>
  generateExam(id: string): Promise<void>
  deleteExam(id: string): Promise<void>
  updateQuestion(examId: string, question: Question): Promise<Question>
  deleteQuestion(examId: string, questionId: string): Promise<void>
  reorderQuestions(examId: string, orderedIds: string[]): Promise<void>
  addQuestion(examId: string, type: QuestionType, score: number): Promise<Question>
  regenerateQuestion(examId: string, questionId: string, feedback?: string): Promise<Question>
  exportExam(examId: string, format: ExportFormat, variant: ExportVariant): Promise<string | null>
  startAttempt(examId: string): Promise<Attempt>
  getAttempt(id: string): Promise<Attempt | null>
  listAttempts(examId?: string): Promise<AttemptSummary[]>
  answerQuestion(attemptId: string, questionId: string, answer: string): Promise<void>
  submitAttempt(attemptId: string): Promise<Attempt>
  listWrongBook(): Promise<WrongBookEntry[]>
  dismissWrongBookEntry(questionId: string): Promise<void>
  listMaterials(): Promise<MaterialSummary[]>
  pickMaterialFiles(): Promise<string[]>
  uploadMaterials(paths: string[]): Promise<MaterialSummary[]>
  deleteMaterial(id: string): Promise<void>
  getAppVersion(): Promise<string>
  checkForUpdates(): Promise<void>
  installUpdate(): Promise<void>
  onUpdateState(listener: (state: UpdateState) => void): () => void
}
