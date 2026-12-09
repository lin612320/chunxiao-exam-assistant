import { useEffect, useMemo, useRef, useState } from 'react'
import {
  QUESTION_TYPE_LABELS,
  type Attempt,
  type AttemptAnswer,
  type Question
} from '@shared/exam'

type ExamTakeProps = {
  attemptId: string
  onSubmitted: (attemptId: string) => void
  onQuit: () => void
}

const SAVE_DELAY = 600

const primaryButton =
  'rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50'
const secondaryButton =
  'rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50'

function formatClock(seconds: number): string {
  const safe = Math.max(0, seconds)
  const minutes = Math.floor(safe / 60)
  const rest = safe % 60
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
}

function errorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error)
  return raw.replace(/^Error invoking remote method '[^']*':\s*/, '').replace(/^Error:\s*/, '')
}

function AnswerInput({
  question,
  value,
  onChange
}: {
  question: Question
  value: string
  onChange: (next: string) => void
}) {
  if (question.type === 'single_choice' || question.type === 'multiple_choice') {
    const picked = [...value.toUpperCase()]
    const multiple = question.type === 'multiple_choice'

    function toggle(label: string) {
      if (!multiple) {
        onChange(label)
        return
      }
      const next = new Set(picked)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      onChange([...next].sort().join(''))
    }

    return (
      <ul className="mt-3 space-y-2">
        {(question.options ?? []).map((option) => (
          <li key={option.label}>
            <button
              type="button"
              onClick={() => toggle(option.label)}
              className={`flex w-full items-start gap-3 rounded-lg border px-3 py-2 text-left text-sm transition ${
                picked.includes(option.label)
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-900'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="font-medium text-slate-500">{option.label}.</span>
              <span>{option.text}</span>
            </button>
          </li>
        ))}
      </ul>
    )
  }

  if (question.type === 'true_false') {
    return (
      <div className="mt-3 flex gap-2">
        {['正确', '错误'].map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            className={`rounded-lg border px-5 py-2 text-sm font-medium transition ${
              value === option
                ? 'border-indigo-500 bg-indigo-50 text-indigo-900'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {option}
          </button>
        ))}
      </div>
    )
  }

  return (
    <textarea
      className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
      rows={question.type === 'fill_blank' ? 2 : 5}
      placeholder="在此作答"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

export function ExamTake({ attemptId, onSubmitted, onQuit }: ExamTakeProps) {
  const [attempt, setAttempt] = useState<Attempt | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [current, setCurrent] = useState(0)
  const [remaining, setRemaining] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const loaded = await window.api.getAttempt(attemptId)
      if (cancelled || !loaded) return
      setAttempt(loaded)
      const initial: Record<string, string> = {}
      for (const item of loaded.answers) initial[item.question.id] = item.answer
      setAnswers(initial)
    })()
    return () => {
      cancelled = true
    }
  }, [attemptId])

  useEffect(() => {
    return () => {
      for (const timer of Object.values(timers.current)) clearTimeout(timer)
    }
  }, [])

  const durationSeconds = useMemo(() => {
    if (!attempt) return null
    return attempt.durationMinutes * 60
  }, [attempt])

  useEffect(() => {
    if (!attempt || durationSeconds === null) return
    const deadline = new Date(attempt.startedAt).getTime() + durationSeconds * 1000
    const tick = () => setRemaining(Math.round((deadline - Date.now()) / 1000))
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [attempt, durationSeconds])

  function updateAnswer(item: AttemptAnswer, next: string) {
    setAnswers((prev) => ({ ...prev, [item.question.id]: next }))
    clearTimeout(timers.current[item.question.id])
    timers.current[item.question.id] = setTimeout(() => {
      void window.api
        .answerQuestion(attemptId, item.question.id, next)
        .catch((cause: unknown) => setError(errorMessage(cause)))
    }, SAVE_DELAY)
  }

  async function handleSubmit() {
    if (!attempt) return
    setSubmitting(true)
    setError(null)
    try {
      for (const timer of Object.values(timers.current)) clearTimeout(timer)
      for (const item of attempt.answers) {
        await window.api.answerQuestion(attemptId, item.question.id, answers[item.question.id] ?? '')
      }
      await window.api.submitAttempt(attemptId)
      onSubmitted(attemptId)
    } catch (cause) {
      setError(errorMessage(cause))
      setSubmitting(false)
    }
  }

  if (!attempt) {
    return <div className="text-sm text-slate-500">正在加载试卷…</div>
  }

  const answeredCount = attempt.answers.filter(
    (item) => (answers[item.question.id] ?? '').trim() !== ''
  ).length
  const active = attempt.answers[current]
  const urgent = remaining !== null && remaining <= 300

  return (
    <div className="flex max-w-5xl gap-6">
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">{attempt.examTitle}</h1>
            <p className="mt-1 text-sm text-slate-600">
              已答 {answeredCount} / {attempt.answers.length} 题
            </p>
          </div>
          <div
            className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium tabular-nums ${
              urgent ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-700'
            }`}
          >
            剩余 {remaining === null ? '--:--' : formatClock(remaining)}
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}

        {active && (
          <div className="mt-5 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-4 text-sm text-slate-500">
              <span>
                第 {current + 1} / {attempt.answers.length} 题 · {QUESTION_TYPE_LABELS[active.question.type]}
              </span>
              <span>{active.question.score} 分</span>
            </div>
            <div className="mt-3 text-sm leading-relaxed text-slate-800">{active.question.stem}</div>
            <AnswerInput
              question={active.question}
              value={answers[active.question.id] ?? ''}
              onChange={(next) => updateAnswer(active, next)}
            />
          </div>
        )}

        <div className="mt-4 flex items-center justify-between">
          <button
            className={secondaryButton}
            disabled={current === 0}
            onClick={() => setCurrent((index) => Math.max(0, index - 1))}
          >
            上一题
          </button>
          <button className={secondaryButton} onClick={onQuit}>
            稍后再答
          </button>
          {current < attempt.answers.length - 1 ? (
            <button
              className={primaryButton}
              onClick={() => setCurrent((index) => Math.min(attempt.answers.length - 1, index + 1))}
            >
              下一题
            </button>
          ) : (
            <button
              className={primaryButton}
              disabled={submitting}
              onClick={() => void handleSubmit()}
            >
              {submitting ? '正在判分…' : '交卷'}
            </button>
          )}
        </div>
      </div>

      <aside className="w-52 shrink-0">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-sm font-medium text-slate-700">题卡</div>
          <div className="mt-3 grid grid-cols-5 gap-2">
            {attempt.answers.map((item, index) => {
              const done = (answers[item.question.id] ?? '').trim() !== ''
              return (
                <button
                  key={item.question.id}
                  onClick={() => setCurrent(index)}
                  className={`h-8 rounded-lg border text-xs font-medium transition ${
                    index === current
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : done
                        ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  {item.question.seq}
                </button>
              )
            })}
          </div>
          <button
            className={`${primaryButton} mt-4 w-full`}
            disabled={submitting}
            onClick={() => void handleSubmit()}
          >
            {submitting ? '正在判分…' : '交卷'}
          </button>
          <p className="mt-2 text-xs text-slate-500">
            客观题自动判分，主观题由模型按参考答案评分。
          </p>
        </div>
      </aside>
    </div>
  )
}
