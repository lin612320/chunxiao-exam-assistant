import { rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { BrowserWindow } from 'electron'
import { paperHeading, questionFootnote, type ExportPaper } from './paper'

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function renderHtml(papers: ExportPaper[]): string {
  const body = papers
    .map((paper, index) => {
      const sections = paper.sections
        .map((section) => {
          const questions = section.questions
            .map((question) => {
              const options = (question.options ?? [])
                .map(
                  (option) =>
                    `<div class="option">${escapeHtml(option.label)}. ${escapeHtml(option.text)}</div>`
                )
                .join('')
              const answers = paper.showAnswers
                ? `<div class="answer"><span class="tag">答案：</span>${escapeHtml(question.answer)}</div>
                   <div class="answer"><span class="tag">解析：</span>${escapeHtml(question.explanation)}</div>
                   <div class="footnote">${escapeHtml(questionFootnote(question))}</div>`
                : ''
              return `<div class="question">
                <div class="stem"><span class="no">${question.seq}.</span>（${question.score} 分）${escapeHtml(question.stem)}</div>
                ${options}
                ${answers}
              </div>`
            })
            .join('')
          return `<section><h2>${escapeHtml(section.heading)}</h2>${questions}</section>`
        })
        .join('')

      return `<article class="${index > 0 ? 'page-break' : ''}">
        <h1>${escapeHtml(paperHeading(paper))}</h1>
        <div class="meta">${paper.meta.map((line) => `<div>${escapeHtml(line)}</div>`).join('')}</div>
        ${sections}
      </article>`
    })
    .join('')

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<style>
  @page { size: A4; margin: 18mm 16mm; }
  body { font-family: "SimSun", "Songti SC", "Noto Serif CJK SC", serif; font-size: 11pt; line-height: 1.7; color: #111; margin: 0; }
  h1 { font-size: 18pt; text-align: center; margin: 0 0 6pt; }
  h2 { font-size: 12pt; margin: 16pt 0 8pt; page-break-after: avoid; }
  .meta { text-align: center; font-size: 10pt; color: #333; margin-bottom: 6pt; }
  .question { margin-bottom: 12pt; page-break-inside: avoid; }
  .stem { text-indent: 0; }
  .no { font-weight: bold; margin-right: 2pt; }
  .option { margin-left: 18pt; }
  .answer { margin-left: 18pt; font-size: 10.5pt; }
  .tag { font-weight: bold; }
  .footnote { margin-left: 18pt; font-size: 9pt; color: #666; }
  .page-break { page-break-before: always; }
</style>
</head>
<body>${body}</body>
</html>`
}

export async function renderPdf(papers: ExportPaper[], target: string): Promise<void> {
  const temp = join(tmpdir(), `cx-export-${randomUUID()}.html`)
  await writeFile(temp, renderHtml(papers), 'utf8')

  const window = new BrowserWindow({
    show: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  })

  try {
    await window.loadFile(temp)
    const data = await window.webContents.printToPDF({
      pageSize: 'A4',
      printBackground: true,
      margins: { top: 0.7, bottom: 0.7, left: 0.63, right: 0.63 }
    })
    await writeFile(target, data)
  } finally {
    window.destroy()
    await rm(temp, { force: true })
  }
}
