import { writeFile } from 'node:fs/promises'
import { BrowserWindow, dialog } from 'electron'
import type { ExportFormat, ExportVariant } from '../../shared/exam'
import { getExam } from '../exam/repo'
import { renderDocx } from './docx'
import { renderMarkdown } from './markdown'
import { buildPapers } from './paper'
import { renderPdf } from './pdf'

const EXTENSIONS: Record<ExportFormat, string> = {
  markdown: 'md',
  docx: 'docx',
  pdf: 'pdf'
}

const FORMAT_LABELS: Record<ExportFormat, string> = {
  markdown: 'Markdown',
  docx: 'Word',
  pdf: 'PDF'
}

const VARIANT_SUFFIX: Record<ExportVariant, string> = {
  student: '学生卷',
  answer: '答案卷',
  both: '学生卷与答案卷'
}

export async function exportExam(
  examId: string,
  format: ExportFormat,
  variant: ExportVariant
): Promise<string | null> {
  const exam = getExam(examId)
  if (!exam) throw new Error('试卷不存在')
  if (exam.questions.length === 0) throw new Error('试卷还没有题目，请先生成题目')

  const extension = EXTENSIONS[format]
  const options = {
    title: `导出${FORMAT_LABELS[format]}`,
    defaultPath: `${exam.title}-${VARIANT_SUFFIX[variant]}.${extension}`,
    filters: [{ name: FORMAT_LABELS[format], extensions: [extension] }]
  }
  const window = BrowserWindow.getFocusedWindow()
  const result = window
    ? await dialog.showSaveDialog(window, options)
    : await dialog.showSaveDialog(options)
  if (result.canceled || !result.filePath) return null

  const papers = buildPapers(exam, variant)
  if (format === 'markdown') {
    await writeFile(result.filePath, renderMarkdown(papers), 'utf8')
  } else if (format === 'docx') {
    await writeFile(result.filePath, await renderDocx(papers))
  } else {
    await renderPdf(papers, result.filePath)
  }

  return result.filePath
}
