import { useEffect, useState } from 'react'
import type { CustomQuestionType, SearchSettings } from '@shared/exam'
import type { UpdateState } from '@shared/types'
import { COLOR_MODES, PALETTES, type ColorMode, type PaletteId } from '../theme'
import { useAppStore } from '../store'

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function updateText(state: UpdateState): string {
  switch (state.status) {
    case 'idle':
      return ''
    case 'checking':
      return '正在检查更新…'
    case 'available':
      return `发现新版本 ${state.version}，已开始下载`
    case 'downloading':
      return `正在下载新版本 ${Math.round(state.percent)}%`
    case 'downloaded':
      return `新版本 ${state.version} 已下载完成，重启后安装`
    case 'up-to-date':
      return `当前已是最新版本（${state.version}）`
    case 'error':
      return `检查失败：${state.message}`
  }
}

const inputClass = 'field'
const primaryButton = 'btn btn-primary'
const secondaryButton = 'btn btn-soft'

export function Settings({
  appearance,
  onAppearanceChange
}: {
  appearance: { palette: PaletteId; mode: ColorMode }
  onAppearanceChange: (next: { palette: PaletteId; mode: ColorMode }) => void
}) {
  const settings = useAppStore((state) => state.settings)
  const testResult = useAppStore((state) => state.testResult)
  const testing = useAppStore((state) => state.testing)
  const saveSettings = useAppStore((state) => state.saveSettings)
  const setApiKey = useAppStore((state) => state.setApiKey)
  const clearApiKey = useAppStore((state) => state.clearApiKey)
  const testConnection = useAppStore((state) => state.testConnection)

  const searchSettings = useAppStore((state) => state.searchSettings)
  const searchTestResult = useAppStore((state) => state.searchTestResult)
  const searchTesting = useAppStore((state) => state.searchTesting)
  const saveSearchSettings = useAppStore((state) => state.saveSearchSettings)
  const setSearchApiKey = useAppStore((state) => state.setSearchApiKey)
  const clearSearchApiKey = useAppStore((state) => state.clearSearchApiKey)
  const runSearchTest = useAppStore((state) => state.runSearchTest)

  const customTypes = useAppStore((state) => state.customTypes)
  const saveCustomTypes = useAppStore((state) => state.saveCustomTypes)
  const addCustomType = useAppStore((state) => state.addCustomType)

  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [temperature, setTemperature] = useState('0.7')
  const [apiKeyInput, setApiKeyInput] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  const [searchProvider, setSearchProvider] = useState<SearchSettings['provider']>('none')
  const [searchBaseUrl, setSearchBaseUrl] = useState('')
  const [searchResultCount, setSearchResultCount] = useState('5')
  const [searchKeyInput, setSearchKeyInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('数据结构 期末考试 重点')

  const [version, setVersion] = useState('')
  const [updateState, setUpdateState] = useState<UpdateState | null>(null)

  const [typeDrafts, setTypeDrafts] = useState<CustomQuestionType[]>([])
  const [newTypeName, setNewTypeName] = useState('')
  const [newTypeDescription, setNewTypeDescription] = useState('')

  useEffect(() => {
    void window.api.getAppVersion().then(setVersion)
    return window.api.onUpdateState(setUpdateState)
  }, [])

  useEffect(() => {
    if (!settings) return
    setBaseUrl(settings.baseUrl)
    setModel(settings.model)
    setTemperature(String(settings.temperature))
  }, [settings])

  useEffect(() => {
    if (!searchSettings) return
    setSearchProvider(searchSettings.provider)
    setSearchBaseUrl(searchSettings.baseUrl)
    setSearchResultCount(String(searchSettings.resultCount))
  }, [searchSettings])

  useEffect(() => {
    setTypeDrafts(customTypes)
  }, [customTypes])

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

  function editTypeDraft(index: number, patch: Partial<CustomQuestionType>) {
    setTypeDrafts((current) =>
      current.map((item, position) => (position === index ? { ...item, ...patch } : item))
    )
  }

  function handleAddType() {
    return run(async () => {
      await addCustomType({
        name: newTypeName.trim(),
        description: newTypeDescription.trim()
      })
      setNewTypeName('')
      setNewTypeDescription('')
    }, '题型已新增')
  }

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="ms-page-title">设置</h1>

      {notice && (
        <div className="paper border-emerald-200 px-5 py-3.5 text-sm text-emerald-700">
          {notice}
        </div>
      )}
      {failure && (
        <div className="paper border-rose-200 px-5 py-3.5 text-sm break-all text-rose-700">
          {failure}
        </div>
      )}

      <section className="paper panel">
        <h2 className="text-base font-semibold">外观</h2>
        <p className="mt-2 text-sm text-slate-600">主题配色与明暗模式，切换后立即生效并自动记住。</p>

        <div className="mt-4">
          <span className="label">主题</span>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {PALETTES.map((palette) => (
              <button
                key={palette.id}
                onClick={() => onAppearanceChange({ ...appearance, palette: palette.id })}
                className={`option-button flex-col gap-2 ${
                  appearance.palette === palette.id ? 'option-button-picked' : ''
                }`}
              >
                <span
                  className="flex h-12 w-full items-end gap-1.5 rounded-md border border-slate-200 p-1.5"
                  style={{
                    background: `linear-gradient(180deg, ${palette.frame}, ${palette.frameEnd})`
                  }}
                >
                  <span className="h-7 flex-1 rounded-sm" style={{ background: palette.surface }} />
                  <span className="h-3 w-3 rounded-full" style={{ background: palette.accent }} />
                </span>
                <span className="text-sm font-medium">{palette.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <span className="label">明暗模式</span>
          <div className="flex gap-2">
            {COLOR_MODES.map((mode) => (
              <button
                key={mode.id}
                onClick={() => onAppearanceChange({ ...appearance, mode: mode.id })}
                className={`btn ${appearance.mode === mode.id ? 'btn-primary' : 'btn-soft'}`}
              >
                {mode.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="paper panel">
        <h2 className="text-base font-semibold">自定义题型</h2>
        <p className="mt-2 text-sm text-slate-600">
          命题页的题型下拉里会出现这些题型。它们按主观题处理：文本作答，交卷后由模型评分；命题要求会作为提示交给模型。
        </p>

        {typeDrafts.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">还没有自定义题型。</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {typeDrafts.map((item, index) => (
              <li key={item.id} className="flex flex-wrap items-center gap-2">
                <input
                  className={`${inputClass} w-44`}
                  value={item.name}
                  onChange={(event) => editTypeDraft(index, { name: event.target.value })}
                />
                <input
                  className={`${inputClass} min-w-56 flex-1`}
                  value={item.description}
                  placeholder="命题要求（可选）"
                  onChange={(event) => editTypeDraft(index, { description: event.target.value })}
                />
                <button
                  className={secondaryButton}
                  onClick={() => void run(() => saveCustomTypes(typeDrafts), '题型已保存')}
                >
                  保存
                </button>
                <button
                  className="btn btn-danger"
                  onClick={() =>
                    void run(
                      () => saveCustomTypes(customTypes.filter((entry) => entry.id !== item.id)),
                      '题型已删除'
                    )
                  }
                >
                  删除
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-4">
          <input
            className={`${inputClass} w-44`}
            value={newTypeName}
            placeholder="名称，如 关系代数计算"
            onChange={(event) => setNewTypeName(event.target.value)}
          />
          <input
            className={`${inputClass} min-w-56 flex-1`}
            value={newTypeDescription}
            placeholder="命题要求（可选），如：只考关系代数表达式书写"
            onChange={(event) => setNewTypeDescription(event.target.value)}
          />
          <button
            className={primaryButton}
            disabled={newTypeName.trim() === ''}
            onClick={() => void handleAddType()}
          >
            新增题型
          </button>
        </div>
      </section>

      <section className="paper panel">
        <h2 className="text-base font-semibold">模型服务</h2>
        <div className="mt-4 space-y-4">
          <div>
            <label className="label">服务地址</label>
            <input
              className={inputClass}
              value={baseUrl}
              onChange={(event) => setBaseUrl(event.target.value)}
              placeholder="https://api.deepseek.com"
            />
          </div>
          <div>
            <label className="label">模型</label>
            <input
              className={inputClass}
              value={model}
              onChange={(event) => setModel(event.target.value)}
              placeholder="deepseek-chat"
            />
          </div>
          <div>
            <label className="label">采样温度（0–2）</label>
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

      <section className="paper panel">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">API Key</h2>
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

      <section className="paper panel">
        <h2 className="text-base font-semibold">连通性测试</h2>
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
            className={`mt-4 rounded-2xl border p-4 ${
              testResult.ok ? 'border-emerald-200 bg-emerald-50/80' : 'border-rose-200 bg-rose-50/80'
            }`}
          >
            {testResult.ok ? (
              <>
                <div className="text-sm font-medium text-emerald-800">连接成功</div>
                <div className="mt-1 text-sm text-emerald-700">
                  模型 {testResult.model} · 耗时 {testResult.latencyMs} ms
                </div>
                <pre className="mt-2 overflow-x-auto rounded bg-slate-100 p-2 text-xs text-slate-700">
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

      <section className="paper panel">
        <h2 className="text-base font-semibold">联网搜索</h2>
        <p className="mt-2 text-sm text-slate-600">
          启用后，出题前会先检索课程相关资料作为命题依据；不启用则完全依靠模型自身知识出题。
        </p>

        <div className="mt-4 space-y-4">
          <div>
            <label className="label">搜索服务</label>
            <select
              className={inputClass}
              value={searchProvider}
              onChange={(event) => {
                const next = event.target.value as SearchSettings['provider']
                setSearchProvider(next)
                if (next === 'deepseek') setSearchBaseUrl('https://api.deepseek.com')
                if (next === 'bocha') setSearchBaseUrl('https://api.bocha.cn')
              }}
            >
              <option value="none">不联网</option>
              <option value="deepseek">DeepSeek 搜索（¥5/千次）</option>
              <option value="bocha">博查 Bocha</option>
            </select>
          </div>

          {searchProvider !== 'none' && (
            <>
              <div>
                <label className="label">服务地址</label>
                <input
                  className={inputClass}
                  value={searchBaseUrl}
                  onChange={(event) => setSearchBaseUrl(event.target.value)}
                  placeholder="https://api.deepseek.com"
                />
              </div>
              <div>
                <label className="label">每次检索条数（1–10）</label>
                <input
                  className={inputClass}
                  type="number"
                  min={1}
                  max={10}
                  value={searchResultCount}
                  onChange={(event) => setSearchResultCount(event.target.value)}
                />
              </div>
              <button
                className={primaryButton}
                onClick={() =>
                  run(
                    () =>
                      saveSearchSettings({
                        provider: searchProvider,
                        baseUrl: searchBaseUrl,
                        resultCount: Number(searchResultCount)
                      }),
                    '搜索配置已保存'
                  )
                }
              >
                保存搜索配置
              </button>

              <div className="border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium text-slate-700">搜索 API Key</h3>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      searchSettings?.hasApiKey
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {searchSettings?.hasApiKey ? '已保存' : '未保存'}
                  </span>
                </div>
                <div className="mt-3 space-y-3">
                  <p className="text-xs text-slate-500">
                    {searchProvider === 'deepseek'
                      ? '留空则直接复用上面配置的模型 API Key，无需另外注册。'
                      : '博查 Key 需在 open.bochaai.com 单独申请。'}
                  </p>
                  <input
                    className={inputClass}
                    type="password"
                    value={searchKeyInput}
                    onChange={(event) => setSearchKeyInput(event.target.value)}
                    placeholder="粘贴搜索 API Key（可留空）"
                  />
                  <div className="flex gap-3">
                    <button
                      className={primaryButton}
                      disabled={searchKeyInput.trim() === ''}
                      onClick={() =>
                        run(async () => {
                          await setSearchApiKey(searchKeyInput)
                          setSearchKeyInput('')
                        }, '搜索 API Key 已加密保存到本机')
                      }
                    >
                      保存密钥
                    </button>
                    <button
                      className={secondaryButton}
                      disabled={!searchSettings?.hasApiKey}
                      onClick={() => run(clearSearchApiKey, '搜索 API Key 已清除')}
                    >
                      清除密钥
                    </button>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <h3 className="text-sm font-medium text-slate-700">搜索测试</h3>
                <div className="mt-3 flex gap-3">
                  <input
                    className={inputClass}
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="输入测试关键词"
                  />
                  <button
                    className={`${primaryButton} shrink-0`}
                    disabled={searchTesting || searchQuery.trim() === ''}
                    onClick={() =>
                      run(async () => {
                        await runSearchTest(searchQuery)
                      }, '')
                    }
                  >
                    {searchTesting ? '搜索中…' : '测试搜索'}
                  </button>
                </div>

                {searchTestResult && (
                  <div
                    className={`mt-4 rounded-2xl border p-4 ${
                      searchTestResult.ok
                        ? 'border-emerald-200 bg-emerald-50/80'
                        : 'border-rose-200 bg-rose-50/80'
                    }`}
                  >
                    {searchTestResult.ok ? (
                      <>
                        <div className="text-sm font-medium text-emerald-800">
                          搜索成功 · 耗时 {searchTestResult.latencyMs} ms · {searchTestResult.results.length} 条结果
                        </div>
                        <ul className="mt-2 space-y-2 text-sm">
                          {searchTestResult.results.map((result) => (
                            <li key={result.url}>
                              <a
                                className="font-medium text-indigo-600 underline"
                                href={result.url}
                                target="_blank"
                                rel="noreferrer"
                              >
                                {result.title}
                              </a>
                              <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{result.snippet}</p>
                            </li>
                          ))}
                        </ul>
                      </>
                    ) : (
                      <>
                        <div className="text-sm font-medium text-rose-800">搜索失败</div>
                        <div className="mt-1 text-sm break-all text-rose-700">{searchTestResult.error}</div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </section>

      <section className="paper panel">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">关于与更新</h2>
          <span className="text-sm text-slate-500">当前版本 {version}</span>
        </div>
        <p className="mt-2 text-sm text-slate-600">
          启动时会自动检查新版本，下载完成后可在页面顶部提示中重启安装。
        </p>
        <div className="mt-4 flex gap-3">
          <button
            className={primaryButton}
            disabled={updateState?.status === 'checking'}
            onClick={() => void window.api.checkForUpdates()}
          >
            {updateState?.status === 'checking' ? '检查中…' : '检查更新'}
          </button>
          {updateState?.status === 'downloaded' && (
            <button className={secondaryButton} onClick={() => void window.api.installUpdate()}>
              重启并安装
            </button>
          )}
        </div>
        {updateState && updateText(updateState) !== '' && (
          <div className="answer-box mt-4 px-4 py-3 text-sm break-all text-slate-700">
            {updateText(updateState)}
          </div>
        )}
      </section>
    </div>
  )
}
