import { randomUUID } from 'node:crypto'
import {
  ExamSpecSchema,
  type Attempt,
  type AttemptAnswer,
  type AttemptStatus,
  type AttemptSummary,
  type Question,
  type WrongBookEntry
} from '../../shared/exam'
import { getDb } from '../db'

type AttemptRow = {
  id: string
  exam_id: string
  exam_title: string
  spec_json: string
  status: AttemptStatus
  started_at: string
  submitted_at: string | null
  duration_seconds: number
}

type AnswerRow = {
  attempt_id: string
  question_id: string
  question_json: string
  seq: number
  answer: string
  score: number
  graded: number
  feedback: string | null
}

type WrongRow = {
  question_id: string
  exam_id: string
  exam_title: string
  question_json: string
  wrong_count: number
  last_answer: string
  last_wrong_at: string
}

const ATTEMPT_SELECT = `
  SELECT a.*, e.title AS exam_title, e.spec_json AS spec_json
  FROM attempts a
  JOIN exams e ON e.id = a.exam_id
`

function mapAnswer(row: AnswerRow): AttemptAnswer {
  return {
    question: JSON.parse(row.question_json) as Question,
    answer: row.answer,
    score: row.score,
    graded: row.graded === 1,
    feedback: row.feedback
  }
}

function mapAttempt(row: AttemptRow, answers: AttemptAnswer[]): Attempt {
  const spec = ExamSpecSchema.parse(JSON.parse(row.spec_json))
  return {
    id: row.id,
    examId: row.exam_id,
    examTitle: row.exam_title,
    durationMinutes: spec.durationMinutes,
    status: row.status,
    startedAt: row.started_at,
    submittedAt: row.submitted_at,
    durationSeconds: row.duration_seconds,
    answers,
    totalScore: answers.reduce((sum, item) => sum + item.score, 0),
    maxScore: answers.reduce((sum, item) => sum + item.question.score, 0)
  }
}

export function createAttempt(examId: string, questions: Question[]): Attempt {
  const id = randomUUID()
  const startedAt = new Date().toISOString()
  const insertAnswer = getDb().prepare(
    `INSERT INTO attempt_answers (attempt_id, question_id, question_json, seq, answer)
     VALUES (?, ?, ?, ?, '')`
  )

  getDb().transaction(() => {
    getDb()
      .prepare(
        'INSERT INTO attempts (id, exam_id, status, started_at) VALUES (?, ?, ?, ?)'
      )
      .run(id, examId, 'in_progress', startedAt)
    for (const question of questions) {
      insertAnswer.run(id, question.id, JSON.stringify(question), question.seq)
    }
  })()

  const attempt = getAttempt(id)
  if (!attempt) throw new Error('答题记录创建失败')
  return attempt
}

export function getAttempt(id: string): Attempt | null {
  const row = getDb().prepare(`${ATTEMPT_SELECT} WHERE a.id = ?`).get(id) as AttemptRow | undefined
  if (!row) return null
  const answers = getDb()
    .prepare('SELECT * FROM attempt_answers WHERE attempt_id = ? ORDER BY seq')
    .all(id) as AnswerRow[]
  return mapAttempt(row, answers.map(mapAnswer))
}

export function listAttempts(examId?: string): AttemptSummary[] {
  const rows = (
    examId
      ? getDb().prepare(`${ATTEMPT_SELECT} WHERE a.exam_id = ? ORDER BY a.started_at DESC`).all(examId)
      : getDb().prepare(`${ATTEMPT_SELECT} ORDER BY a.started_at DESC`).all()
  ) as AttemptRow[]

  return rows.map((row) => {
    const answers = getDb()
      .prepare('SELECT * FROM attempt_answers WHERE attempt_id = ?')
      .all(row.id) as AnswerRow[]
    const attempt = mapAttempt(row, answers.map(mapAnswer))
    return {
      id: attempt.id,
      examId: attempt.examId,
      examTitle: attempt.examTitle,
      status: attempt.status,
      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,
      durationSeconds: attempt.durationSeconds,
      totalScore: attempt.totalScore,
      maxScore: attempt.maxScore
    }
  })
}

export function saveAttemptAnswer(attemptId: string, questionId: string, answer: string): void {
  getDb()
    .prepare('UPDATE attempt_answers SET answer = ? WHERE attempt_id = ? AND question_id = ?')
    .run(answer, attemptId, questionId)
}

export function finishAttempt(attemptId: string, durationSeconds: number): void {
  getDb()
    .prepare(
      `UPDATE attempts SET status = 'submitted', submitted_at = ?, duration_seconds = ? WHERE id = ?`
    )
    .run(new Date().toISOString(), durationSeconds, attemptId)
}

export function setAttemptAnswerGrade(
  attemptId: string,
  questionId: string,
  score: number,
  graded: boolean,
  feedback: string | null
): void {
  getDb()
    .prepare(
      `UPDATE attempt_answers SET score = ?, graded = ?, feedback = ?
       WHERE attempt_id = ? AND question_id = ?`
    )
    .run(score, graded ? 1 : 0, feedback, attemptId, questionId)
}

export function recordWrongAnswer(
  question: Question,
  examId: string,
  answer: string
): void {
  getDb()
    .prepare(
      `INSERT INTO wrong_book (question_id, exam_id, question_json, wrong_count, last_answer, last_wrong_at, dismissed)
       VALUES (?, ?, ?, 1, ?, ?, 0)
       ON CONFLICT(question_id) DO UPDATE SET
         question_json = excluded.question_json,
         exam_id = excluded.exam_id,
         wrong_count = wrong_book.wrong_count + 1,
         last_answer = excluded.last_answer,
         last_wrong_at = excluded.last_wrong_at,
         dismissed = 0`
    )
    .run(question.id, examId, JSON.stringify(question), answer, new Date().toISOString())
}

export function listWrongBook(): WrongBookEntry[] {
  const rows = getDb()
    .prepare(
      `SELECT w.question_id, w.exam_id, w.question_json, w.wrong_count, w.last_answer, w.last_wrong_at,
              e.title AS exam_title
       FROM wrong_book w
       LEFT JOIN exams e ON e.id = w.exam_id
       WHERE w.dismissed = 0
       ORDER BY w.last_wrong_at DESC`
    )
    .all() as WrongRow[]

  return rows.map((row) => ({
    question: JSON.parse(row.question_json) as Question,
    examId: row.exam_id,
    examTitle: row.exam_title ?? '已删除的试卷',
    wrongCount: row.wrong_count,
    lastAnswer: row.last_answer,
    lastWrongAt: row.last_wrong_at
  }))
}

export function dismissWrongBookEntry(questionId: string): void {
  getDb().prepare('UPDATE wrong_book SET dismissed = 1 WHERE question_id = ?').run(questionId)
}
