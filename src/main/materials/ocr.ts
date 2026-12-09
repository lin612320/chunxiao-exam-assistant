const MARKER_TAGS = /<｜\/?ref｜>/g
const BOX_MARKERS = /<｜box｜>[\s\S]*?<｜\/box｜>/g

type OcrPayload = {
  page_count?: number
  pages?: Array<{ index?: number; text?: string }>
  error?: { message?: string }
}

function stripMarkers(text: string): string {
  return text.replace(BOX_MARKERS, '').replace(MARKER_TAGS, '').trim()
}

export async function ocrDocument(params: {
  baseUrl: string
  apiKey: string
  filename: string
  buffer: Buffer
}): Promise<string[]> {
  const form = new FormData()
  form.append('purpose', 'text_recognition')
  form.append('file', new Blob([new Uint8Array(params.buffer)]), params.filename)

  const response = await fetch(`${params.baseUrl.replace(/\/+$/, '')}/v1/tools/ocr`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${params.apiKey}` },
    body: form
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`文档解析返回 ${response.status}：${detail.slice(0, 300)}`)
  }

  const payload = JSON.parse(await response.text()) as OcrPayload
  if (payload.error) {
    throw new Error(payload.error.message ?? '文档解析失败')
  }

  const pages = (payload.pages ?? [])
    .map((page) => stripMarkers(page.text ?? ''))
    .filter((text) => text !== '')
  if (pages.length === 0) throw new Error('文档中没有识别到可用文字')
  return pages
}
