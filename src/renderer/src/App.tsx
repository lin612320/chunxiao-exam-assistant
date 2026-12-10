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
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  )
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

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    localStorage.setItem('ms-theme', next)
    setTheme(next)
  }

  const activePage = view.page === 'exam' || view.page === 'take' || view.page === 'result' ? 'home' : view.page

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-slate-50/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-6">
          <button
            onClick={() => setView({ page: 'home' })}
            className="flex items-center gap-2.5 text-left transition hover:opacity-80"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-300 text-[var(--ms-on-accent)]">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6">
                <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="text-sm font-semibold tracking-tight text-slate-900">春晓考试助手</span>
          </button>

          <nav className="flex items-center gap-1">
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

          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? '切换到浅色' : '切换到深色'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-slate-300 hover:text-slate-900"
            >
              {theme === 'dark' ? (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <circle cx="12" cy="12" r="4" />
                  <path
                    d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6l1.4 1.4m10 10l1.4 1.4M5.6 18.4l1.4-1.4m10-10l1.4-1.4"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" strokeLinejoin="round" />
                </svg>
              )}
            </button>

            <button
              onClick={() => setView({ page: 'settings' })}
              className={`chip transition ${
                hasApiKey
                  ? 'bg-emerald-100/80 text-emerald-700 hover:bg-emerald-100'
                  : 'bg-amber-100/80 text-amber-700 hover:bg-amber-100'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${hasApiKey ? 'bg-emerald-600' : 'bg-amber-700'}`} />
              {hasApiKey ? '模型已配置' : '未配置 Key'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-6 pt-10 pb-20">
        {update &&
          (update.status === 'available' ||
            update.status === 'downloading' ||
            update.status === 'downloaded') && (
            <div className="glass mb-6 flex items-center justify-between gap-4 rounded-xl px-5 py-3.5 text-sm text-slate-700">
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
