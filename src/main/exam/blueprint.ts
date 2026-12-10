import { z } from 'zod'
import {
  BlueprintAssignmentItemSchema,
  type BlueprintItem,
  type ExamSpec,
  type ScopePlan
} from '../../shared/exam'
import { generateStructured } from '../llm/structured'
import { buildKnowledgeContext, describeCourse, describeSlots, type Reference } from './context'

export type LlmCredentials = {
  baseUrl: string
  apiKey: string
  model: string
  temperature: number
}

const SYSTEM_PROMPT = `你是一位有二十年经验的大学课程命题专家。你的任务是为一份期末模拟卷制定命题蓝图：为每个题目槽位分配章节、知识点和难度。

要求：
1. 知识点必须落在给定的考试范围内，不得超纲；如果给出了"范围解读"和"覆盖章节"，以它们为准。
2. 章节名沿用"覆盖章节"里的写法，不要自创章节编号。
3. 尽量让不同槽位覆盖不同知识点，保证覆盖面；同一知识点最多重复两次。
4. 难度分布要贴合目标难度。
5. 严格按照槽位顺序输出，条目数量必须与槽位数量完全一致。`

export async function assignBlueprint(params: {
  spec: ExamSpec
  plan: ScopePlan | null
  slots: BlueprintItem[]
  references: Reference[]
  llm: LlmCredentials
}): Promise<BlueprintItem[]> {
  const schema = z.object({
    items: z.array(BlueprintAssignmentItemSchema).length(params.slots.length)
  })

  const user = [
    describeCourse(params.spec, params.plan),
    '',
    `题目槽位（共 ${params.slots.length} 个，按顺序）：`,
    describeSlots(params.slots),
    '',
    buildKnowledgeContext(params.references),
    '',
    '请为每个槽位输出 chapter、knowledgePoint、difficulty。'
  ].join('\n')

  const result = await generateStructured({
    ...params.llm,
    system: SYSTEM_PROMPT,
    user,
    schema,
    maxRetries: 2
  })

  return params.slots.map((slot, index) => ({
    ...slot,
    chapter: result.items[index].chapter.trim(),
    knowledgePoint: result.items[index].knowledgePoint.trim(),
    difficulty: result.items[index].difficulty
  }))
}
