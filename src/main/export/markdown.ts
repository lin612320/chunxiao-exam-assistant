import { sanitizeSvg } from '../../shared/svg'
import { paperHeading, questionFootnote, type ExportPaper } from './paper'

export function renderMarkdown(papers: ExportPaper[]): string {
  return papers
    .map((paper) => {
      const lines: string[] = [`# ${paperHeading(paper)}`, '']
      for (const line of paper.meta) lines.push(line)
      lines.push('')

      for (const section of paper.sections) {
        lines.push(`## ${section.heading}`, '')
        for (const question of section.questions) {
          lines.push(`${question.seq}. （${question.score} 分）${question.stem}`, '')
          const figure = sanitizeSvg(question.figure)
          if (figure) lines.push(figure, '')
          if (question.options) {
            for (const option of question.options) lines.push(`　　${option.label}. ${option.text}`)
            lines.push('')
          }
          if (paper.showAnswers) {
            lines.push(
              `**答案：**${question.answer}`,
              '',
              `**解析：**${question.explanation}`,
              '',
              questionFootnote(question),
              ''
            )
          }
        }
      }

      return lines.join('\n')
    })
    .join('\n\n---\n\n')
}
