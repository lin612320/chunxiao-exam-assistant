import { z } from 'zod'

export const QUESTION_TYPES = [
  'single_choice',
  'multiple_choice',
  'true_false',
  'fill_blank',
  'short_answer',
  'calculation'
] as const
export type QuestionType = (typeof QUESTION_TYPES)[number]

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  single_choice: '单选题',
  multiple_choice: '多选题',
  true_false: '判断题',
  fill_blank: '填空题',
  short_answer: '简答题',
  calculation: '计算题'
}

export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const
export type Difficulty = (typeof DIFFICULTIES)[number]

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: '基础',
  medium: '中等',
  hard: '较难'
}

export const DIFFICULTY_TARGETS = ['easy', 'medium', 'hard', 'mixed'] as const
export type DifficultyTarget = (typeof DIFFICULTY_TARGETS)[number]

export const DIFFICULTY_TARGET_LABELS: Record<DifficultyTarget, string> = {
  easy: '整体偏基础',
  medium: '整体中等',
  hard: '整体偏难',
  mixed: '基础、中等、较难均衡分布'
}

export const ExamSectionSchema = z.object({
  type: z.enum(QUESTION_TYPES),
  count: z.number().int().min(1).max(50),
  scoreEach: z.number().positive()
})

export const ExamSpecSchema = z
  .object({
    major: z.string().min(1, '请填写专业'),
    course: z.string().min(1, '请填写课程'),
    textbook: z.string(),
    scope: z.string().min(1, '请填写考试范围'),
    totalScore: z.number().positive(),
    durationMinutes: z.number().int().positive(),
    sections: z.array(ExamSectionSchema).min(1, '至少配置一种题型'),
    difficulty: z.enum(DIFFICULTY_TARGETS),
    materialIds: z.array(z.string()).default([])
  })
  .refine((spec) => new Set(spec.sections.map((s) => s.type)).size === spec.sections.length, {
    message: '同一种题型只能配置一次'
  })
  .refine(
    (spec) => Math.abs(spec.sections.reduce((sum, s) => sum + s.count * s.scoreEach, 0) - spec.totalScore) < 0.01,
    { message: '各题型分值合计必须等于满分' }
  )

export type ExamSpec = z.infer<typeof ExamSpecSchema>

export const BlueprintItemSchema = z.object({
  id: z.string().min(1),
  type: z.enum(QUESTION_TYPES),
  score: z.number().positive(),
  chapter: z.string(),
  knowledgePoint: z.string(),
  difficulty: z.enum(DIFFICULTIES)
})

export type BlueprintItem = z.infer<typeof BlueprintItemSchema>

export type SearchResult = { title: string; url: string; snippet: string }

export type SourceKind = 'web' | 'material' | 'model'

export type MaterialSummary = {
  id: string
  filename: string
  sizeBytes: number
  pageCount: number
  chunkCount: number
  charCount: number
  createdAt: string
}

export type MaterialExcerpt = {
  materialId: string
  filename: string
  pageIndex: number
  text: string
}

export type Option = { label: string; text: string }

export type Question = {
  id: string
  seq: number
  type: QuestionType
  score: number
  stem: string
  options: Option[] | null
  answer: string
  explanation: string
  knowledgePoints: string[]
  difficulty: Difficulty
  sourceKind: SourceKind
  sourceRef: string | null
  reviewStatus: 'ok' | 'flagged'
  reviewNote: string | null
}

export type ExamStatus = 'draft' | 'generating' | 'ready' | 'failed'

export type Exam = {
  id: string
  title: string
  spec: ExamSpec
  blueprint: BlueprintItem[]
  sources: SearchResult[]
  status: ExamStatus
  progressStep: string
  progressDone: number
  progressTotal: number
  error: string | null
  questions: Question[]
  createdAt: string
}

export type ExamSummary = {
  id: string
  title: string
  course: string
  major: string
  totalScore: number
  questionCount: number
  status: ExamStatus
  createdAt: string
}

export const SearchSettingsSchema = z.object({
  provider: z.enum(['none', 'deepseek', 'bocha']),
  baseUrl: z.url('请输入合法的服务地址'),
  resultCount: z.number().int().min(1).max(10)
})

export type SearchSettings = z.infer<typeof SearchSettingsSchema>

export type SearchSettingsView = SearchSettings & { hasApiKey: boolean }

export type SearchTestResult = {
  ok: boolean
  latencyMs: number
  results: SearchResult[]
  error?: string
}

export const BlueprintAssignmentItemSchema = z.object({
  chapter: z.string().min(1, '章节不能为空'),
  knowledgePoint: z.string().min(1, '知识点不能为空'),
  difficulty: z.enum(DIFFICULTIES)
})

export type BlueprintAssignmentItem = z.infer<typeof BlueprintAssignmentItemSchema>

export const GeneratedQuestionSchema = z.object({
  stem: z.string().min(1, '题干不能为空'),
  options: z.array(z.object({ label: z.string(), text: z.string().min(1) })).nullish(),
  answer: z.string().min(1, '答案不能为空'),
  explanation: z.string().min(1, '解析不能为空'),
  sourceIndex: z.number().int().nullish()
})

export type GeneratedQuestion = z.infer<typeof GeneratedQuestionSchema>

export const ReviewIssueSchema = z.object({
  index: z.number().int(),
  issue: z.string().min(1)
})

export type ReviewIssue = z.infer<typeof ReviewIssueSchema>
