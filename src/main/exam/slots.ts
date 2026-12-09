import type { BlueprintItem, ExamSpec } from '../../shared/exam'

export function buildSlots(spec: ExamSpec): BlueprintItem[] {
  const slots: BlueprintItem[] = []
  for (const section of spec.sections) {
    for (let index = 0; index < section.count; index++) {
      slots.push({
        id: `slot-${slots.length + 1}`,
        type: section.type,
        score: section.scoreEach,
        chapter: '',
        knowledgePoint: '',
        difficulty: 'medium'
      })
    }
  }
  return slots
}

export function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = []
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size))
  }
  return chunks
}
