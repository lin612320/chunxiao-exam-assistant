import { dialog } from 'electron'
import { readFile } from 'node:fs/promises'
import { basename, extname } from 'node:path'
import type { MaterialSummary } from '../../shared/exam'
import { API_KEY_SECRET, getSecret } from '../secret'
import { getLlmSettings } from '../settings'
import { chunkPages } from './chunk'
import { ocrDocumentResilient } from './ocr'
import { insertMaterial } from './repo'

const MAX_FILE_BYTES = 100 * 1024 * 1024
const PLAIN_TEXT_EXTENSIONS = new Set(['.txt', '.md', '.csv', '.json'])

export async function pickMaterialFiles(): Promise<string[]> {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: '选择教材或复习资料',
    buttonLabel: '导入',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: '文档', extensions: ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'txt', 'md'] },
      { name: '图片', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tiff'] }
    ]
  })
  return canceled ? [] : filePaths
}

async function extractPages(filePath: string, buffer: Buffer): Promise<string[]> {
  if (PLAIN_TEXT_EXTENSIONS.has(extname(filePath).toLowerCase())) {
    const text = buffer.toString('utf8').trim()
    if (text === '') throw new Error('文件内容为空')
    return [text]
  }

  const apiKey = getSecret(API_KEY_SECRET)
  if (!apiKey) throw new Error('请先在设置中配置模型 API Key')
  return ocrDocumentResilient({
    baseUrl: getLlmSettings().baseUrl,
    apiKey,
    filename: basename(filePath),
    buffer
  })
}

export async function uploadMaterials(filePaths: string[]): Promise<MaterialSummary[]> {
  const uploaded: MaterialSummary[] = []
  const failures: string[] = []

  for (const filePath of filePaths) {
    const filename = basename(filePath)
    try {
      const buffer = await readFile(filePath)
      if (buffer.byteLength > MAX_FILE_BYTES) throw new Error('文件超过 100 MB 上限')

      const pages = await extractPages(filePath, buffer)
      uploaded.push(
        insertMaterial({
          filename,
          sizeBytes: buffer.byteLength,
          pageCount: pages.length,
          chunks: chunkPages(pages)
        })
      )
    } catch (error) {
      failures.push(`${filename}：${error instanceof Error ? error.message : String(error)}`)
    }
  }

  if (uploaded.length === 0 && failures.length > 0) throw new Error(failures.join('\n'))
  return uploaded
}
