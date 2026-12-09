import { useCallback, useEffect, useState } from 'react'
import { DIFFICULTY_LABELS, QUESTION_TYPE_LABELS, type WrongBookEntry } from '@shared/exam'

function formatTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false })
}

export function WrongBook() {
  const [entries, setEntries] = useState<WrongBookEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setEntries(await window.api.listWrongBook())
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function handleDismiss(questionId: string) {
    if (!window.confirm('确定把这道题从错题本移除吗？')) return
    try {
      await window.api.dismissWrongBookEntry(questionId)
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
  }

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-semibold">错题本</h1>
      <p className="mt-1 text-sm text-slate-600">
        交卷后答错或未拿满分的题目会自动收进这里，方便反复复习。
      </p>

      {error && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-6 text-sm text-slate-500">正在加载…</div>
      ) : entries.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
          还没有错题。在试卷详情页点击「开始答题」并交卷后，答错的题目会出现在这里。
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {entries.map((entry) => (
            <li key={entry.question.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="text-sm leading-relaxed text-slate-800">{entry.question.stem}</div>
                <span className="shrink-0 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                  错 {entry.wrongCount} 次
                </span>
              </div>

              {entry.question.options && (
                <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
                  {entry.question.options.map((option) => (
                    <li key={option.label}>
                      <span className="mr-2 font-medium text-slate-500">{option.label}.</span>
                      {option.text}
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-4 space-y-1.5 rounded-lg bg-slate-50 p-3 text-sm">
                <div className="text-slate-700">
                  <span className="font-medium text-slate-800">上次作答：</span>
                  {entry.lastAnswer.trim() === '' ? '（未作答）' : entry.lastAnswer}
                </div>
                <div className="text-slate-700">
                  <span className="font-medium text-slate-800">参考答案：</span>
                  {entry.question.answer}
                </div>
                <div className="leading-relaxed text-slate-600">
                  <span className="font-medium text-slate-800">解析：</span>
                  {entry.question.explanation}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>{entry.examTitle}</span>
                <span>{QUESTION_TYPE_LABELS[entry.question.type]}</span>
                <span>知识点：{entry.question.knowledgePoints.join('、')}</span>
                <span>难度：{DIFFICULTY_LABELS[entry.question.difficulty]}</span>
                <span>最近答错：{formatTime(entry.lastWrongAt)}</span>
                <button
                  className="ml-auto text-rose-600 transition hover:text-rose-500"
                  onClick={() => void handleDismiss(entry.question.id)}
                >
                  移除
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
