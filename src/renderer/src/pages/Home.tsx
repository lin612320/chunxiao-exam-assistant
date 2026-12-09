import { useAppStore } from '../store'

type HomeProps = {
  onOpenSettings: () => void
}

export function Home({ onOpenSettings }: HomeProps) {
  const settings = useAppStore((state) => state.settings)
  const ready = settings?.hasApiKey === true

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-semibold">春晓考试助手</h1>
      <p className="mt-2 text-sm text-slate-600">
        输入专业、课程与考试规格，一键生成期末模拟卷，支持在线作答与导出 PDF、Word、Markdown。
      </p>

      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-slate-900">模型服务</div>
            <div className="mt-1 text-sm text-slate-600">
              {settings ? `${settings.baseUrl} · ${settings.model}` : '加载中…'}
            </div>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
              ready ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
            }`}
          >
            {ready ? '已配置' : '未配置 API Key'}
          </span>
        </div>

        {!ready && (
          <button
            onClick={onOpenSettings}
            className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
          >
            前往设置
          </button>
        )}
      </div>

      <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-6 text-sm text-slate-500">
        试卷生成功能将在下一阶段开放。
      </div>
    </div>
  )
}
