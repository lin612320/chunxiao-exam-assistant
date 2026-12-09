import { useEffect, useState } from 'react'
import { AttemptResult } from './pages/AttemptResult'
import { ExamDetail } from './pages/ExamDetail'
import { ExamTake } from './pages/ExamTake'
import { Home } from './pages/Home'
import { Materials } from './pages/Materials'
import { NewExam } from './pages/NewExam'
import { Settings } from './pages/Settings'
import { WrongBook } from './pages/WrongBook'
import { useAppStore } from './store'
import type { UpdateState } from '@shared/types'

type NavPage = 'home' | 'new' | 'materials' | 'wrongbook' | 'settings'
type View =
  | { page: NavPage }
  | { page: 'exam'; id: string }
  | { page: 'take'; attemptId: string; examId: string }
  | { page: 'result'; attemptId: string; examId: string }

const NAV: Array<{ page: NavPage; label: string }> = [
  { page: 'home', label: '首页' },
  { page: 'new', label: '新建试卷' },
  { page: 'materials', label: '资料库' },
  { page: 'wrongbook', label: '错题本' },
  { page: 'settings', label: '设置' }
]

export default function App() {
  const [view, setView] = useState<View>({ page: 'home' })
  const [update, setUpdate] = useState<UpdateState | null>(null)
  const loadSettings = useAppStore((state) => state.loadSettings)
  const loadSearchSettings = useAppStore((state) => state.loadSearchSettings)
  const loadMaterials = useAppStore((state) => state.loadMaterials)
  const hasApiKey = useAppStore((state) => state.settings?.hasApiKey === true)

  useEffect(() => {
    void loadSettings()
    void loadSearchSettings()
    void loadMaterials()
  }, [loadSettings, loadSearchSettings, loadMaterials])

  useEffect(() => window.api.onUpdateState(setUpdate), [])

  const activePage = view.page === 'exam' || view.page === 'take' || view.page === 'result' ? 'home' : view.page

  return (
    <div className="min-h-screen">
      <div className="backdrop">
        <span className="orb orb-a" />
        <span className="orb orb-b" />
        <span className="orb orb-c" />
      </div>

      <header className="sticky top-0 z-20 px-4 pt-4">
        <div className="glass mx-auto flex max-w-6xl items-center gap-4 rounded-full px-4 py-2.5">
          <button
            onClick={() => setView({ page: 'home' })}
            className="flex items-center gap-2.5 rounded-full pr-2 text-left"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-sky-400 text-white shadow-sm">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span>
              <span className="block text-sm font-semibold text-slate-900">春晓考试助手</span>
              <span className="block text-[11px] text-slate-500">期末考卷一键生成</span>
            </span>
          </button>

          <nav className="mx-auto flex items-center gap-1">
            {NAV.map((item) => (
              <button
                key={item.page}
                onClick={() => setView({ page: item.page })}
                className={`nav-pill ${activePage === item.page ? 'nav-pill-active' : ''}`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <button
            onClick={() => setView({ page: 'settings' })}
            className={`chip transition ${
              hasApiKey
                ? 'bg-emerald-100/80 text-emerald-700 hover:bg-emerald-100'
                : 'bg-amber-100/80 text-amber-700 hover:bg-amber-100'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${hasApiKey ? 'bg-emerald-600' : 'bg-amber-700'}`}
            />
            {hasApiKey ? '模型已配置' : '未配置 Key'}
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-6 pt-8 pb-16">
        {update &&
          (update.status === 'available' ||
            update.status === 'downloading' ||
            update.status === 'downloaded') && (
            <div className="glass mb-6 flex items-center justify-between gap-4 rounded-2xl px-5 py-3.5 text-sm text-slate-700">
              <span>
                {update.status === 'available' && `发现新版本 ${update.version}，正在下载…`}
                {update.status === 'downloading' && `正在下载新版本 ${Math.round(update.percent)}%`}
                {update.status === 'downloaded' && `新版本 ${update.version} 已下载完成`}
              </span>
              {update.status === 'downloaded' && (
                <button className="btn btn-primary" onClick={() => void window.api.installUpdate()}>
                  重启并安装
                </button>
              )}
            </div>
          )}

        {view.page === 'home' && (
          <Home onCreate={() => setView({ page: 'new' })} onOpenExam={(id) => setView({ page: 'exam', id })} />
        )}
        {view.page === 'new' && <NewExam onOpenExam={(id) => setView({ page: 'exam', id })} />}
        {view.page === 'materials' && <Materials />}
        {view.page === 'wrongbook' && <WrongBook />}
        {view.page === 'exam' && (
          <ExamDetail
            examId={view.id}
            onBack={() => setView({ page: 'home' })}
            onStartAttempt={(attemptId) => setView({ page: 'take', attemptId, examId: view.id })}
            onOpenAttempt={(attemptId) => setView({ page: 'result', attemptId, examId: view.id })}
          />
        )}
        {view.page === 'take' && (
          <ExamTake
            attemptId={view.attemptId}
            onSubmitted={(attemptId) => setView({ page: 'result', attemptId, examId: view.examId })}
            onQuit={() => setView({ page: 'exam', id: view.examId })}
          />
        )}
        {view.page === 'result' && (
          <AttemptResult
            attemptId={view.attemptId}
            onBack={() => setView({ page: 'exam', id: view.examId })}
            onRetake={async () => {
              const attempt = await window.api.startAttempt(view.examId)
              setView({ page: 'take', attemptId: attempt.id, examId: view.examId })
            }}
          />
        )}
        {view.page === 'settings' && <Settings />}
      </main>
    </div>
  )
}
