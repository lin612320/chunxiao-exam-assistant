import { useEffect, useState } from 'react'
import { ExamDetail } from './pages/ExamDetail'
import { Home } from './pages/Home'
import { Materials } from './pages/Materials'
import { NewExam } from './pages/NewExam'
import { Settings } from './pages/Settings'
import { useAppStore } from './store'

type NavPage = 'home' | 'new' | 'materials' | 'settings'
type View = { page: NavPage } | { page: 'exam'; id: string }

const NAV: Array<{ page: NavPage; label: string }> = [
  { page: 'home', label: '首页' },
  { page: 'new', label: '新建试卷' },
  { page: 'materials', label: '资料库' },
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

  const activePage = view.page === 'exam' ? 'home' : view.page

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
        {view.page === 'exam' && <ExamDetail examId={view.id} onBack={() => setView({ page: 'home' })} />}
        {view.page === 'settings' && <Settings />}
      </main>
    </div>
  )
}
