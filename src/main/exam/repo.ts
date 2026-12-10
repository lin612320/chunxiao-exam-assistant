import { randomUUID } from 'node:crypto'
import {
  ExamSpecSchema,
  type BlueprintItem,
  type Difficulty,
  type Exam,
  type ExamSpec,
  type ExamStatus,
  type ExamSummary,
  type Option,
  type Question,
  type QuestionType,
  type ScopePlan,
  type SearchResult,
  type SourceKind
} from '../../shared/exam'
import { getDb } from '../db'

type ExamRow = {
  id: string
  title: string
  spec_json: string
  blueprint_json: string
  sources_json: string
  scope_plan_json: string | null
  local_hits: number
  status: ExamStatus
  progress_step: string
  progress_done: number
  progress_total: number
  error: string | null
  created_at: string
  question_count?: number
}

type QuestionRow = {
  id: string
  exam_id: string
  seq: number
  type: QuestionType
  score: number
  stem: string
  options_json: string | null
  answer: string
  explanation: string
  figure_svg: string | null
  knowledge_points_json: string
  difficulty: Difficulty
  source_kind: SourceKind
  source_ref: string | null
  review_status: 'ok' | 'flagged'
  review_note: string | null
}

function parseSpec(json: string): ExamSpec {
  return ExamSpecSchema.parse(JSON.parse(json))
}

function mapExam(row: ExamRow): Exam {
  return {
    id: row.id,
    title: row.title,
    spec: parseSpec(row.spec_json),
    blueprint: JSON.parse(row.blueprint_json) as BlueprintItem[],
    sources: JSON.parse(row.sources_json) as SearchResult[],
    scopePlan: row.scope_plan_json ? (JSON.parse(row.scope_plan_json) as ScopePlan) : null,
    localHits: row.local_hits ?? 0,
    status: row.status,
    progressStep: row.progress_step,
    progressDone: row.progress_done,
    progressTotal: row.progress_total,
    error: row.error,
    questions: listQuestions(row.id),
    createdAt: row.created_at
  }
}

function mapQuestion(row: QuestionRow): Question {
  return {
    id: row.id,
    seq: row.seq,
    type: row.type,
    score: row.score,
    stem: row.stem,
    options: row.options_json ? (JSON.parse(row.options_json) as Option[]) : null,
    answer: row.answer,
    explanation: row.explanation,
    figure: row.figure_svg ?? null,
    knowledgePoints: JSON.parse(row.knowledge_points_json) as string[],
    difficulty: row.difficulty,
    sourceKind: row.source_kind,
    sourceRef: row.source_ref,
    reviewStatus: row.review_status,
    reviewNote: row.review_note
  }
}

