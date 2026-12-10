import { useEffect, useMemo, useRef, useState } from 'react'
import {
  isChoiceType,
  questionTypeLabel,
  type Attempt,
  type AttemptAnswer,
  type Question
} from '@shared/exam'
import { Figure, RichText } from '../components/RichText'
import { Loader } from '../components/Loader'
import { useAppStore } from '../store'

type ExamTakeProps = {
  attemptId: string
  onSubmitted: (attemptId: string) => void
  onQuit: () => void
}

const SAVE_DELAY = 600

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
  if (isChoiceType(question.type)) {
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
      <ul className="mt-4 space-y-2.5">
        {(question.options ?? []).map((option) => (
          <li key={option.label}>
            <button
              type="button"
              onClick={() => toggle(option.label)}
              className={`option-button ${picked.includes(option.label) ? 'option-button-picked' : ''}`}
            >
              <span className="font-medium text-slate-500">{option.label}.</span>
              <RichText text={option.text} inline />
            </button>
          </li>
        ))}
      </ul>
    )
  }

  if (question.type === 'true_false') {
    return (
      <div className="mt-4 flex gap-3">
        {['正确', '错误'].map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            className={`btn px-6 ${
              value === option ? 'btn-primary' : 'btn-soft'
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
      className="field mt-4"
      rows={question.type === 'fill_blank' ? 2 : 5}
      placeholder="在此作答"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

export function ExamTake({ attemptId, onSubmitted, onQuit }: ExamTakeProps) {
  const customTypes = useAppStore((state) => state.customTypes)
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
    return <Loader label="正在加载试卷…" />
  }

  const answeredCount = attempt.answers.filter(
    (item) => (answers[item.question.id] ?? '').trim() !== ''
  ).length
  const active = attempt.answers[current]
  const urgent = remaining !== null && remaining <= 300
  const progress = attempt.answers.length > 0 ? (answeredCount / attempt.answers.length) * 100 : 0

  return (
    <div className="flex max-w-5xl gap-6">
      <div className="min-w-0 flex-1 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="ms-page-title">{attempt.examTitle}</h1>
            <p className="mt-1 text-sm text-slate-600">
              已答 {answeredCount} / {attempt.answers.length} 题
            </p>
          </div>
          <div
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium tabular-nums ${
              urgent ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-700'
            }`}
          >
            剩余 {remaining === null ? '--:--' : formatClock(remaining)}
          </div>
        </div>

        {error && (
          <div className="paper border-rose-200 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {active && (
          <div className="paper-lift p-6">
            <div className="flex items-center justify-between gap-4">
              <span className="chip bg-indigo-100/80 text-indigo-700">
                第 {current + 1} / {attempt.answers.length} 题 · {questionTypeLabel(active.question.type, customTypes)}
              </span>
              <span className="chip bg-slate-100 text-slate-600">{active.question.score} 分</span>
            </div>
            <div className="mt-4 text-base leading-relaxed text-slate-800">
              <RichText text={active.question.stem} />
            </div>
            <Figure svg={active.question.figure} className="rich-figure" />
            <AnswerInput
              question={active.question}
              value={answers[active.question.id] ?? ''}
              onChange={(next) => updateAnswer(active, next)}
            />
          </div>
        )}

        <div className="flex items-center justify-between">
          <button
            className="btn btn-soft"
            disabled={current === 0}
            onClick={() => setCurrent((index) => Math.max(0, index - 1))}
          >
            上一题
          </button>
          <button className="btn btn-soft" onClick={onQuit}>
            稍后再答
          </button>
          {current < attempt.answers.length - 1 ? (
            <button
              className="btn btn-primary"
              onClick={() => setCurrent((index) => Math.min(attempt.answers.length - 1, index + 1))}
            >
              下一题
            </button>
          ) : (
            <button className="btn btn-primary" disabled={submitting} onClick={() => void handleSubmit()}>
              {submitting ? '正在判分…' : '交卷'}
            </button>
          )}
        </div>
      </div>

      <aside className="w-56 shrink-0">
        <div className="paper sticky top-24 p-5">
          <div className="flex items-center justify-between">
            <div className="text-sm font-medium text-slate-700">题卡</div>
            <span className="text-xs text-slate-500">
              {answeredCount} / {attempt.answers.length}
            </span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-300 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-4 grid grid-cols-5 gap-2">
            {attempt.answers.map((item, index) => {
              const done = (answers[item.question.id] ?? '').trim() !== ''
              return (
                <button
                  key={item.question.id}
                  onClick={() => setCurrent(index)}
                  className={`h-8 rounded-xl text-xs font-medium transition ${
                    index === current
                      ? 'btn-primary shadow-sm'
                      : done
                        ? 'bg-indigo-100/90 text-indigo-700 hover:bg-indigo-100'
                        : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                  }`}
                >
                  {item.question.seq}
                </button>
              )
            })}
          </div>
          <button
            className="btn btn-primary mt-5 w-full"
            disabled={submitting}
            onClick={() => void handleSubmit()}
          >
            {submitting ? '正在判分…' : '交卷'}
          </button>
          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            客观题自动判分，主观题由模型按参考答案评分。
          </p>
        </div>
      </aside>
    </div>
  )
}
