import type { Attempt, AttemptSummary, WrongBookEntry } from '../../shared/exam'
import { API_KEY_SECRET, getSecret } from '../secret'
import { getLlmSettings } from '../settings'
import {
  createAttempt,
  dismissWrongBookEntry,
  finishAttempt,
  getAttempt,
  listAttempts,
  listWrongBook,
  recordWrongAnswer,
  saveAttemptAnswer,
  setAttemptAnswerGrade
} from './attempt'
import type { LlmCredentials } from './blueprint'
import { gradeObjective, gradeSubjective, isObjective } from './grade'
import { getExam } from './repo'

function credentials(): LlmCredentials | null {
  const apiKey = getSecret(API_KEY_SECRET)
  return apiKey ? { ...getLlmSettings(), apiKey } : null
}

function requireAttempt(id: string): Attempt {
  const attempt = getAttempt(id)
  if (!attempt) throw new Error('答题记录不存在')
  return attempt
}

export function startAttempt(examId: string): Attempt {
  const exam = getExam(examId)
  if (!exam) throw new Error('试卷不存在')
  if (exam.questions.length === 0) throw new Error('试卷还没有题目，请先生成题目')
  return createAttempt(examId, exam.questions)
}

export function getAttemptById(id: string): Attempt | null {
  return getAttempt(id)
}

export function listExamAttempts(examId?: string): AttemptSummary[] {
  return listAttempts(examId)
}

export function answerQuestion(attemptId: string, questionId: string, answer: string): void {
  const attempt = requireAttempt(attemptId)
  if (attempt.status !== 'in_progress') throw new Error('该次答题已交卷，无法修改')
  if (!attempt.answers.some((item) => item.question.id === questionId)) {
    throw new Error('题目不属于本次答题')
  }
  saveAttemptAnswer(attemptId, questionId, answer)
}

export async function submitAttempt(attemptId: string): Promise<Attempt> {
  const attempt = requireAttempt(attemptId)
  if (attempt.status === 'submitted') return attempt

  const exam = getExam(attempt.examId)
  const spec = exam?.spec

  for (const item of attempt.answers) {
    if (!isObjective(item.question)) continue
    const score = gradeObjective(item.question, item.answer)
    const full = score >= item.question.score
    setAttemptAnswerGrade(
      attemptId,
      item.question.id,
      score,
      true,
      full ? null : `参考答案：${item.question.answer}`
    )
  }

  const subjective = attempt.answers.filter((item) => !isObjective(item.question))
  const llm = credentials()
  if (subjective.length > 0 && llm && spec) {
    const grades = await gradeSubjective({
      spec,
      items: subjective.map((item) => ({ question: item.question, answer: item.answer })),
      llm
    })
    for (const item of subjective) {
      const grade = grades.get(item.question.id)
      if (grade) {
        setAttemptAnswerGrade(attemptId, item.question.id, grade.score, true, grade.feedback)
      } else {
        setAttemptAnswerGrade(attemptId, item.question.id, 0, false, '模型未返回该题评分，请人工核对')
      }
    }
  } else {
    for (const item of subjective) {
      setAttemptAnswerGrade(
        attemptId,
        item.question.id,
        0,
        false,
        llm ? '缺少试卷信息，无法自动批改' : '未配置模型 API Key，主观题未自动批改'
      )
    }
  }

  const elapsed = Math.max(
    0,
    Math.round((Date.now() - new Date(attempt.startedAt).getTime()) / 1000)
  )
  finishAttempt(attemptId, elapsed)

  const finished = getAttempt(attemptId)
  if (!finished) throw new Error('交卷失败')

  for (const item of finished.answers) {
    if (item.graded && item.score < item.question.score) {
      recordWrongAnswer(item.question, finished.examId, item.answer)
    }
  }

  return finished
}

export function listWrongBookEntries(): WrongBookEntry[] {
  return listWrongBook()
}

export function removeWrongBookEntry(questionId: string): void {
  dismissWrongBookEntry(questionId)
}
