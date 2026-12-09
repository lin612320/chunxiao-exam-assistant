import type { Option, QuestionType, SourceKind } from '../../shared/exam'
import type { Reference } from './context'

const TRUE_WORDS = ['正确', '对', '是', 'true', 't']
const FALSE_WORDS = ['错误', '错', '否', 'false', 'f']

export function normalizeOptions(
  options: Array<{ label: string; text: string }> | null | undefined
): Option[] | null {
  if (!options || options.length === 0) return null
  return options.map((option, index) => ({
    label: String.fromCharCode(65 + index),
    text: option.text.trim()
  }))
}

export function normalizeAnswer(type: QuestionType, rawAnswer: string): string {
  const answer = rawAnswer.trim()
  switch (type) {
    case 'single_choice':
      return answer.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1) || answer
    case 'multiple_choice': {
      const letters = [...new Set(answer.toUpperCase().replace(/[^A-Z]/g, '').split(''))].sort()
      return letters.join('') || answer
    }
    case 'true_false': {
      const lower = answer.toLowerCase()
      if (TRUE_WORDS.includes(lower)) return '正确'
      if (FALSE_WORDS.includes(lower)) return '错误'
      return answer
    }
    default:
      return answer
  }
}

export function validateQuestion(
  type: QuestionType,
  question: { stem: string; options: Option[] | null; answer: string; explanation: string }
): string | null {
  if (question.stem.trim() === '') return '题干为空'
  if (question.answer.trim() === '') return '答案为空'
  if (question.explanation.trim() === '') return '解析为空'

  if (type === 'single_choice' || type === 'multiple_choice') {
    const minOptions = type === 'single_choice' ? 3 : 4
    if (!question.options || question.options.length < minOptions) {
      return `${type === 'single_choice' ? '单选题' : '多选题'}至少需要 ${minOptions} 个选项`
    }
    const texts = question.options.map((option) => option.text.trim().toLowerCase())
    if (new Set(texts).size !== texts.length) return '存在内容完全相同的选项'

    const labels = question.options.map((option) => option.label)
    const letters = [...question.answer]
    const unknown = letters.filter((letter) => !labels.includes(letter))
    if (unknown.length > 0) return `答案 ${question.answer} 指向不存在的选项`
    if (type === 'single_choice' && letters.length !== 1) return '单选题答案必须只有 1 个选项'
    if (type === 'multiple_choice' && letters.length < 2) return '多选题答案至少需要 2 个选项'
    return null
  }

  if (type === 'true_false') {
    if (question.answer !== '正确' && question.answer !== '错误') {
      return '判断题答案必须是"正确"或"错误"'
    }
    return null
  }

  return null
}

export function resolveSource(
  sourceIndex: number | null | undefined,
  references: Reference[]
): { kind: SourceKind; ref: string | null } {
  if (sourceIndex == null) return { kind: 'model', ref: null }
  const reference = references[sourceIndex - 1]
  if (!reference) return { kind: 'model', ref: null }
  return { kind: reference.kind, ref: reference.ref }
}

function bigrams(text: string): Set<string> {
  const normalized = text.replace(/\s+/g, '').toLowerCase()
  const grams = new Set<string>()
  for (let index = 0; index < normalized.length - 1; index++) {
    grams.add(normalized.slice(index, index + 2))
  }
  return grams
}

export function stemSimilarity(a: string, b: string): number {
  const setA = bigrams(a)
  const setB = bigrams(b)
  if (setA.size === 0 || setB.size === 0) return 0
  let intersection = 0
  for (const gram of setA) {
    if (setB.has(gram)) intersection++
  }
  return intersection / (setA.size + setB.size - intersection)
}

export function findDuplicateStems(stems: string[], threshold = 0.8): number[] {
  const duplicates: number[] = []
  for (let index = 1; index < stems.length; index++) {
    for (let earlier = 0; earlier < index; earlier++) {
      if (stems[earlier].trim() === '') continue
      if (stemSimilarity(stems[index], stems[earlier]) >= threshold) {
        duplicates.push(index)
        break
      }
    }
  }
  return duplicates
}
