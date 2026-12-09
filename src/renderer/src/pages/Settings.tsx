import { useEffect, useState } from 'react'
import { useAppStore } from '../store'

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

const inputClass =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500'
const primaryButton =
  'rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50'
const secondaryButton =
  'rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50'

export function Settings() {
  const settings = useAppStore((state) => state.settings)
  const testResult = useAppStore((state) => state.testResult)
  const testing = useAppStore((state) => state.testing)
  const saveSettings = useAppStore((state) => state.saveSettings)
  const setApiKey = useAppStore((state) => state.setApiKey)
  const clearApiKey = useAppStore((state) => state.clearApiKey)
  const testConnection = useAppStore((state) => state.testConnection)

  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [temperature, setTemperature] = useState('0.7')
  const [apiKeyInput, setApiKeyInput] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    if (!settings) return
    setBaseUrl(settings.baseUrl)
    setModel(settings.model)
    setTemperature(String(settings.temperature))
  }, [settings])

  async function run(action: () => Promise<void>, successMessage: string) {
    setNotice(null)
    setFailure(null)
    try {
      await action()
      setNotice(successMessage)
    } catch (error) {
      setFailure(toMessage(error))
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold">设置</h1>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}
      {failure && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm break-all text-rose-800">
          {failure}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-medium">模型服务</h2>
        <div className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">服务地址</label>
            <input
              className={inputClass}
              value={baseUrl}
              onChange={(event) => setBaseUrl(event.target.value)}
              placeholder="https://api.deepseek.com"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">模型</label>
            <input
              className={inputClass}
              value={model}
              onChange={(event) => setModel(event.target.value)}
              placeholder="deepseek-chat"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">采样温度（0–2）</label>
            <input
              className={inputClass}
              type="number"
              min={0}
              max={2}
              step={0.1}
              value={temperature}
              onChange={(event) => setTemperature(event.target.value)}
            />
          </div>
          <button
            className={primaryButton}
            onClick={() =>
              run(
                () => saveSettings({ baseUrl, model, temperature: Number(temperature) }),
                '配置已保存'
              )
            }
          >
            保存配置
          </button>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-medium">API Key</h2>
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              settings?.hasApiKey ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
            }`}
          >
            {settings?.hasApiKey ? '已保存' : '未保存'}
          </span>
        </div>
        <p className="mt-2 text-sm text-slate-600">
          密钥使用系统加密后保存在本机，不会随项目文件同步，也不会上传到任何第三方服务。
        </p>
        <div className="mt-4 space-y-4">
          <input
            className={inputClass}
            type="password"
            value={apiKeyInput}
            onChange={(event) => setApiKeyInput(event.target.value)}
            placeholder="粘贴 API Key"
          />
          <div className="flex gap-3">
            <button
              className={primaryButton}
              disabled={apiKeyInput.trim() === ''}
              onClick={() =>
                run(async () => {
                  await setApiKey(apiKeyInput)
                  setApiKeyInput('')
                }, 'API Key 已加密保存到本机')
              }
            >
              保存密钥
            </button>
            <button
              className={secondaryButton}
              disabled={!settings?.hasApiKey}
              onClick={() => run(clearApiKey, 'API Key 已清除')}
            >
              清除密钥
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-medium">连通性测试</h2>
        <p className="mt-2 text-sm text-slate-600">
          向模型服务发起一次真实请求，并校验返回的结构化 JSON 是否符合预期。
        </p>
        <button
          className={`mt-4 ${primaryButton}`}
          disabled={testing}
          onClick={() =>
            run(async () => {
              await testConnection()
            }, '')
          }
        >
          {testing ? '测试中…' : '测试连接'}
        </button>

        {testResult && (
          <div
            className={`mt-4 rounded-lg border p-4 ${
              testResult.ok ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'
            }`}
          >
            {testResult.ok ? (
              <>
                <div className="text-sm font-medium text-emerald-800">连接成功</div>
                <div className="mt-1 text-sm text-emerald-700">
                  模型 {testResult.model} · 耗时 {testResult.latencyMs} ms
                </div>
                <pre className="mt-2 overflow-x-auto rounded bg-white/80 p-2 text-xs text-slate-700">
                  {JSON.stringify(testResult.sample, null, 2)}
                </pre>
              </>
            ) : (
              <>
                <div className="text-sm font-medium text-rose-800">连接失败</div>
                <div className="mt-1 text-sm break-all text-rose-700">{testResult.error}</div>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
