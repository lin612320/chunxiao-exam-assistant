import { z } from 'zod'
import {
  GeneratedQuestionSchema,
  type BlueprintItem,
  type ExamSpec,
  type GeneratedQuestion,
  type ScopePlan
} from '../../shared/exam'
import { generateStructured } from '../llm/structured'
import type { LlmCredentials } from './blueprint'
import { buildKnowledgeContext, describeAssignedSlots, describeCourse, type Reference } from './context'

const SYSTEM_PROMPT = `你是一位严谨的大学课程命题专家。请为给定的每个命题槽位命制一道题目。

要求：
1. 题目必须围绕该槽位指定的知识点，难度与槽位一致，不得超出考试范围。
2. 题干表述清晰、无歧义；选项内容互不重复。
3. 单选题必须只有一个正确答案；多选题必须有两个及以上正确答案。
4. 选项按顺序给出，label 依次为 A、B、C、D…
5. 判断题的答案只能是"正确"或"错误"。
6. 填空题给出标准答案文本；简答题与计算题给出完整参考答案。
7. 解析必须说明得出答案的理由。
8. 如果题目内容直接依据了某条参考资料，把该资料的编号填入 sourceIndex（从 1 开始）；否则填 null。优先依据"教材/资料"类条目。
9. 数学公式一律用 LaTeX 书写：行内公式用 $...$，独立公式用 $$...$$，不要用图片或纯文本拼写公式。
10. 需要对比数据时使用 Markdown 表格，表头行下方必须有一行由短横线组成的分隔行。
11. 题目需要配图时（树、图、流程图、示意图等），在 figure 字段输出一段自包含的 SVG：
    必须带 xmlns 与 viewBox，只能使用 svg、g、path、rect、circle、ellipse、line、polyline、polygon、text、tspan、defs、marker、linearGradient、stop 标签；
    不得包含脚本、外链图片、事件属性；文字用中文，线条与文字颜色用深色（如 #15171a）。不需要配图时 figure 填 null。
12. 严格按照槽位顺序输出，条目数量必须与槽位数量完全一致。
13. 自定义题型一律是主观题：不要给选项，答案给出完整参考答案，并遵守槽位标注的命题要求。`

export async function generateForSlots(params: {
  spec: ExamSpec
  plan: ScopePlan | null
  slots: BlueprintItem[]
  references: Reference[]
  llm: LlmCredentials
  feedback?: string
}): Promise<GeneratedQuestion[]> {
  const schema = z.object({
    questions: z.array(GeneratedQuestionSchema).length(params.slots.length)
  })

  const sections = [
    describeCourse(params.spec, params.plan),
    '',
    `需要命题的槽位（共 ${params.slots.length} 个，按顺序）：`,
    describeAssignedSlots(params.slots),
    '',
    buildKnowledgeContext(params.references)
  ]

  if (params.feedback) {
    sections.push('', `注意：上一轮生成存在以下问题，请避免重复：\n${params.feedback}`)
  }

  sections.push('', '请为每个槽位输出一道题目。')

  const result = await generateStructured({
    ...params.llm,
    system: SYSTEM_PROMPT,
    user: sections.join('\n'),
    schema,
    maxRetries: 2
  })

  return result.questions
}
