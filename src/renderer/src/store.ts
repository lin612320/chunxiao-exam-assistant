import { create } from 'zustand'
import type {
  BlueprintItem,
  CustomQuestionType,
  CustomQuestionTypeInput,
  Exam,
  ExamSpec,
  ExamSummary,
  MaterialSummary,
  SearchSettings,
  SearchSettingsView,
  SearchTestResult
} from '@shared/exam'
import type { ConnectionTestResult, LlmSettings, SettingsView } from '@shared/types'

type AppState = {
  settings: SettingsView | null
  testResult: ConnectionTestResult | null
  testing: boolean
  searchSettings: SearchSettingsView | null
  searchTestResult: SearchTestResult | null
  searchTesting: boolean
  customTypes: CustomQuestionType[]
  exams: ExamSummary[]
  exam: Exam | null
  materials: MaterialSummary[]

  loadSettings: () => Promise<void>
  saveSettings: (settings: LlmSettings) => Promise<void>
  setApiKey: (key: string) => Promise<void>
  clearApiKey: () => Promise<void>
  testConnection: () => Promise<void>

  loadSearchSettings: () => Promise<void>
  saveSearchSettings: (settings: SearchSettings) => Promise<void>
  setSearchApiKey: (key: string) => Promise<void>
  clearSearchApiKey: () => Promise<void>
  runSearchTest: (query: string) => Promise<void>

  loadCustomTypes: () => Promise<void>
  saveCustomTypes: (types: CustomQuestionType[]) => Promise<void>
  addCustomType: (input: CustomQuestionTypeInput) => Promise<CustomQuestionType>

  loadExams: () => Promise<void>
  removeExam: (id: string) => Promise<void>
  loadExam: (id: string) => Promise<void>
  createExam: (spec: ExamSpec) => Promise<Exam>
  saveBlueprint: (id: string, blueprint: BlueprintItem[]) => Promise<void>
  generateExam: (id: string) => Promise<void>

  loadMaterials: () => Promise<void>
  uploadMaterials: (paths: string[]) => Promise<void>
  removeMaterial: (id: string) => Promise<void>
}

export const useAppStore = create<AppState>((set, get) => ({
  settings: null,
  testResult: null,
  testing: false,
  searchSettings: null,
  searchTestResult: null,
  searchTesting: false,
  customTypes: [],
  exams: [],
  exam: null,
  materials: [],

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
  },

  loadSearchSettings: async () => {
    set({ searchSettings: await window.api.getSearchSettings() })
  },
  saveSearchSettings: async (settings) => {
    await window.api.saveSearchSettings(settings)
    await get().loadSearchSettings()
  },
  setSearchApiKey: async (key) => {
    await window.api.setSearchApiKey(key)
    set({ searchTestResult: null })
    await get().loadSearchSettings()
  },
  clearSearchApiKey: async () => {
    await window.api.clearSearchApiKey()
    set({ searchTestResult: null })
    await get().loadSearchSettings()
  },
  runSearchTest: async (query) => {
    set({ searchTesting: true })
    try {
      set({ searchTestResult: await window.api.testSearch(query) })
    } finally {
      set({ searchTesting: false })
    }
  },

  loadCustomTypes: async () => {
    set({ customTypes: await window.api.listCustomQuestionTypes() })
  },
  saveCustomTypes: async (types) => {
    set({ customTypes: await window.api.saveCustomQuestionTypes(types) })
  },
  addCustomType: async (input) => {
    const customTypes = await window.api.addCustomQuestionType(input)
    set({ customTypes })
    return customTypes[customTypes.length - 1]
  },

  loadExams: async () => {
    set({ exams: await window.api.listExams() })
  },
  removeExam: async (id) => {
    await window.api.deleteExam(id)
    await get().loadExams()
  },
  loadExam: async (id) => {
    set({ exam: await window.api.getExam(id) })
  },
  createExam: async (spec) => {
    const exam = await window.api.createExam(spec)
    set({ exam })
    await get().loadExams()
    return exam
  },
  saveBlueprint: async (id, blueprint) => {
    await window.api.saveBlueprint(id, blueprint)
    await get().loadExam(id)
  },
  generateExam: async (id) => {
    await window.api.generateExam(id)
  },

  loadMaterials: async () => {
    set({ materials: await window.api.listMaterials() })
  },
  uploadMaterials: async (paths) => {
    await window.api.uploadMaterials(paths)
    await get().loadMaterials()
  },
  removeMaterial: async (id) => {
    await window.api.deleteMaterial(id)
    await get().loadMaterials()
  }
}))
