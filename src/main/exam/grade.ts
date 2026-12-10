import { z } from 'zod'
import type { ExamSpec, Question } from '../../shared/exam'
import { generateStructured } from '../llm/structured'
import type { LlmCredentials } from './blueprint'
import { describeCourse } from './context'
import { normalizeAnswer } from './validate'

const OBJECTIVE_TYPES = new Set(['single_choice', 'multiple_choice', 'true_false'])

export function isObjective(question: Question): boolean {
  return OBJECTIVE_TYPES.has(question.type)
}

function letters(value: string): string {
  return [...new Set(value.toUpperCase().replace(/[^A-Z]/g, ''))].sort().join('')
}

export function gradeObjective(question: Question, answer: string): number {
  if (question.type === 'single_choice') {
    return letters(answer) === letters(question.answer) ? question.score : 0
  }

  if (question.type === 'multiple_choice') {
    const expected = letters(question.answer)
    const actual = letters(answer)
    if (actual === '') return 0
    if (actual === expected) return question.score
    // 少选但没有错选：按一半给分
    const hasWrongPick = [...actual].some((letter) => !expected.includes(letter))
    if (!hasWrongPick) return question.score / 2
    return 0
  }

  if (question.type === 'true_false') {
    const expected = normalizeAnswer('true_false', question.answer)
    const actual = normalizeAnswer('true_false', answer)
    return expected === actual ? question.score : 0
  }

  return 0
}

const SYSTEM_PROMPT = `你是一位严谨的大学课程阅卷老师。请根据参考答案与解析，为学生的作答评分。

评分要求：
1. 满分不得超过题目分值，得分不低于 0，可以给部分分。
2. 只依据学生实际写出的内容给分，答非所问、留空或与参考答案完全无关的给 0 分。
3. 填空题按关键词与表述准确性给分；简答题、计算题与其他题型按要点覆盖与结论正确性给分。
4. feedback 用一两句话说明得分理由与主要问题。
5. 严格按照题目顺序输出，条目数量必须与题目数量完全一致。`

const GradeSchema = z.object({
  results: z.array(
    z.object({
      index: z.number().int(),
      score: z.number().min(0),
      feedback: z.string().min(1)
    })
  )
})

export async function gradeSubjective(params: {
  spec: ExamSpec
  items: Array<{ question: Question; answer: string }>
  llm: LlmCredentials
}): Promise<Map<string, { score: number; feedback: string }>> {
  const graded = new Map<string, { score: number; feedback: string }>()
  if (params.items.length === 0) return graded

  const blocks = params.items.map(({ question, answer }, index) =>
    [
      `题目 ${index + 1}（满分 ${question.score} 分）`,
      `题干：${question.stem}`,
      `参考答案：${question.answer}`,
      `解析：${question.explanation}`,
      `学生作答：${answer.trim() === '' ? '（未作答）' : answer}`
    ].join('\n')
  )

  const result = await generateStructured({
    ...params.llm,
    system: SYSTEM_PROMPT,
    user: [
      describeCourse(params.spec),
      '',
      '待批改题目：',
      '',
      blocks.join('\n\n'),
      '',
      '请为每道题输出得分与评语。'
    ].join('\n'),
    schema: GradeSchema,
    maxRetries: 1
  })

  for (const item of result.results) {
    const target = params.items[item.index - 1]
    if (!target) continue
    graded.set(target.question.id, {
      score: Math.min(Math.max(item.score, 0), target.question.score),
      feedback: item.feedback
    })
  }

  return graded
}
