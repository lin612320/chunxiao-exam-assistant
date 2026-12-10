import { randomUUID } from 'node:crypto'
import {
  isChoiceType,
  type BlueprintItem,
  type Difficulty,
  type Exam,
  type ExamSpec,
  type GeneratedQuestion,
  type Option,
  type Question,
  type QuestionType,
  type ScopePlan,
  type SearchResult
} from '../../shared/exam'
import { sanitizeSvg } from '../../shared/svg'
import { retrieveExcerpts } from '../materials/retrieve'
import { collectSources, isSearchEnabled } from '../search'
import { API_KEY_SECRET, getSecret } from '../secret'
import { getLlmSettings } from '../settings'
import { assignBlueprint, type LlmCredentials } from './blueprint'
import { buildReferences, buildSearchQueries, type Reference } from './context'
import { generateForSlots } from './generate'
import {
  clearQuestions,
  deleteQuestion,
  getExam,
  insertExam,
  insertQuestion,
  listQuestions,
  nextQuestionSeq,
  reorderQuestions,
  setExamBlueprint,
  setExamProgress,
  setExamStatus,
  updateQuestion
} from './repo'
import { reviewQuestions } from './review'
import { interpretScope } from './scope'
import { buildSlots, chunk } from './slots'
import {
  findDuplicateStems,
  normalizeAnswer,
  normalizeOptions,
  resolveSource,
  validateQuestion
} from './validate'

const BATCH_SIZE = 6
const MAX_SINGLE_RETRIES = 2
const LOCAL_SUFFICIENT = 4

type Draft = {
  stem: string
  options: Option[] | null
  answer: string
  explanation: string
  figure: string | null
  sourceKind: 'web' | 'material' | 'model'
  sourceRef: string | null
  problem: string | null
}

const running = new Set<string>()

function requireCredentials(): LlmCredentials {
  const apiKey = getSecret(API_KEY_SECRET)
  if (!apiKey) throw new Error('请先在设置中配置模型 API Key')
  return { ...getLlmSettings(), apiKey }
}

async function buildReferencesFor(params: {
  spec: ExamSpec
  sources: SearchResult[]
  queries: string[]
}): Promise<Reference[]> {
  const excerpts = retrieveExcerpts({
    materialIds: params.spec.materialIds,
    queries: params.queries,
    perQuery: 2,
    limit: 8
  })

  if (params.sources.length > 0 || excerpts.length >= LOCAL_SUFFICIENT) {
    return buildReferences(params.sources, excerpts)
  }
  const sources = await collectWebFallback(params.queries.slice(0, 2))
  return buildReferences(sources, excerpts)
}

async function collectWebFallback(queries: string[]): Promise<SearchResult[]> {
  if (queries.length === 0 || !isSearchEnabled()) return []
  try {
    return await collectSources(queries)
  } catch {
    return []
  }
}

function toDraft(slot: BlueprintItem, generated: GeneratedQuestion, references: Reference[]): Draft {
  const options = isChoiceType(slot.type) ? normalizeOptions(generated.options) : null
  const answer = normalizeAnswer(slot.type, generated.answer)
  const source = resolveSource(generated.sourceIndex, references)
  const stem = generated.stem.trim()
  const explanation = generated.explanation.trim()
  return {
    stem,
    options,
    answer,
    explanation,
    figure: sanitizeSvg(generated.figure),
    sourceKind: source.kind,
    sourceRef: source.ref,
    problem: validateQuestion(slot.type, { stem, options, answer, explanation })
  }
}

async function regenerateUntilValid(params: {
  spec: ExamSpec
  plan: ScopePlan | null
  sources: SearchResult[]
  llm: LlmCredentials
  slot: BlueprintItem
  draft: Draft
}): Promise<Draft> {
  const references = await buildReferencesFor({
    spec: params.spec,
    sources: params.sources,
    queries: [slotQuery(params.spec, params.slot)]
  })

  let draft = params.draft
  let attempts = 0
  while (draft.problem && attempts < MAX_SINGLE_RETRIES) {
    attempts++
    const [generated] = await generateForSlots({
      spec: params.spec,
      plan: params.plan,
      slots: [params.slot],
      references,
      llm: params.llm,
      feedback: `该题存在问题：${draft.problem}`
    })
    draft = toDraft(params.slot, generated, references)
  }
  return draft
}

