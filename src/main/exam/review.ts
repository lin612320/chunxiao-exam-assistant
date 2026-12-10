import { z } from 'zod'
import {
  questionTypeLabel,
  ReviewIssueSchema,
  type ExamSpec,
  type Question,
  type ScopePlan
} from '../../shared/exam'
import { generateStructured } from '../llm/structured'
import type { LlmCredentials } from './blueprint'
import { describeCourse } from './context'
import { getCustomQuestionTypes } from './customTypes'
import { chunk } from './slots'

const SYSTEM_PROMPT = `你是一位严格的试卷审校专家。请审查给定的题目，只报告确实存在问题的题目。

需要报告的问题包括：答案错误、选项有歧义或存在多个正确答案、题目超出考试范围、题干表述不清、解析与答案不一致。
如果题目没有问题，不要报告。index 必须是对应题目的序号。

重要：只有单选题和多选题带选项。判断题、填空题、简答题、计算题以及自定义题型本来就没有选项，答案直接是"正确/错误"或文本，
不要因为这类题目缺少选项而报告问题，也不要要求它们统一成选项格式。

题目中的数学公式使用 LaTeX（$...$ 或 $$...$$），表格使用 Markdown，这是正常格式，不要因此报告问题。`

const REVIEW_BATCH_SIZE = 10

export async function reviewQuestions(params: {
  spec: ExamSpec
  plan: ScopePlan | null
  questions: Question[]
  llm: LlmCredentials
}): Promise<Map<string, string>> {
  const issues = new Map<string, string>()
  const customTypes = getCustomQuestionTypes()

  for (const batch of chunk(params.questions, REVIEW_BATCH_SIZE)) {
    const blocks = batch.map((question, index) => {
      const lines = [
        `题目 ${index + 1}（${questionTypeLabel(question.type, customTypes)}，知识点：${question.knowledgePoints.join('、')}）`,
        `题干：${question.stem}`
      ]
      if (question.options) {
        lines.push(question.options.map((option) => `${option.label}. ${option.text}`).join('\n'))
      }
      lines.push(`答案：${question.answer}`, `解析：${question.explanation}`)
      return lines.join('\n')
    })

    const result = await generateStructured({
      ...params.llm,
      system: SYSTEM_PROMPT,
      user: [
        describeCourse(params.spec, params.plan),
        '',
        '待审题目：',
        '',
        blocks.join('\n\n'),
        '',
        '请输出存在问题的题目序号与具体问题。'
      ].join('\n'),
      schema: z.object({ issues: z.array(ReviewIssueSchema) }),
      maxRetries: 1
    })

    for (const issue of result.issues) {
      const target = batch[issue.index - 1]
      if (target) issues.set(target.id, issue.issue)
    }
  }

  return issues
}
