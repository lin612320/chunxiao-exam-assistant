import {
  DIFFICULTY_LABELS,
  questionTypeLabel,
  type CustomQuestionType,
  type Exam,
  type Question,
  type QuestionType
} from '../../shared/exam'
import { getCustomQuestionTypes } from '../exam/customTypes'

export type ExportSection = {
  heading: string
  questions: Question[]
}

export type ExportPaper = {
  title: string
  subtitle: string
  meta: string[]
  sections: ExportSection[]
  showAnswers: boolean
}

const NUMERALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十']

export function sourceText(question: Question): string {
  if (question.sourceKind === 'model') return '模型知识'
  return question.sourceRef ?? '模型知识'
}

export function questionFootnote(question: Question): string {
  return `知识点：${question.knowledgePoints.join('、')}　难度：${DIFFICULTY_LABELS[question.difficulty]}　来源：${sourceText(question)}`
}

function sectionHeading(
  index: number,
  type: QuestionType,
  questions: Question[],
  customTypes: CustomQuestionType[]
): string {
  const total = questions.reduce((sum, question) => sum + question.score, 0)
  const scores = new Set(questions.map((question) => question.score))
  const each = scores.size === 1 ? `，每题 ${questions[0].score} 分` : ''
  const numeral = NUMERALS[index] ?? String(index + 1)
  return `${numeral}、${questionTypeLabel(type, customTypes)}（共 ${questions.length} 题${each}，共 ${total} 分）`
}

function groupSections(questions: Question[]): ExportSection[] {
  const customTypes = getCustomQuestionTypes()
  const groups: Array<{ type: QuestionType; items: Question[] }> = []
  for (const question of questions) {
    const last = groups[groups.length - 1]
    if (last && last.type === question.type) {
      last.items.push(question)
    } else {
      groups.push({ type: question.type, items: [question] })
    }
  }
  return groups.map((group, index) => ({
    heading: sectionHeading(index, group.type, group.items, customTypes),
    questions: group.items
  }))
}

export function buildPapers(exam: Exam, variant: 'student' | 'answer' | 'both'): ExportPaper[] {
  const sections = groupSections(exam.questions)
  const meta = [
    `专业：${exam.spec.major}`,
    `课程：${exam.spec.course}`,
    `满分：${exam.spec.totalScore} 分`,
    `考试时长：${exam.spec.durationMinutes} 分钟`
  ]

  const student: ExportPaper = {
    title: exam.title,
    subtitle: '',
    meta: [...meta, '姓名：＿＿＿＿＿　学号：＿＿＿＿＿　班级：＿＿＿＿＿'],
    sections,
    showAnswers: false
  }
  const answer: ExportPaper = {
    title: exam.title,
    subtitle: '参考答案与解析',
    meta,
    sections,
    showAnswers: true
  }

  if (variant === 'student') return [student]
  if (variant === 'answer') return [answer]
  return [student, answer]
}

export function paperHeading(paper: ExportPaper): string {
  return paper.subtitle ? `${paper.title} · ${paper.subtitle}` : paper.title
}
