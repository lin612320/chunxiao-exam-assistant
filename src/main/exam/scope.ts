import { ScopePlanSchema, type ExamSpec, type ScopePlan } from '../../shared/exam'
import { generateStructured } from '../llm/structured'
import { retrieveOutline } from '../materials/retrieve'
import type { LlmCredentials } from './blueprint'

const SYSTEM_PROMPT = `你是一位熟悉高校课程的教学秘书。用户会用自然语言描述考试范围，例如"12章以前""第3到第8章""除了动态规划都考""全书"。

请把这段描述解释成明确的考试范围：
1. summary：用一句话复述你理解的范围，必须写明章节边界或包含/排除关系。
2. chapters：列出该范围内覆盖的章节或主题名称，尽量具体，8 到 20 条。
3. keywords：用于在教材和网络上检索资料的知识点名词，6 到 12 条。

如果给了教材开头片段，请尽量沿用其中的章节名称。如果用户已经逐条列出了章节，就原样整理，不要增删。`

function dedupe(items: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const item of items) {
    const value = item.trim()
    if (value === '' || seen.has(value)) continue
    seen.add(value)
    result.push(value)
  }
  return result
}

export function fallbackScopePlan(spec: ExamSpec): ScopePlan {
  const lines = dedupe(spec.scope.split(/[\n;；,，、]/))
  return {
    summary: spec.scope.trim(),
    chapters: lines.length > 0 ? lines : [spec.course],
    keywords: lines.length > 0 ? lines.slice(0, 12) : [spec.course]
  }
}

export async function interpretScope(params: {
  spec: ExamSpec
  llm: LlmCredentials
}): Promise<ScopePlan> {
  const outline = retrieveOutline(params.spec.materialIds)
  const sections = [
    `课程：${params.spec.course}`,
    `专业：${params.spec.major}`,
    params.spec.textbook.trim() !== '' ? `教材：${params.spec.textbook.trim()}` : '',
    `用户描述的考试范围：${params.spec.scope}`
  ].filter((line) => line !== '')

  if (outline.length > 0) {
    sections.push(
      '',
      '教材开头片段（可能包含目录）：',
      outline.map((item) => `《${item.filename}》第 ${item.pageIndex + 1} 页：${item.text.slice(0, 500)}`).join('\n\n')
    )
  }

  try {
    const result = await generateStructured({
      ...params.llm,
      system: SYSTEM_PROMPT,
      user: [...sections, '', '请输出范围解读结果。'].join('\n'),
      schema: ScopePlanSchema,
      maxRetries: 1
    })
    const chapters = dedupe(result.chapters)
    return {
      summary: result.summary.trim(),
      chapters: chapters.length > 0 ? chapters : fallbackScopePlan(params.spec).chapters,
      keywords: dedupe(result.keywords).slice(0, 12)
    }
  } catch {
    return fallbackScopePlan(params.spec)
  }
}
