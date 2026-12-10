import { useState } from 'react'
import { useAppStore } from '../store'

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function Materials({ onBack }: { onBack: () => void }) {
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
    <div className="max-w-4xl space-y-6">
      <button className="btn btn-soft" onClick={onBack}>
        ← 返回卷轴
      </button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h1 className="ms-page-title">资料库</h1>
          <p className="max-w-xl text-sm text-slate-600">
            上传教材、课件或往年真题。出题时会按知识点自动检索最相关的片段，优先作为命题依据。
          </p>
        </div>
        <button className="btn btn-primary shrink-0" disabled={uploading} onClick={() => void handleUpload()}>
          {uploading ? '正在解析…' : '上传资料'}
        </button>
      </div>

      <div className="paper px-5 py-3 text-xs text-slate-500">
        支持 PDF、Word、PowerPoint 与图片，单个文件不超过 100 MB、1000 页。解析按页计费，1.5 元/千页。
      </div>

      {error && (
        <div className="paper border-rose-200 px-5 py-3.5 text-sm break-all whitespace-pre-line text-rose-700">
          {error}
        </div>
      )}

      {materials.length === 0 ? (
        <div className="paper px-6 py-14 text-center text-sm text-slate-500">
          还没有上传任何资料。不上传也可以出题，只是题目完全依据模型知识与联网搜索。
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {materials.map((material) => (
            <li key={material.id} className="paper p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-slate-800">{material.filename}</div>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-600">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1">{material.pageCount} 页</span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1">{material.chunkCount} 个片段</span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1">{formatSize(material.sizeBytes)}</span>
                  </div>
                </div>
                <button
                  className="shrink-0 text-xs text-slate-400 transition hover:text-rose-600"
                  onClick={() => void handleDelete(material.id, material.filename)}
                >
                  删除
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
