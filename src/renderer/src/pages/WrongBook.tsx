import { useCallback, useEffect, useState } from 'react'
import { DIFFICULTY_LABELS, QUESTION_TYPE_LABELS, type WrongBookEntry } from '@shared/exam'
import { Figure, RichText } from '../components/RichText'
import { Loader } from '../components/Loader'

function formatTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false })
}

export function WrongBook({ onBack }: { onBack: () => void }) {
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
    <div className="max-w-4xl space-y-6">
      <button className="btn btn-soft" onClick={onBack}>
        ← 返回卷轴
      </button>

      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <h1 className="ms-page-title">错题本</h1>
          <span className="chip bg-slate-100 text-slate-500">共 {entries.length} 题</span>
        </div>
        <p className="text-sm text-slate-600">
          交卷后答错或未拿满分的题目会自动收进这里，方便反复复习。
        </p>
      </div>

      {error && (
        <div className="paper border-rose-200 px-5 py-3.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <Loader label="正在加载错题…" />
      ) : entries.length === 0 ? (
        <div className="paper px-6 py-14 text-center text-sm text-slate-500">
          还没有错题。在试卷详情页点击「开始答题」并交卷后，答错的题目会出现在这里。
        </div>
      ) : (
        <ul className="space-y-4">
          {entries.map((entry) => (
            <li key={entry.question.id} className="paper p-6">
              <div className="flex items-start justify-between gap-4">
                <RichText
                  text={entry.question.stem}
                  className="min-w-0 flex-1 text-sm leading-relaxed text-slate-800"
                />
                <span className="chip shrink-0 bg-rose-100/80 text-rose-700">错 {entry.wrongCount} 次</span>
              </div>

              <Figure svg={entry.question.figure} className="rich-figure" />

              {entry.question.options && (
                <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
                  {entry.question.options.map((option) => (
                    <li key={option.label}>
                      <span className="mr-2 font-medium text-slate-500">{option.label}.</span>
                      <RichText text={option.text} inline />
                    </li>
                  ))}
                </ul>
              )}

              <div className="answer-box mt-4 space-y-1.5 p-4 text-sm">
                <div className="text-slate-700">
                  <span className="font-medium text-slate-800">上次作答：</span>
                  {entry.lastAnswer.trim() === '' ? '（未作答）' : entry.lastAnswer}
                </div>
                <div className="text-slate-700">
                  <span className="font-medium text-slate-800">参考答案：</span>
                  <RichText text={entry.question.answer} inline />
                </div>
                <div className="leading-relaxed text-slate-600">
                  <span className="font-medium text-slate-800">解析：</span>
                  <RichText text={entry.question.explanation} />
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
