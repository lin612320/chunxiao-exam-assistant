import { useState } from 'react'
import { useAppStore } from '../store'

const primaryButton =
  'rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50'

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function Materials() {
  const materials = useAppStore((state) => state.materials)
  const uploadMaterials = useAppStore((state) => state.uploadMaterials)
  const removeMaterial = useAppStore((state) => state.removeMaterial)

  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleUpload() {
    setError(null)
    const paths = await window.api.pickMaterialFiles()
    if (paths.length === 0) return

    setUploading(true)
    try {
      await uploadMaterials(paths)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setUploading(false)
    }
  }

  async function handleDelete(id: string, filename: string) {
    if (!window.confirm(`确定删除《${filename}》？删除后无法恢复。`)) return
    setError(null)
    try {
      await removeMaterial(id)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
  }

  return (
    <div className="max-w-3xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">资料库</h1>
          <p className="mt-1 text-sm text-slate-600">
            上传教材、课件或往年真题。出题时会按知识点自动检索最相关的片段，优先作为命题依据。
          </p>
        </div>
        <button className={`${primaryButton} shrink-0`} disabled={uploading} onClick={() => void handleUpload()}>
          {uploading ? '正在解析…' : '上传资料'}
        </button>
      </div>

      <p className="mt-2 text-xs text-slate-500">
        支持 PDF、Word、PowerPoint 与图片，单个文件不超过 100 MB、1000 页。解析按页计费，1.5 元/千页。
      </p>

      {error && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm break-all whitespace-pre-line text-rose-800">
          {error}
        </div>
      )}

      {materials.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
          还没有上传任何资料。不上传也可以出题，只是题目完全依据模型知识与联网搜索。
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {materials.map((material) => (
            <li
              key={material.id}
              className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-slate-800">{material.filename}</div>
                <div className="mt-1 text-xs text-slate-500">
                  {material.pageCount} 页 · {material.chunkCount} 个片段 · {material.charCount} 字 ·{' '}
                  {formatSize(material.sizeBytes)}
                </div>
              </div>
              <button
                className="shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                onClick={() => void handleDelete(material.id, material.filename)}
              >
                删除
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