export function insertExam(params: {
  id: string
  title: string
  spec: ExamSpec
  blueprint: BlueprintItem[]
  sources: SearchResult[]
  scopePlan: ScopePlan | null
  localHits: number
  status: ExamStatus
}): void {
  const now = new Date().toISOString()
  getDb()
    .prepare(
      `INSERT INTO exams (id, title, spec_json, blueprint_json, sources_json, scope_plan_json, local_hits, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      params.id,
      params.title,
      JSON.stringify(params.spec),
      JSON.stringify(params.blueprint),
      JSON.stringify(params.sources),
      params.scopePlan ? JSON.stringify(params.scopePlan) : null,
      params.localHits,
      params.status,
      now,
      now
    )
}

export function setExamBlueprint(id: string, blueprint: BlueprintItem[]): void {
  getDb()
    .prepare('UPDATE exams SET blueprint_json = ?, updated_at = ? WHERE id = ?')
    .run(JSON.stringify(blueprint), new Date().toISOString(), id)
}

export function setExamSources(id: string, sources: SearchResult[]): void {
  getDb()
    .prepare('UPDATE exams SET sources_json = ?, updated_at = ? WHERE id = ?')
    .run(JSON.stringify(sources), new Date().toISOString(), id)
}

export function setExamProgress(id: string, step: string, done: number, total: number): void {
  getDb()
    .prepare(
      'UPDATE exams SET progress_step = ?, progress_done = ?, progress_total = ?, updated_at = ? WHERE id = ?'
    )
    .run(step, done, total, new Date().toISOString(), id)
}

export function setExamStatus(id: string, status: ExamStatus, error: string | null = null): void {
  getDb()
    .prepare('UPDATE exams SET status = ?, error = ?, updated_at = ? WHERE id = ?')
    .run(status, error, new Date().toISOString(), id)
}

export function getExam(id: string): Exam | null {
  const row = getDb().prepare('SELECT * FROM exams WHERE id = ?').get(id) as ExamRow | undefined
  return row ? mapExam(row) : null
}

export function listExams(): ExamSummary[] {
  const rows = getDb()
    .prepare(
      `SELECT e.*, (SELECT count(*) FROM questions q WHERE q.exam_id = e.id) AS question_count
       FROM exams e ORDER BY e.created_at DESC`
    )
    .all() as ExamRow[]

  return rows.map((row) => {
    const spec = parseSpec(row.spec_json)
    return {
      id: row.id,
      title: row.title,
      course: spec.course,
      major: spec.major,
      totalScore: spec.totalScore,
      questionCount: row.question_count ?? 0,
      status: row.status,
      createdAt: row.created_at
    }
  })
}

export function deleteExam(id: string): void {
  getDb().prepare('DELETE FROM exams WHERE id = ?').run(id)
}

export function clearQuestions(examId: string): void {
  getDb().prepare('DELETE FROM questions WHERE exam_id = ?').run(examId)
}

export function insertQuestion(examId: string, question: Omit<Question, 'id'>): Question {
  const id = randomUUID()
  getDb()
    .prepare(
      `INSERT INTO questions (id, exam_id, seq, type, score, stem, options_json, answer, explanation,
         figure_svg, knowledge_points_json, difficulty, source_kind, source_ref, review_status, review_note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      examId,
      question.seq,
      question.type,
      question.score,
      question.stem,
      question.options ? JSON.stringify(question.options) : null,
      question.answer,
      question.explanation,
      question.figure,
      JSON.stringify(question.knowledgePoints),
      question.difficulty,
      question.sourceKind,
      question.sourceRef,
      question.reviewStatus,
      question.reviewNote
    )
  return { id, ...question }
}

export function updateQuestion(question: Question): void {
  getDb()
    .prepare(
      `UPDATE questions SET type = ?, score = ?, stem = ?, options_json = ?, answer = ?, explanation = ?,
         figure_svg = ?, knowledge_points_json = ?, difficulty = ?, source_kind = ?, source_ref = ?,
         review_status = ?, review_note = ? WHERE id = ?`
    )
    .run(
      question.type,
      question.score,
      question.stem,
      question.options ? JSON.stringify(question.options) : null,
      question.answer,
      question.explanation,
      question.figure,
      JSON.stringify(question.knowledgePoints),
      question.difficulty,
      question.sourceKind,
      question.sourceRef,
      question.reviewStatus,
      question.reviewNote,
      question.id
    )
}

export function listQuestions(examId: string): Question[] {
  const rows = getDb()
    .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY seq')
    .all(examId) as QuestionRow[]
  return rows.map(mapQuestion)
}

export function deleteQuestion(id: string): void {
  getDb().prepare('DELETE FROM questions WHERE id = ?').run(id)
}

export function reorderQuestions(examId: string, orderedIds: string[]): void {
  const update = getDb().prepare('UPDATE questions SET seq = ? WHERE id = ? AND exam_id = ?')
  getDb().transaction(() => {
    orderedIds.forEach((id, index) => update.run(index + 1, id, examId))
  })()
}

export function nextQuestionSeq(examId: string): number {
  const row = getDb()
    .prepare('SELECT coalesce(max(seq), 0) AS max_seq FROM questions WHERE exam_id = ?')
    .get(examId) as { max_seq: number }
  return row.max_seq + 1
}
