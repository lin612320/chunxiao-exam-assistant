import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  PageBreak,
  Paragraph,
  TextRun
} from 'docx'
import { paperHeading, questionFootnote, type ExportPaper } from './paper'

const INDENT = 420

export async function renderDocx(papers: ExportPaper[]): Promise<Buffer> {
  const children: Paragraph[] = []

  papers.forEach((paper, index) => {
    if (index > 0) children.push(new Paragraph({ children: [new PageBreak()] }))

    children.push(
      new Paragraph({
        text: paperHeading(paper),
        heading: HeadingLevel.TITLE,
        alignment: AlignmentType.CENTER
      })
    )
    for (const line of paper.meta) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: line, size: 21 })]
        })
      )
    }

    for (const section of paper.sections) {
      children.push(new Paragraph({ text: section.heading, heading: HeadingLevel.HEADING_2 }))
      for (const question of section.questions) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: `${question.seq}. （${question.score} 分）`, bold: true }),
              new TextRun({ text: question.stem })
            ]
          })
        )
        for (const option of question.options ?? []) {
          children.push(
            new Paragraph({ indent: { left: INDENT }, text: `${option.label}. ${option.text}` })
          )
        }
        if (paper.showAnswers) {
          children.push(
            new Paragraph({
              indent: { left: INDENT },
              children: [
                new TextRun({ text: '答案：', bold: true }),
                new TextRun({ text: question.answer })
              ]
            }),
            new Paragraph({
              indent: { left: INDENT },
              children: [
                new TextRun({ text: '解析：', bold: true }),
                new TextRun({ text: question.explanation })
              ]
            }),
            new Paragraph({
              indent: { left: INDENT },
              children: [new TextRun({ text: questionFootnote(question), size: 18, color: '666666' })]
            })
          )
        }
      }
    }
  })

  const document = new Document({
    styles: {
      default: {
        document: {
          run: { font: { ascii: 'Times New Roman', eastAsia: '宋体' }, size: 22 }
        }
      }
    },
    sections: [{ children }]
  })

  return Packer.toBuffer(document)
}
