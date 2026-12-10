import { useEffect, useState } from 'react'
import { AttemptResult } from './pages/AttemptResult'
import { ExamDetail } from './pages/ExamDetail'
import { ExamList } from './pages/ExamList'
import { ExamTake } from './pages/ExamTake'
import { Home } from './pages/Home'
import { Materials } from './pages/Materials'
import { NewExam } from './pages/NewExam'
import { Settings } from './pages/Settings'
import { WrongBook } from './pages/WrongBook'
import { applyTheme, loadTheme, resolveMode, saveTheme, watchSystemMode } from './theme'
import { useAppStore } from './store'
import type { UpdateState } from '@shared/types'

type NavPage = 'hub' | 'new' | 'exams' | 'materials' | 'wrongbook' | 'settings'

type View =
  | { page: NavPage }
  | { page: 'exam'; id: string }
  | { page: 'take'; attemptId: string; examId: string }
  | { page: 'result'; attemptId: string; examId: string }

const HUB: View = { page: 'hub' }

const NAV: { page: NavPage; label: string; icon: string }[] = [
  { page: 'hub', label: '首页', icon: 'M4 11.5 12 4l8 7.5M6 10v9h4v-5h4v5h4v-9' },
  { page: 'new', label: '命题', icon: 'M12 5v14M5 12h14' },
  { page: 'exams', label: '试卷', icon: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5' },
  { page: 'materials', label: '资料', icon: 'M4 6h6l2 2h8v11H4z' },
  { page: 'wrongbook', label: '错题', icon: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v5M12 16h.01' },
  { page: 'settings', label: '设置', icon: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1' }
]

export default function App() {
  const [view, setView] = useState<View>(HUB)
  const [update, setUpdate] = useState<UpdateState | null>(null)
  const [appearance, setAppearance] = useState(loadTheme)
  const loadSettings = useAppStore((state) => state.loadSettings)
  const loadSearchSettings = useAppStore((state) => state.loadSearchSettings)
  const loadMaterials = useAppStore((state) => state.loadMaterials)
  const loadCustomTypes = useAppStore((state) => state.loadCustomTypes)
  const hasApiKey = useAppStore((state) => state.settings?.hasApiKey === true)

  useEffect(() => {
    void loadSettings()
    void loadSearchSettings()
    void loadMaterials()
    void loadCustomTypes()
  }, [loadSettings, loadSearchSettings, loadMaterials, loadCustomTypes])

  useEffect(() => window.api.onUpdateState(setUpdate), [])

  useEffect(() => {
    applyTheme(appearance.palette, appearance.mode)
  }, [appearance])

  useEffect(
    () => watchSystemMode(() => applyTheme(appearance.palette, appearance.mode)),
    [appearance]
  )

  function changeAppearance(next: typeof appearance) {
    setAppearance(next)
    saveTheme(next.palette, next.mode)
  }

  const dark = resolveMode(appearance.mode) === 'dark'
  const activePage: NavPage =
    view.page === 'exam' || view.page === 'take' || view.page === 'result' ? 'exams' : view.page

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button
          onClick={() => setView(HUB)}
          className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-slate-100"
        >
          <span className="brand-mark">春</span>
          <span className="text-sm font-semibold text-slate-900">春晓考试助手</span>
        </button>

        <nav className="mt-4 flex flex-col gap-1">
          {NAV.map((item) => (
            <button
              key={item.page}
              onClick={() => setView({ page: item.page })}
              className={`nav-item ${activePage === item.page ? 'nav-item-active' : ''}`}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={item.icon} />
              </svg>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-1">
          <button
            onClick={() => changeAppearance({ ...appearance, mode: dark ? 'light' : 'dark' })}
            className="nav-item"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {dark ? (
                <>
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6l1.4 1.4m10 10l1.4 1.4M5.6 18.4l1.4-1.4m10-10l1.4-1.4" />
                </>
              ) : (
                <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
              )}
            </svg>
            {dark ? '浅色模式' : '深色模式'}
          </button>

          <button
            onClick={() => setView({ page: 'settings' })}
            className={`chip justify-center transition ${
              hasApiKey
                ? 'bg-emerald-100/80 text-emerald-700 hover:bg-emerald-100'
                : 'bg-amber-100/80 text-amber-700 hover:bg-amber-100'
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${hasApiKey ? 'bg-emerald-600' : 'bg-amber-700'}`} />
            {hasApiKey ? '模型已配置' : '未配置密钥'}
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-3">
        <div className="content-panel">
          <div className="mx-auto w-full max-w-5xl px-8 py-8">
            {update &&
              (update.status === 'available' ||
                update.status === 'downloading' ||
                update.status === 'downloaded') && (
                <div className="paper mb-6 flex items-center justify-between gap-4 px-5 py-3.5 text-sm text-slate-700">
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

            {view.page === 'hub' && (
              <Home
                onOpenNew={() => setView({ page: 'new' })}
                onOpenExams={() => setView({ page: 'exams' })}
                onOpenMaterials={() => setView({ page: 'materials' })}
                onOpenWrongBook={() => setView({ page: 'wrongbook' })}
              />
            )}
            {view.page === 'exams' && (
              <ExamList
                onCreate={() => setView({ page: 'new' })}
                onOpenExam={(id) => setView({ page: 'exam', id })}
              />
            )}
            {view.page === 'new' && (
              <NewExam onOpenExam={(id) => setView({ page: 'exam', id })} />
            )}
            {view.page === 'materials' && <Materials />}
            {view.page === 'wrongbook' && <WrongBook />}
            {view.page === 'settings' && (
              <Settings appearance={appearance} onAppearanceChange={changeAppearance} />
            )}
            {view.page === 'exam' && (
              <ExamDetail
                examId={view.id}
                onBack={() => setView({ page: 'exams' })}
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
          </div>
        </div>
      </main>
    </div>
  )
}