function slotQuery(spec: ExamSpec, slot: BlueprintItem): string {
  return `${spec.course} ${slot.chapter} ${slot.knowledgePoint}`
}

function toQuestion(seq: number, slot: BlueprintItem, draft: Draft): Omit<Question, 'id'> {
  return {
    seq,
    type: slot.type,
    score: slot.score,
    stem: draft.stem,
    options: draft.options,
    answer: draft.answer,
    explanation: draft.explanation,
    figure: draft.figure,
    knowledgePoints: [slot.knowledgePoint],
    difficulty: slot.difficulty,
    sourceKind: draft.sourceKind,
    sourceRef: draft.sourceRef,
    reviewStatus: draft.problem ? 'flagged' : 'ok',
    reviewNote: draft.problem
  }
}

export async function createExam(spec: ExamSpec): Promise<Exam> {
  const llm = requireCredentials()
  const id = randomUUID()
  const slots = buildSlots(spec)
  const plan = await interpretScope({ spec, llm })

  const excerpts = retrieveExcerpts({
    materialIds: spec.materialIds,
    queries: [spec.course, ...plan.keywords],
    perQuery: 2,
    limit: 8
  })
  const localHits = excerpts.length
  const sources =
    localHits >= LOCAL_SUFFICIENT ? [] : await collectWebFallback(buildSearchQueries(spec, plan))
  const references = buildReferences(sources, excerpts)
  const blueprint = await assignBlueprint({ spec, plan, slots, references, llm })

  insertExam({
    id,
    title: `${spec.course} 期末模拟卷`,
    spec,
    blueprint,
    sources,
    scopePlan: plan,
    localHits,
    status: 'draft'
  })

  const exam = getExam(id)
  if (!exam) throw new Error('试卷创建失败')
  return exam
}

export function saveBlueprint(id: string, blueprint: BlueprintItem[]): void {
  const exam = getExam(id)
  if (!exam) throw new Error('试卷不存在')

  const expectedCount = exam.spec.sections.reduce((sum, section) => sum + section.count, 0)
  if (blueprint.length !== expectedCount) {
    throw new Error(`蓝图应有 ${expectedCount} 个槽位，当前为 ${blueprint.length} 个`)
  }
  if (blueprint.some((slot) => slot.knowledgePoint.trim() === '')) {
    throw new Error('每个槽位都必须填写知识点')
  }
  const total = blueprint.reduce((sum, slot) => sum + slot.score, 0)
  if (Math.abs(total - exam.spec.totalScore) > 0.01) {
    throw new Error(`蓝图总分 ${total} 与满分 ${exam.spec.totalScore} 不一致`)
  }

  setExamBlueprint(id, blueprint)
}

