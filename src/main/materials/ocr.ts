import { splitPdfInHalf } from './split'

const MARKER_TAGS = /<｜\/?ref｜>/g
const BOX_MARKERS = /<｜box｜>[\s\S]*?<｜\/box｜>/g

type OcrPayload = {
  page_count?: number
  pages?: Array<{ index?: number; text?: string }>
  error?: { message?: string }
}

export type OcrParams = {
  baseUrl: string
  apiKey: string
  filename: string
  buffer: Buffer
}

export class OcrHttpError extends Error {
  constructor(
    readonly status: number,
    detail: string
  ) {
    super(`文档解析返回 ${status}：${detail.slice(0, 300)}`)
  }
}

function stripMarkers(text: string): string {
  return text.replace(BOX_MARKERS, '').replace(MARKER_TAGS, '').trim()
}

export async function ocrDocument(params: OcrParams): Promise<string[]> {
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
    throw new OcrHttpError(response.status, detail)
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

export async function ocrDocumentResilient(params: OcrParams): Promise<string[]> {
  try {
    return await ocrDocument(params)
  } catch (error) {
    if (!(error instanceof OcrHttpError) || error.status !== 413) throw error
    const halves = await splitPdfInHalf(params.buffer)
    if (!halves) throw error

    const pages: string[] = []
    for (const half of halves) {
      pages.push(...(await ocrDocumentResilient({ ...params, buffer: half })))
    }
    return pages
  }
}
