import { useEffect, useState } from 'react'
import { Home } from './pages/Home'
import { Settings } from './pages/Settings'
import { useAppStore } from './store'

type Page = 'home' | 'settings'

const NAV: Array<{ id: Page; label: string }> = [
  { id: 'home', label: '首页' },
  { id: 'settings', label: '设置' }
]

export default function App() {
  const [page, setPage] = useState<Page>('home')
  const loadSettings = useAppStore((state) => state.loadSettings)

  useEffect(() => {
    void loadSettings()
  }, [loadSettings])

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
              key={item.id}
              onClick={() => setPage(item.id)}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                page === item.id ? 'bg-indigo-50 font-medium text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="flex-1 overflow-y-auto px-8 py-7">
        {page === 'home' ? <Home onOpenSettings={() => setPage('settings')} /> : <Settings />}
      </main>
    </div>
  )
}
