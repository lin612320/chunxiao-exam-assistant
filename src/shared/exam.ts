import { z } from 'zod'

export const QUESTION_TYPES = [
  'single_choice',
  'multiple_choice',
  'true_false',
  'fill_blank',
  'short_answer',
  'calculation'
] as const
export type BuiltinQuestionType = (typeof QUESTION_TYPES)[number]

export type CustomQuestionTypeId = `custom_${string}`
export type QuestionType = BuiltinQuestionType | CustomQuestionTypeId

export const QUESTION_TYPE_LABELS: Record<BuiltinQuestionType, string> = {
  single_choice: '单选题',
  multiple_choice: '多选题',
  true_false: '判断题',
  fill_blank: '填空题',
  short_answer: '简答题',
  calculation: '计算题'
}

export const CustomQuestionTypeSchema = z.object({
  id: z
    .string()
    .regex(/^custom_[a-z0-9-]+$/, '题型标识不合法')
    .refine(isCustomQuestionType),
  name: z.string().trim().min(1, '请填写题型名称').max(24, '题型名称不超过 24 个字'),
  description: z.string().trim().max(200, '命题要求不超过 200 个字')
})
export type CustomQuestionType = z.infer<typeof CustomQuestionTypeSchema>
export const CustomQuestionTypeListSchema = z.array(CustomQuestionTypeSchema)

export const CustomQuestionTypeInputSchema = CustomQuestionTypeSchema.pick({
  name: true,
  description: true
})
export type CustomQuestionTypeInput = z.infer<typeof CustomQuestionTypeInputSchema>

export function isBuiltinQuestionType(value: string): value is BuiltinQuestionType {
  return (QUESTION_TYPES as readonly string[]).includes(value)
}

export function isCustomQuestionType(value: string): value is CustomQuestionTypeId {
  return /^custom_[a-z0-9-]+$/.test(value)
}

export function isQuestionType(value: string): value is QuestionType {
  return isBuiltinQuestionType(value) || isCustomQuestionType(value)
}

export function isChoiceType(type: QuestionType): boolean {
  return type === 'single_choice' || type === 'multiple_choice'
}

export function questionTypeLabel(type: QuestionType, customTypes: CustomQuestionType[]): string {
  if (isBuiltinQuestionType(type)) return QUESTION_TYPE_LABELS[type]
  return customTypes.find((item) => item.id === type)?.name ?? '自定义题型'
}

export function questionTypeRequirement(
  type: QuestionType,
  customTypes: CustomQuestionType[]
): string {
  if (isBuiltinQuestionType(type)) return ''
  return customTypes.find((item) => item.id === type)?.description ?? ''
}

export const QuestionTypeSchema = z
  .string()
  .refine(isQuestionType, { message: '未知题型' })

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
  type: QuestionTypeSchema,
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
  type: QuestionTypeSchema,
  score: z.number().positive(),
  chapter: z.string(),
  knowledgePoint: z.string(),
  difficulty: z.enum(DIFFICULTIES)
})

export type BlueprintItem = z.infer<typeof BlueprintItemSchema>

export type SearchResult = { title: string; url: string; snippet: string }

export const SOURCE_KINDS = ['web', 'material', 'model'] as const
export type SourceKind = (typeof SOURCE_KINDS)[number]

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

export const OptionSchema = z.object({
  label: z.string().min(1),
  text: z.string().min(1, '选项内容不能为空')
})

export type Option = z.infer<typeof OptionSchema>

export const QuestionSchema = z.object({
  id: z.string().min(1),
  seq: z.number().int().positive(),
  type: QuestionTypeSchema,
  score: z.number().positive('分值必须大于 0'),
  stem: z.string().min(1, '题干不能为空'),
  options: z.array(OptionSchema).nullable(),
  answer: z.string().min(1, '答案不能为空'),
  explanation: z.string().min(1, '解析不能为空'),
  figure: z.string().nullable(),
  knowledgePoints: z.array(z.string().min(1)).min(1, '至少填写一个知识点'),
  difficulty: z.enum(DIFFICULTIES),
  sourceKind: z.enum(SOURCE_KINDS),
  sourceRef: z.string().nullable(),
  reviewStatus: z.enum(['ok', 'flagged']),
  reviewNote: z.string().nullable()
})

export type Question = z.infer<typeof QuestionSchema>

export const AddQuestionSchema = z.object({
  type: QuestionTypeSchema,
  score: z.number().positive('分值必须大于 0')
})

export type AddQuestionInput = z.infer<typeof AddQuestionSchema>

export const ScopePlanSchema = z.object({
  summary: z.string().min(1),
  chapters: z.array(z.string().min(1)).min(1),
  keywords: z.array(z.string().min(1))
})

export type ScopePlan = z.infer<typeof ScopePlanSchema>

export type ExamStatus = 'draft' | 'generating' | 'ready' | 'failed'

export type Exam = {
  id: string
  title: string
  spec: ExamSpec
  blueprint: BlueprintItem[]
  sources: SearchResult[]
  scopePlan: ScopePlan | null
  localHits: number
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

export const EXPORT_FORMATS = ['markdown', 'docx', 'pdf'] as const
export type ExportFormat = (typeof EXPORT_FORMATS)[number]

export const EXPORT_FORMAT_LABELS: Record<ExportFormat, string> = {
  markdown: 'Markdown',
  docx: 'Word',
  pdf: 'PDF'
}

export const EXPORT_VARIANTS = ['student', 'answer', 'both'] as const
export type ExportVariant = (typeof EXPORT_VARIANTS)[number]

export const EXPORT_VARIANT_LABELS: Record<ExportVariant, string> = {
  student: '学生卷',
  answer: '答案卷',
  both: '学生卷 + 答案卷'
}

export type AttemptStatus = 'in_progress' | 'submitted'

export type AttemptAnswer = {
  question: Question
  answer: string
  score: number
  graded: boolean
  feedback: string | null
}

export type Attempt = {
  id: string
  examId: string
  examTitle: string
  durationMinutes: number
  status: AttemptStatus
  startedAt: string
  submittedAt: string | null
  durationSeconds: number
  answers: AttemptAnswer[]
  totalScore: number
  maxScore: number
}

export type AttemptSummary = {
  id: string
  examId: string
  examTitle: string
  status: AttemptStatus
  startedAt: string
  submittedAt: string | null
  durationSeconds: number
  totalScore: number
  maxScore: number
}

export type WrongBookEntry = {
  question: Question
  examId: string
  examTitle: string
  wrongCount: number
  lastAnswer: string
  lastWrongAt: string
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
  figure: z.string().nullish(),
  sourceIndex: z.number().int().nullish()
})

export type GeneratedQuestion = z.infer<typeof GeneratedQuestionSchema>

export const ReviewIssueSchema = z.object({
  index: z.number().int(),
  issue: z.string().min(1)
})

export type ReviewIssue = z.infer<typeof ReviewIssueSchema>
