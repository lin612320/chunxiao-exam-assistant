import { useEffect, useState } from 'react'
import type { ExamStatus } from '@shared/exam'
import { useAppStore } from '../store'

type ExamListProps = {
  onBack: () => void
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
  draft: 'bg-amber-100/80 text-amber-700',
  generating: 'bg-sky-100/90 text-sky-700',
  ready: 'bg-emerald-100/80 text-emerald-700',
  failed: 'bg-rose-100/80 text-rose-700'
}

function formatTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false })
}

export function ExamList({ onBack, onCreate, onOpenExam }: ExamListProps) {
  const exams = useAppStore((state) => state.exams)
  const loadExams = useAppStore((state) => state.loadExams)
  const removeExam = useAppStore((state) => state.removeExam)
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

  const questionCount = exams.reduce((sum, exam) => sum + exam.questionCount, 0)

  return (
    <div className="max-w-4xl space-y-6">
      <button className="btn btn-soft" onClick={onBack}>
        ← 返回卷轴
      </button>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="ms-page-title">试卷</h1>
          <p className="text-sm text-slate-600">
            共 {exams.length} 份 · {questionCount} 道题。点开试卷可以作答、编辑或导出。
          </p>
        </div>
        <button className="btn btn-primary shrink-0" onClick={onCreate}>
          命题新卷
        </button>
      </div>

      {error && (
        <div className="paper border-rose-200 px-5 py-3.5 text-sm break-all text-rose-700">{error}</div>
      )}

      {exams.length === 0 ? (
        <div className="paper px-6 py-14 text-center text-sm text-slate-500">
          还没有试卷，先去「命题」一卷生成一份。
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {exams.map((exam) => (
            <li key={exam.id} className="paper p-5">
              <div className="flex items-start justify-between gap-3">
                <button onClick={() => onOpenExam(exam.id)} className="min-w-0 flex-1 text-left">
                  <div className="truncate text-base font-semibold text-slate-900">{exam.title}</div>
                  <div className="ms-meta mt-1">
                    {exam.major} · {formatTime(exam.createdAt)}
                  </div>
                </button>
                <span className={`chip shrink-0 ${STATUS_STYLES[exam.status]}`}>
                  {STATUS_LABELS[exam.status]}
                </span>
              </div>

              <div className="mt-4 flex items-center justify-between">
                <div className="flex gap-2 text-xs text-slate-600">
                  <span className="rounded-md bg-slate-100 px-2 py-1">{exam.totalScore} 分</span>
                  <span className="rounded-md bg-slate-100 px-2 py-1">{exam.questionCount} 题</span>
                </div>
                <button
                  onClick={() => void handleDelete(exam.id, exam.title)}
                  className="text-xs text-slate-400 transition hover:text-rose-600"
                >
                  删除
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
