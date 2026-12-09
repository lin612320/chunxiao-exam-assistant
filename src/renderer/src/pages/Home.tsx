import { useEffect, useState } from 'react'
import type { ExamStatus } from '@shared/exam'
import { useAppStore } from '../store'

type HomeProps = {
  onCreate: () => void
  onOpenExam: (id: string) => void
}

const STATUS_LABELS: Record<ExamStatus, string> = {
  draft: '待确认蓝图',
  generating: '生成中',
  ready: '已生成',
  failed: '生成失败'
}

const STATUS_STYLES: Record<ExamStatus, string> = {
  draft: 'bg-amber-100 text-amber-700',
  generating: 'bg-sky-100 text-sky-700',
  ready: 'bg-emerald-100 text-emerald-700',
  failed: 'bg-rose-100 text-rose-700'
}

function formatTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false })
}

export function Home({ onCreate, onOpenExam }: HomeProps) {
  const exams = useAppStore((state) => state.exams)
  const loadExams = useAppStore((state) => state.loadExams)
  const removeExam = useAppStore((state) => state.removeExam)
  const hasApiKey = useAppStore((state) => state.settings?.hasApiKey === true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void loadExams()
  }, [loadExams])

  async function handleDelete(id: string, title: string) {
    if (!window.confirm(`确定删除「${title}」吗？`)) return
    setError(null)
    try {
      await removeExam(id)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
  }

  return (
    <div className="max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">我的试卷</h1>
          <p className="mt-1 text-sm text-slate-600">生成的试卷会保存在本机，可随时查看与重新生成。</p>
        </div>
        <button
          onClick={onCreate}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
        >
          新建试卷
        </button>
      </div>

      {!hasApiKey && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          尚未配置模型 API Key，请先到「设置」页面完成配置。
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm break-all text-rose-800">
          {error}
        </div>
      )}

      {exams.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
          还没有试卷，点击右上角「新建试卷」开始。
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {exams.map((exam) => (
            <li
              key={exam.id}
              className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4"
            >
              <button onClick={() => onOpenExam(exam.id)} className="min-w-0 flex-1 text-left">
                <div className="truncate text-base font-medium text-slate-900">{exam.title}</div>
                <div className="mt-1 text-sm text-slate-600">
                  {exam.major} · {exam.totalScore} 分 · {exam.questionCount} 题 · {formatTime(exam.createdAt)}
                </div>
              </button>
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${STATUS_STYLES[exam.status]}`}>
                {STATUS_LABELS[exam.status]}
              </span>
              <button
                onClick={() => void handleDelete(exam.id, exam.title)}
                className="shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
              >
                删除
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
