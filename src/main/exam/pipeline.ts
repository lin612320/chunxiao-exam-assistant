import { randomUUID } from 'node:crypto'
import type {
  BlueprintItem,
  Exam,
  ExamSpec,
  GeneratedQuestion,
  Option,
  Question,
  SearchResult
} from '../../shared/exam'
import { retrieveExcerpts } from '../materials/retrieve'
import { collectSources } from '../search'
import { API_KEY_SECRET, getSecret } from '../secret'
import { getLlmSettings } from '../settings'
import { assignBlueprint, type LlmCredentials } from './blueprint'
import { buildReferences, buildSearchQueries, type Reference } from './context'
import { generateForSlots } from './generate'
import {
  clearQuestions,
  getExam,
  insertExam,
  insertQuestion,
  listQuestions,
  setExamBlueprint,
  setExamProgress,
  setExamStatus,
  updateQuestion
} from './repo'
import { reviewQuestions } from './review'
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

type Draft = {
  stem: string
  options: Option[] | null
  answer: string
  explanation: string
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

function buildReferencesFor(params: {
  spec: ExamSpec
  sources: SearchResult[]
  queries: string[]
}): Reference[] {
  const excerpts = retrieveExcerpts({
    materialIds: params.spec.materialIds,
    queries: params.queries,
    perQuery: 2,
    limit: 8
  })
  return buildReferences(params.sources, excerpts)
}

function toDraft(slot: BlueprintItem, generated: GeneratedQuestion, references: Reference[]): Draft {
  const options = normalizeOptions(generated.options)
  const answer = normalizeAnswer(slot.type, generated.answer)
  const source = resolveSource(generated.sourceIndex, references)
  const stem = generated.stem.trim()
  const explanation = generated.explanation.trim()
  return {
    stem,
    options,
    answer,
    explanation,
    sourceKind: source.kind,
    sourceRef: source.ref,
    problem: validateQuestion(slot.type, { stem, options, answer, explanation })
  }
}

async function regenerateUntilValid(params: {
  spec: ExamSpec
  sources: SearchResult[]
  llm: LlmCredentials
  slot: BlueprintItem
  draft: Draft
}): Promise<Draft> {
  const references = buildReferencesFor({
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
  const sources = await collectSources(buildSearchQueries(spec))
  const references = buildReferencesFor({
    spec,
    sources,
    queries: [`${spec.course} ${spec.scope}`]
  })
  const blueprint = await assignBlueprint({ spec, slots, references, llm })

  insertExam({
    id,
    title: `${spec.course} 期末模拟卷`,
    spec,
    blueprint,
    sources,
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
    const { spec, blueprint, sources } = exam
    const batches = chunk(blueprint, BATCH_SIZE)
    const totalSteps = batches.length + 3
    let step = 0

    const drafts = new Map<string, Draft>()
    for (const batch of batches) {
      step++
      setExamProgress(id, '生成题目', step, totalSteps)
      const references = buildReferencesFor({
        spec,
        sources,
        queries: batch.map((slot) => slotQuery(spec, slot))
      })
      const generated = await generateForSlots({ spec, slots: batch, references, llm })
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
      ordered.push(await regenerateUntilValid({ spec, sources, llm, slot, draft }))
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
      const references = buildReferencesFor({ spec, sources, queries: [slotQuery(spec, slot)] })
      const [generated] = await generateForSlots({
        spec,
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
        sourceKind: draft.sourceKind,
        sourceRef: draft.sourceRef
      })
    }

    step++
    setExamProgress(id, '审校', step, totalSteps)
    const reviewed = listQuestions(id)
    const issues = await reviewQuestions({ spec, questions: reviewed, llm })
    for (const [questionId, issue] of issues) {
      const question = reviewed.find((item) => item.id === questionId)
      if (!question) continue
      const slot = blueprint[question.seq - 1]
      const references = buildReferencesFor({ spec, sources, queries: [slotQuery(spec, slot)] })
      const [generated] = await generateForSlots({
        spec,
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
