import { useEffect, useState } from 'react'
import {
  DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
  type Attempt,
  type AttemptAnswer
} from '@shared/exam'

type AttemptResultProps = {
  attemptId: string
  onBack: () => void
  onRetake: () => void
}

const secondaryButton =
  'rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50'

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return `${minutes} 分 ${rest} 秒`
}

function AnswerBlock({ item }: { item: AttemptAnswer }) {
  const full = item.graded && item.score >= item.question.score
  const zero = item.graded && item.score <= 0
  const badge = !item.graded
    ? { text: '待人工核对', className: 'bg-slate-100 text-slate-600' }
    : full
      ? { text: '正确', className: 'bg-emerald-100 text-emerald-700' }
      : zero
        ? { text: '错误', className: 'bg-rose-100 text-rose-700' }
        : { text: '部分正确', className: 'bg-amber-100 text-amber-700' }

  return (
    <li className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="text-sm leading-relaxed text-slate-800">
          <span className="mr-2 font-medium text-slate-500">{item.question.seq}.</span>
          {item.question.stem}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>
            {badge.text}
          </span>
          <span className="text-sm text-slate-600">
            {item.score} / {item.question.score}
          </span>
        </div>
      </div>

      {item.question.options && (
        <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
          {item.question.options.map((option) => (
            <li key={option.label}>
              <span className="mr-2 font-medium text-slate-500">{option.label}.</span>
              {option.text}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 space-y-1.5 rounded-lg bg-slate-50 p-3 text-sm">
        <div className="text-slate-700">
          <span className="font-medium text-slate-800">你的作答：</span>
          {item.answer.trim() === '' ? '（未作答）' : item.answer}
        </div>
        <div className="text-slate-700">
          <span className="font-medium text-slate-800">参考答案：</span>
          {item.question.answer}
        </div>
        <div className="leading-relaxed text-slate-600">
          <span className="font-medium text-slate-800">解析：</span>
          {item.question.explanation}
        </div>
        {item.feedback && <div className="text-slate-600">评语：{item.feedback}</div>}
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        <span>{QUESTION_TYPE_LABELS[item.question.type]}</span>
        <span>知识点：{item.question.knowledgePoints.join('、')}</span>
        <span>难度：{DIFFICULTY_LABELS[item.question.difficulty]}</span>
      </div>
    </li>
  )
}

export function AttemptResult({ attemptId, onBack, onRetake }: AttemptResultProps) {
  const [attempt, setAttempt] = useState<Attempt | null>(null)

  useEffect(() => {
    let cancelled = false
    void window.api.getAttempt(attemptId).then((loaded) => {
      if (!cancelled) setAttempt(loaded)
    })
    return () => {
      cancelled = true
    }
  }, [attemptId])

  if (!attempt) {
    return <div className="text-sm text-slate-500">正在加载成绩…</div>
  }

  const pendingCount = attempt.answers.filter((item) => !item.graded).length

  return (
    <div className="max-w-4xl">
      <button className="text-sm text-slate-600 transition hover:text-slate-900" onClick={onBack}>
        ← 返回试卷
      </button>

      <div className="mt-3 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{attempt.examTitle} · 成绩</h1>
          <p className="mt-1 text-sm text-slate-600">
            用时 {formatDuration(attempt.durationSeconds)} · 共 {attempt.answers.length} 题
            {pendingCount > 0 ? ` · ${pendingCount} 题待人工核对` : ''}
          </p>
        </div>
        <button className={secondaryButton} onClick={onRetake}>
          再做一遍
        </button>
      </div>

      <div className="mt-5 rounded-xl border border-indigo-200 bg-indigo-50 p-5">
        <div className="text-sm text-indigo-900">总分</div>
        <div className="mt-1 text-3xl font-semibold text-indigo-900">
          {attempt.totalScore}
          <span className="ml-1 text-base font-normal text-indigo-700">/ {attempt.maxScore}</span>
        </div>
      </div>

      <ul className="mt-6 space-y-3">
        {attempt.answers.map((item) => (
          <AnswerBlock key={item.question.id} item={item} />
        ))}
      </ul>
    </div>
  )
}
