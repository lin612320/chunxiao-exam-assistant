import { useEffect, useState } from 'react'
import {
  DIFFICULTY_LABELS,
  questionTypeLabel,
  type Attempt,
  type AttemptAnswer
} from '@shared/exam'
import { Figure, RichText } from '../components/RichText'
import { Loader } from '../components/Loader'
import { useAppStore } from '../store'

type AttemptResultProps = {
  attemptId: string
  onBack: () => void
  onRetake: () => void
}

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return `${minutes} 分 ${rest} 秒`
}

function AnswerBlock({ item }: { item: AttemptAnswer }) {
  const customTypes = useAppStore((state) => state.customTypes)
  const full = item.graded && item.score >= item.question.score
  const zero = item.graded && item.score <= 0
  const badge = !item.graded
    ? { text: '待人工核对', className: 'bg-slate-100 text-slate-600' }
    : full
      ? { text: '正确', className: 'bg-emerald-100/90 text-emerald-700' }
      : zero
        ? { text: '错误', className: 'bg-rose-100/90 text-rose-700' }
        : { text: '部分正确', className: 'bg-amber-100/90 text-amber-700' }

  return (
    <li className="paper p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-2 text-sm leading-relaxed text-slate-800">
          <span className="shrink-0 font-medium text-slate-500">{item.question.seq}.</span>
          <RichText text={item.question.stem} className="min-w-0 flex-1" />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className={`chip ${badge.className}`}>{badge.text}</span>
          <span className="text-sm text-slate-600">
            {item.score} / {item.question.score}
          </span>
        </div>
      </div>

      <Figure svg={item.question.figure} className="rich-figure" />

      {item.question.options && (
        <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
          {item.question.options.map((option) => (
            <li key={option.label}>
              <span className="mr-2 font-medium text-slate-500">{option.label}.</span>
              <RichText text={option.text} inline />
            </li>
          ))}
        </ul>
      )}

      <div className="answer-box mt-4 space-y-1.5 p-4 text-sm">
        <div className="text-slate-700">
          <span className="font-medium text-slate-800">你的作答：</span>
          {item.answer.trim() === '' ? '（未作答）' : item.answer}
        </div>
        <div className="text-slate-700">
          <span className="font-medium text-slate-800">参考答案：</span>
          <RichText text={item.question.answer} inline />
        </div>
        <div className="leading-relaxed text-slate-600">
          <span className="font-medium text-slate-800">解析：</span>
          <RichText text={item.question.explanation} />
        </div>
        {item.feedback && <div className="text-slate-600">评语：{item.feedback}</div>}
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        <span>{questionTypeLabel(item.question.type, customTypes)}</span>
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
    return <Loader label="正在加载成绩…" />
  }

  const pendingCount = attempt.answers.filter((item) => !item.graded).length
  const fullCount = attempt.answers.filter(
    (item) => item.graded && item.score >= item.question.score
  ).length
  const zeroCount = attempt.answers.filter((item) => item.graded && item.score <= 0).length
  const partialCount = attempt.answers.length - pendingCount - fullCount - zeroCount
  const percent = attempt.maxScore > 0 ? Math.round((attempt.totalScore / attempt.maxScore) * 100) : 0

  return (
    <div className="max-w-4xl space-y-6">
      <button className="btn btn-soft" onClick={onBack}>
        ← 返回试卷
      </button>

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="ms-page-title">{attempt.examTitle} · 成绩</h1>
          <p className="mt-1 text-sm text-slate-600">
            用时 {formatDuration(attempt.durationSeconds)} · 共 {attempt.answers.length} 题
            {pendingCount > 0 ? ` · ${pendingCount} 题待人工核对` : ''}
          </p>
        </div>
        <button className="btn btn-soft shrink-0" onClick={onRetake}>
          再做一遍
        </button>
      </div>

      <section className="hero-card px-8 py-7">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="text-sm text-white/80">总分</div>
            <div className="mt-1 text-3xl font-semibold">
              {attempt.totalScore}
              <span className="ml-1 text-base font-normal text-white/75">/ {attempt.maxScore}</span>
            </div>
            <div className="mt-3 text-xs text-white/75">得分率 {percent}%</div>
          </div>
          <div className="flex gap-3">
            <div className="rounded-lg bg-white/12 px-4 py-3">
              <div className="text-xs text-white/75">正确</div>
              <div className="mt-1 text-xl font-semibold">{fullCount}</div>
            </div>
            <div className="rounded-lg bg-white/12 px-4 py-3">
              <div className="text-xs text-white/75">部分正确</div>
              <div className="mt-1 text-xl font-semibold">{partialCount}</div>
            </div>
            <div className="rounded-lg bg-white/12 px-4 py-3">
              <div className="text-xs text-white/75">错误</div>
              <div className="mt-1 text-xl font-semibold">{zeroCount}</div>
            </div>
          </div>
        </div>
        <div className="mt-6 h-2 overflow-hidden rounded-full bg-white/25">
          <div
            className="h-full rounded-full bg-indigo-300 transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
      </section>

      <ul className="space-y-4">
        {attempt.answers.map((item) => (
          <AnswerBlock key={item.question.id} item={item} />
        ))}
      </ul>
    </div>
  )
}