export async function generateExam(id: string): Promise<void> {
  if (running.has(id)) return
  running.add(id)

  try {
    const exam = getExam(id)
    if (!exam) throw new Error('试卷不存在')

    setExamStatus(id, 'generating')
    clearQuestions(id)

    const llm = requireCredentials()
    const { spec, blueprint, sources, scopePlan: plan } = exam
    const batches = chunk(blueprint, BATCH_SIZE)
    const totalSteps = batches.length + 3
    let step = 0

    const drafts = new Map<string, Draft>()
    for (const batch of batches) {
      step++
      setExamProgress(id, '生成题目', step, totalSteps)
      const references = await buildReferencesFor({
        spec,
        sources,
        queries: batch.map((slot) => slotQuery(spec, slot))
      })
      const generated = await generateForSlots({ spec, plan, slots: batch, references, llm })
      generated.forEach((question, index) => {
        drafts.set(batch[index].id, toDraft(batch[index], question, references))
      })
    }

    step++
    setExamProgress(id, '校验题目', step, totalSteps)
    const ordered: Draft[] = []
    for (const slot of blueprint) {
      const draft = drafts.get(slot.id)
      if (!draft) throw new Error(`槽位 ${slot.id} 未生成题目`)
      ordered.push(await regenerateUntilValid({ spec, plan, sources, llm, slot, draft }))
    }

    blueprint.forEach((slot, index) => {
      insertQuestion(id, toQuestion(index + 1, slot, ordered[index]))
    })

    step++
    setExamProgress(id, '查重', step, totalSteps)
    const inserted = listQuestions(id)
    for (const index of findDuplicateStems(inserted.map((question) => question.stem))) {
      const question = inserted[index]
      const slot = blueprint[question.seq - 1]
      const references = await buildReferencesFor({ spec, sources, queries: [slotQuery(spec, slot)] })
      const [generated] = await generateForSlots({
        spec,
        plan,
        slots: [slot],
        references,
        llm,
        feedback: '该题与卷中其他题目高度重复，请换一个知识点角度重新命题。'
      })
      const draft = toDraft(slot, generated, references)
      if (draft.problem) continue
      updateQuestion({
        ...question,
        stem: draft.stem,
        options: draft.options,
        answer: draft.answer,
        explanation: draft.explanation,
        figure: draft.figure,
        sourceKind: draft.sourceKind,
        sourceRef: draft.sourceRef
      })
    }

    step++
    setExamProgress(id, '审校', step, totalSteps)
    const reviewed = listQuestions(id)
    const issues = await reviewQuestions({ spec, plan, questions: reviewed, llm })
    for (const [questionId, issue] of issues) {
      const question = reviewed.find((item) => item.id === questionId)
      if (!question) continue
      const slot = blueprint[question.seq - 1]
      const references = await buildReferencesFor({ spec, sources, queries: [slotQuery(spec, slot)] })
      const [generated] = await generateForSlots({
        spec,
        plan,
        slots: [slot],
        references,
        llm,
        feedback: `该题在审校中被指出问题：${issue}`
      })
      const draft = toDraft(slot, generated, references)
      if (draft.problem) {
        updateQuestion({ ...question, reviewStatus: 'flagged', reviewNote: issue })
      } else {
        updateQuestion({
          ...question,
          stem: draft.stem,
          options: draft.options,
          answer: draft.answer,
          explanation: draft.explanation,
          figure: draft.figure,
          sourceKind: draft.sourceKind,
          sourceRef: draft.sourceRef,
          reviewStatus: 'ok',
          reviewNote: `已按审校意见重写（原问题：${issue}）`
        })
      }
    }

    setExamStatus(id, 'ready')
  } catch (error) {
    setExamStatus(id, 'failed', error instanceof Error ? error.message : String(error))
  } finally {
    running.delete(id)
  }
}

function requireExam(id: string): Exam {
  const exam = getExam(id)
  if (!exam) throw new Error('试卷不存在')
  return exam
}

function renumberQuestions(examId: string): void {
  reorderQuestions(
    examId,
    listQuestions(examId).map((question) => question.id)
  )
}

function leastUsedKnowledgePoint(exam: Exam): string {
  const counts = new Map<string, number>()
  for (const slot of exam.blueprint) {
    if (slot.knowledgePoint.trim() !== '') counts.set(slot.knowledgePoint, 0)
  }
  for (const question of exam.questions) {
    for (const point of question.knowledgePoints) {
      if (counts.has(point)) counts.set(point, (counts.get(point) ?? 0) + 1)
    }
  }

  let best = ''
  let bestCount = Number.POSITIVE_INFINITY
  for (const [point, count] of counts) {
    if (count < bestCount) {
      best = point
      bestCount = count
    }
  }
  return best || exam.spec.course
}

