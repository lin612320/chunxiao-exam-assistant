import {
  DIFFICULTY_LABELS,
  DIFFICULTY_TARGET_LABELS,
  QUESTION_TYPE_LABELS,
  type BlueprintItem,
  type ExamSpec,
  type SearchResult
} from '../../shared/exam'

export function buildSearchQueries(spec: ExamSpec): string[] {
  const queries = [`${spec.course} 期末考试 知识点 重点`]

  if (spec.textbook.trim() !== '') {
    queries.push(`${spec.course} ${spec.textbook.trim()} 教材 章节 考点`)
  }

  const scopeLines = spec.scope
    .split(/[\n;；]/)
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .slice(0, 2)
  for (const line of scopeLines) {
    queries.push(`${spec.course} ${line} 考点`)
  }

  if (queries.length < 3) {
    queries.push(`${spec.course} ${spec.major} 复习大纲`)
  }

  return queries.slice(0, 4)
}

export function buildKnowledgeContext(sources: SearchResult[]): string {
  if (sources.length === 0) {
    return '本次未获取到联网参考资料。请依据你自身的学科知识命题，并确保内容不超出考试范围。'
  }
  return [
    '以下是联网检索到的参考资料，编号从 1 开始：',
    ...sources.map(
      (source, index) => `[${index + 1}] ${source.title}\n来源：${source.url}\n摘要：${source.snippet}`
    )
  ].join('\n\n')
}

export function describeCourse(spec: ExamSpec): string {
  const lines = [`课程：${spec.course}`, `专业：${spec.major}`]
  if (spec.textbook.trim() !== '') lines.push(`教材：${spec.textbook.trim()}`)
  lines.push(
    `考试范围：${spec.scope}`,
    `满分：${spec.totalScore} 分`,
    `目标难度：${DIFFICULTY_TARGET_LABELS[spec.difficulty]}`
  )
  return lines.join('\n')
}

export function describeSlots(slots: BlueprintItem[]): string {
  return slots
    .map((slot, index) => `${index + 1}. ${QUESTION_TYPE_LABELS[slot.type]}，${slot.score} 分`)
    .join('\n')
}

export function describeAssignedSlots(slots: BlueprintItem[]): string {
  return slots
    .map(
      (slot, index) =>
        `${index + 1}. ${QUESTION_TYPE_LABELS[slot.type]}，${slot.score} 分，章节：${slot.chapter}，知识点：${slot.knowledgePoint}，难度：${DIFFICULTY_LABELS[slot.difficulty]}`
    )
    .join('\n')
}
