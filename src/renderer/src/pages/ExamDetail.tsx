import { useEffect, useState } from 'react'
import {
  DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
  type Exam,
  type Question
} from '@shared/exam'
import { useAppStore } from '../store'

type ExamDetailProps = {
  examId: string
  onBack: () => void
}

const POLL_INTERVAL = 1500

const STATUS_LABELS: Record<Exam['status'], string> = {
  draft: '待生成',
  generating: '生成中',
  ready: '已生成',
  failed: '生成失败'
}

const STATUS_STYLES: Record<Exam['status'], string> = {
  draft: 'bg-slate-100 text-slate-600',
  generating: 'bg-indigo-100 text-indigo-700',
  ready: 'bg-emerald-100 text-emerald-700',
  failed: 'bg-rose-100 text-rose-700'
}

const secondaryButton =
  'rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50'

function groupByType(questions: Question[]): Array<{ type: Question['type']; items: Question[] }> {
  const groups: Array<{ type: Question['type']; items: Question[] }> = []
  for (const question of questions) {
    const last = groups[groups.length - 1]
    if (last && last.type === question.type) {
      last.items.push(question)
    } else {
      groups.push({ type: question.type, items: [question] })
    }
  }
  return groups
}

function QuestionCard({ question, showAnswers }: { question: Question; showAnswers: boolean }) {
  const flagged = question.reviewStatus === 'flagged'
  return (
    <li
      className={`rounded-xl border bg-white p-5 ${
        flagged ? 'border-amber-300' : 'border-slate-200'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="text-sm leading-relaxed text-slate-800">
          <span className="mr-2 font-medium text-slate-500">{question.seq}.</span>
          {question.stem}
        </div>
        <span className="shrink-0 text-sm text-slate-500">{question.score} 分</span>
      </div>

      {question.options && (
        <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
          {question.options.map((option) => (
            <li key={option.label}>
              <span className="mr-2 font-medium text-slate-500">{option.label}.</span>
              {option.text}
            </li>
          ))}
        </ul>
      )}

      {showAnswers && (
        <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">
          <div className="font-medium text-slate-800">答案：{question.answer}</div>
          <div className="mt-1.5 leading-relaxed text-slate-600">解析：{question.explanation}</div>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
        <span>知识点：{question.knowledgePoints.join('、')}</span>
        <span>难度：{DIFFICULTY_LABELS[question.difficulty]}</span>
        <span>
          来源：
          {question.sourceKind === 'web' && question.sourceRef ? (
            <a
              className="text-indigo-600 underline"
              href={question.sourceRef}
              target="_blank"
              rel="noreferrer"
            >
              {question.sourceRef}
            </a>
          ) : question.sourceKind === 'material' ? (
            question.sourceRef
          ) : (
            '模型知识'
          )}
        </span>
      </div>

      {question.reviewNote && (
        <div
          className={`mt-3 rounded-lg px-3 py-2 text-xs ${
            flagged ? 'bg-amber-50 text-amber-800' : 'bg-slate-50 text-slate-600'
          }`}
        >
          {flagged ? '需要人工确认：' : ''}
          {question.reviewNote}
        </div>
      )}
    </li>
  )
}

export function ExamDetail({ examId, onBack }: ExamDetailProps) {
  const exam = useAppStore((state) => state.exam)
  const loadExam = useAppStore((state) => state.loadExam)
  const generateExam = useAppStore((state) => state.generateExam)
  const [showAnswers, setShowAnswers] = useState(true)
  const [starting, setStarting] = useState(false)

  const current = exam && exam.id === examId ? exam : null

  useEffect(() => {
    void loadExam(examId)
  }, [examId, loadExam])

  useEffect(() => {
    if (current?.status !== 'generating') return
    const timer = setInterval(() => {
      void loadExam(examId)
    }, POLL_INTERVAL)
    return () => clearInterval(timer)
  }, [current?.status, examId, loadExam])

  async function handleRegenerate() {
    setStarting(true)
    try {
      await generateExam(examId)
      await loadExam(examId)
    } finally {
      setStarting(false)
    }
  }

  if (!current) {
    return <div className="text-sm text-slate-500">正在加载试卷…</div>
  }

  const groups = groupByType(current.questions)
  const progressPercent =
    current.progressTotal > 0 ? Math.round((current.progressDone / current.progressTotal) * 100) : 0

  return (
    <div className="max-w-4xl">
      <button className="text-sm text-slate-600 transition hover:text-slate-900" onClick={onBack}>
        ← 返回试卷列表
      </button>

      <div className="mt-3 flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold">{current.title}</h1>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[current.status]}`}>
              {STATUS_LABELS[current.status]}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {current.spec.major} · {current.spec.course} · 满分 {current.spec.totalScore} 分 ·{' '}
            {current.spec.durationMinutes} 分钟 · 共 {current.questions.length} 题
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button className={secondaryButton} onClick={() => setShowAnswers(!showAnswers)}>
            {showAnswers ? '隐藏答案' : '显示答案'}
          </button>
          <button
            className={secondaryButton}
            disabled={starting || current.status === 'generating'}
            onClick={() => void handleRegenerate()}
          >
            重新生成
          </button>
        </div>
      </div>

      {current.status === 'generating' && (
        <div className="mt-5 rounded-xl border border-indigo-200 bg-indigo-50 p-5">
          <div className="flex items-center justify-between text-sm text-indigo-900">
            <span>{current.progressStep || '正在准备…'}</span>
            <span>
              {current.progressDone} / {current.progressTotal}
            </span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-indigo-100">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="mt-3 text-xs text-indigo-700">
            生成过程包含命题、格式校验、查重和审校四个阶段，请稍候。
          </p>
        </div>
      )}

      {current.status === 'failed' && (
        <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
          <div className="font-medium">生成失败</div>
          <div className="mt-1 break-all">{current.error ?? '未知错误'}</div>
        </div>
      )}

      {current.status === 'draft' && (
        <div className="mt-5 rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
          蓝图已保存，尚未生成题目。点击右上角「重新生成」开始出题。
        </div>
      )}

      {current.sources.length > 0 && (
        <details className="mt-5 rounded-xl border border-slate-200 bg-white p-5">
          <summary className="cursor-pointer text-base font-medium">
            联网参考资料
            <span className="ml-2 text-sm font-normal text-slate-500">共 {current.sources.length} 条</span>
          </summary>
          <ul className="mt-3 space-y-2 text-sm">
            {current.sources.map((source) => (
              <li key={source.url}>
                <a
                  className="font-medium text-indigo-600 underline"
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {source.title}
                </a>
                <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{source.snippet}</p>
              </li>
            ))}
          </ul>
        </details>
      )}

      {groups.length > 0 && (
        <div className="mt-6 space-y-6">
          {groups.map((group) => (
            <section key={group.type}>
              <h2 className="mb-3 text-base font-medium">
                {QUESTION_TYPE_LABELS[group.type]}
                <span className="ml-2 text-sm font-normal text-slate-500">共 {group.items.length} 题</span>
              </h2>
              <ul className="space-y-3">
                {group.items.map((question) => (
                  <QuestionCard key={question.id} question={question} showAnswers={showAnswers} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
