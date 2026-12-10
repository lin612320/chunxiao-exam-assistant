import { BrowserWindow } from 'electron'
import { sanitizeSvg } from '../../shared/svg'

const MAX_WIDTH = 460
const MAX_HEIGHT = 320

function readViewBox(svg: string): { width: number; height: number } | null {
  const match = /viewBox\s*=\s*"?\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(svg)
  if (!match) return null
  const width = Number(match[3])
  const height = Number(match[4])
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null
  return { width, height }
}

export async function rasterizeSvg(
  raw: string | null
): Promise<{ buffer: Buffer; width: number; height: number } | null> {
  const svg = sanitizeSvg(raw)
  if (!svg) return null

  const box = readViewBox(svg)
  if (!box) return null

  const scale = Math.min(1, MAX_WIDTH / box.width, MAX_HEIGHT / box.height)
  const width = Math.max(1, Math.round(box.width * scale))
  const height = Math.max(1, Math.round(box.height * scale))

  const window = new BrowserWindow({
    show: false,
    width,
    height,
    frame: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  })

  try {
    const html = `<!doctype html><html><body style="margin:0;background:#fff">
      <div style="width:${width}px;height:${height}px">
      <style>svg{width:100%!important;height:100%!important;display:block}</style>${svg}</div>
      </body></html>`
    await window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
    const image = await window.webContents.capturePage()
    const buffer = image.toPNG()
    if (buffer.byteLength === 0) return null
    return { buffer, width, height }
  } catch {
    return null
  } finally {
    window.destroy()
  }
}