export function editQuestion(examId: string, question: Question): Question {
  const exam = requireExam(examId)
  const existing = exam.questions.find((item) => item.id === question.id)
  if (!existing) throw new Error('题目不存在')

  const stem = question.stem.trim()
  const options = isChoiceType(question.type) ? normalizeOptions(question.options) : null
  const answer = normalizeAnswer(question.type, question.answer)
  const explanation = question.explanation.trim()
  const problem = validateQuestion(question.type, { stem, options, answer, explanation })
  if (problem) throw new Error(problem)

  const knowledgePoints = question.knowledgePoints.map((point) => point.trim()).filter(Boolean)
  if (knowledgePoints.length === 0) throw new Error('至少填写一个知识点')

  const next: Question = {
    ...question,
    seq: existing.seq,
    stem,
    options,
    answer,
    explanation,
    figure: sanitizeSvg(question.figure),
    knowledgePoints,
    reviewStatus: 'ok',
    reviewNote: null
  }
  updateQuestion(next)
  return next
}

export function removeQuestion(examId: string, questionId: string): void {
  const exam = requireExam(examId)
  if (!exam.questions.some((item) => item.id === questionId)) throw new Error('题目不存在')
  deleteQuestion(questionId)
  renumberQuestions(examId)
}

export function moveQuestions(examId: string, orderedIds: string[]): void {
  const exam = requireExam(examId)
  const known = new Set(exam.questions.map((question) => question.id))
  if (orderedIds.length !== known.size || new Set(orderedIds).size !== orderedIds.length) {
    throw new Error('排序列表与试卷题目不一致')
  }
  if (orderedIds.some((id) => !known.has(id))) throw new Error('排序列表与试卷题目不一致')
  reorderQuestions(examId, orderedIds)
}

export async function addQuestion(
  examId: string,
  type: QuestionType,
  score: number
): Promise<Question> {
  const exam = requireExam(examId)
  const llm = requireCredentials()
  const slot: BlueprintItem = {
    id: randomUUID(),
    type,
    score,
    chapter: '',
    knowledgePoint: leastUsedKnowledgePoint(exam),
    difficulty: exam.spec.difficulty === 'mixed' ? 'medium' : (exam.spec.difficulty as Difficulty)
  }

  const references = await buildReferencesFor({
    spec: exam.spec,
    sources: exam.sources,
    queries: [`${exam.spec.course} ${slot.knowledgePoint}`]
  })
  const [generated] = await generateForSlots({
    spec: exam.spec,
    plan: exam.scopePlan,
    slots: [slot],
    references,
    llm
  })
  const draft = await regenerateUntilValid({
    spec: exam.spec,
    plan: exam.scopePlan,
    sources: exam.sources,
    llm,
    slot,
    draft: toDraft(slot, generated, references)
  })

  return insertQuestion(examId, toQuestion(nextQuestionSeq(examId), slot, draft))
}

export async function regenerateQuestion(
  examId: string,
  questionId: string,
  feedback?: string
): Promise<Question> {
  const exam = requireExam(examId)
  const question = exam.questions.find((item) => item.id === questionId)
  if (!question) throw new Error('题目不存在')

  const llm = requireCredentials()
  const slot: BlueprintItem = {
    id: question.id,
    type: question.type,
    score: question.score,
    chapter: '',
    knowledgePoint: question.knowledgePoints[0] ?? exam.spec.course,
    difficulty: question.difficulty
  }

  const references = await buildReferencesFor({
    spec: exam.spec,
    sources: exam.sources,
    queries: [`${exam.spec.course} ${slot.knowledgePoint}`]
  })
  const notes = [`请换一个角度重新命题，不要与原题重复。原题题干：${question.stem}`]
  if (feedback?.trim()) notes.push(`用户意见：${feedback.trim()}`)

  const [generated] = await generateForSlots({
    spec: exam.spec,
    plan: exam.scopePlan,
    slots: [slot],
    references,
    llm,
    feedback: notes.join('\n')
  })
  const draft = await regenerateUntilValid({
    spec: exam.spec,
    plan: exam.scopePlan,
    sources: exam.sources,
    llm,
    slot,
    draft: toDraft(slot, generated, references)
  })

  const next: Question = { ...question, ...toQuestion(question.seq, slot, draft) }
  updateQuestion(next)
  return next
}
