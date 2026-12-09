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
  const loadSettings = useAppStore((state) => state.loadSettings)
  const loadSearchSettings = useAppStore((state) => state.loadSearchSettings)
  const loadMaterials = useAppStore((state) => state.loadMaterials)

  useEffect(() => {
    void loadSettings()
    void loadSearchSettings()
    void loadMaterials()
  }, [loadSettings, loadSearchSettings, loadMaterials])

  const activePage = view.page === 'exam' || view.page === 'take' || view.page === 'result' ? 'home' : view.page

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900">
      <aside className="w-56 shrink-0 border-r border-slate-200 bg-white">
        <div className="px-5 py-5">
          <div className="text-lg font-semibold">春晓考试助手</div>
          <div className="mt-1 text-xs text-slate-500">期末考卷一键生成</div>
        </div>
        <nav className="space-y-1 px-3">
          {NAV.map((item) => (
            <button
              key={item.page}
              onClick={() => setView({ page: item.page })}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                activePage === item.page
                  ? 'bg-indigo-50 font-medium text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="flex-1 overflow-y-auto px-8 py-7">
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
