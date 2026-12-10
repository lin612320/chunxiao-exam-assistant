import {
  DIFFICULTY_LABELS,
  DIFFICULTY_TARGET_LABELS,
  questionTypeLabel,
  questionTypeRequirement,
  type BlueprintItem,
  type ExamSpec,
  type MaterialExcerpt,
  type ScopePlan,
  type SearchResult
} from '../../shared/exam'
import { getCustomQuestionTypes } from './customTypes'

export type Reference = {
  kind: 'web' | 'material'
  title: string
  ref: string
  body: string
}

export function buildReferences(sources: SearchResult[], excerpts: MaterialExcerpt[]): Reference[] {
  return [
    ...excerpts.map((excerpt) => ({
      kind: 'material' as const,
      title: `《${excerpt.filename}》第 ${excerpt.pageIndex + 1} 页`,
      ref: `《${excerpt.filename}》第 ${excerpt.pageIndex + 1} 页`,
      body: excerpt.text
    })),
    ...sources.map((source) => ({
      kind: 'web' as const,
      title: source.title,
      ref: source.url,
      body: source.snippet
    }))
  ]
}

export function buildSearchQueries(spec: ExamSpec, plan: ScopePlan | null): string[] {
  const queries = [`${spec.course} 期末考试 知识点 重点`]

  if (spec.textbook.trim() !== '') {
    queries.push(`${spec.course} ${spec.textbook.trim()} 教材 章节 考点`)
  }

  for (const keyword of (plan?.keywords ?? []).slice(0, 2)) {
    queries.push(`${spec.course} ${keyword} 考点`)
  }

  if (queries.length < 3) {
    queries.push(`${spec.course} ${spec.major} 复习大纲`)
  }

  return queries.slice(0, 4)
}

export function buildKnowledgeContext(references: Reference[]): string {
  if (references.length === 0) {
    return '本次未获取到任何参考资料。请依据你自身的学科知识命题，并确保内容不超出考试范围。'
  }
  return [
    '以下是命题参考资料，编号从 1 开始。标注为"教材/资料"的条目来自用户上传的本地文件，优先级高于联网资料：',
    ...references.map(
      (reference, index) =>
        `[${index + 1}] ${reference.kind === 'material' ? '教材/资料' : '联网'}：${reference.title}\n来源：${reference.ref}\n内容：${reference.body}`
    )
  ].join('\n\n')
}

export function describeCourse(spec: ExamSpec, plan: ScopePlan | null = null): string {
  const lines = [`课程：${spec.course}`, `专业：${spec.major}`]
  if (spec.textbook.trim() !== '') lines.push(`教材：${spec.textbook.trim()}`)
  lines.push(`考试范围：${spec.scope}`)
  if (plan) {
    lines.push(`范围解读：${plan.summary}`, `覆盖章节：${plan.chapters.join('、')}`)
  }
  lines.push(
    `满分：${spec.totalScore} 分`,
    `目标难度：${DIFFICULTY_TARGET_LABELS[spec.difficulty]}`
  )
  return lines.join('\n')
}

export function describeSlots(slots: BlueprintItem[]): string {
  const customTypes = getCustomQuestionTypes()
  return slots
    .map(
      (slot, index) =>
        `${index + 1}. ${questionTypeLabel(slot.type, customTypes)}，${slot.score} 分`
    )
    .join('\n')
}

export function describeAssignedSlots(slots: BlueprintItem[]): string {
  const customTypes = getCustomQuestionTypes()
  return slots
    .map((slot, index) => {
      const requirement = questionTypeRequirement(slot.type, customTypes)
      const tail = requirement === '' ? '' : `，命题要求：${requirement}`
      return `${index + 1}. ${questionTypeLabel(slot.type, customTypes)}，${slot.score} 分，章节：${slot.chapter}，知识点：${slot.knowledgePoint}，难度：${DIFFICULTY_LABELS[slot.difficulty]}${tail}`
    })
    .join('\n')
}
