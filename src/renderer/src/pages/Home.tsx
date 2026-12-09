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
  draft: 'bg-amber-100/80 text-amber-700',
  generating: 'bg-sky-100/90 text-sky-700',
  ready: 'bg-emerald-100/80 text-emerald-700',
  failed: 'bg-rose-100/80 text-rose-700'
}

function formatTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false })
}

function greeting(): string {
  const hour = new Date().getHours()
  if (hour < 6) return '夜深了，注意休息'
  if (hour < 11) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

export function Home({ onCreate, onOpenExam }: HomeProps) {
  const exams = useAppStore((state) => state.exams)
  const materials = useAppStore((state) => state.materials)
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

  const questionCount = exams.reduce((sum, exam) => sum + exam.questionCount, 0)

  return (
    <div className="space-y-7">
      <section className="hero-card rounded-[2rem] px-8 py-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-sm text-white/80">{greeting()}</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">今天想复习哪一门？</h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/85">
              填好课程与考试范围，先联网找资料，再按知识点出题。生成后可以直接在线作答，或者导出成
              PDF、Word、Markdown。
            </p>
          </div>
          <button
            onClick={onCreate}
            className="btn bg-white/95 px-6 py-3 text-indigo-700 shadow-lg hover:bg-white"
          >
            生成新试卷
          </button>
        </div>

        <div className="mt-7 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-white/18 px-4 py-3.5 backdrop-blur-sm">
            <div className="text-xs text-white/75">试卷</div>
            <div className="mt-1 text-2xl font-semibold">{exams.length}</div>
          </div>
          <div className="rounded-2xl bg-white/18 px-4 py-3.5 backdrop-blur-sm">
            <div className="text-xs text-white/75">题目</div>
            <div className="mt-1 text-2xl font-semibold">{questionCount}</div>
          </div>
          <div className="rounded-2xl bg-white/18 px-4 py-3.5 backdrop-blur-sm">
            <div className="text-xs text-white/75">资料</div>
            <div className="mt-1 text-2xl font-semibold">{materials.length}</div>
          </div>
        </div>
      </section>

      {!hasApiKey && (
        <div className="glass rounded-2xl border-amber-200/80 px-5 py-3.5 text-sm text-amber-700">
          尚未配置模型 API Key，请先到「设置」页面完成配置。
        </div>
      )}

      {error && (
        <div className="glass rounded-2xl border-rose-200 px-5 py-3.5 text-sm break-all text-rose-700">
          {error}
        </div>
      )}

      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold text-slate-900">我的试卷</h2>
          <span className="text-sm text-slate-500">共 {exams.length} 份</span>
        </div>

        {exams.length === 0 ? (
          <div className="glass mt-4 rounded-3xl px-6 py-14 text-center text-sm text-slate-500">
            还没有试卷，点击上方「生成新试卷」开始。
          </div>
        ) : (
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {exams.map((exam) => (
              <li
                key={exam.id}
                className="glass rounded-3xl p-5 transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div className="flex items-start justify-between gap-3">
                  <button onClick={() => onOpenExam(exam.id)} className="min-w-0 flex-1 text-left">
                    <div className="truncate text-base font-medium text-slate-900">{exam.title}</div>
                    <div className="mt-1 text-xs text-slate-500">
                      {exam.major} · {formatTime(exam.createdAt)}
                    </div>
                  </button>
                  <span className={`chip shrink-0 ${STATUS_STYLES[exam.status]}`}>
                    {STATUS_LABELS[exam.status]}
                  </span>
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <div className="flex gap-2 text-xs text-slate-600">
                    <span className="rounded-full bg-white/70 px-2.5 py-1">{exam.totalScore} 分</span>
                    <span className="rounded-full bg-white/70 px-2.5 py-1">{exam.questionCount} 题</span>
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
      </section>
    </div>
  )
}
