import {
  AlignmentType,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType
} from 'docx'
import { parseBlocks, toPlainText, type RichBlock } from '../../shared/richtext'
import { rasterizeSvg } from './figure'
import { paperHeading, questionFootnote, type ExportPaper } from './paper'

const INDENT = 420

type Block = Paragraph | Table

function runs(text: string, style: { bold?: boolean; size?: number; color?: string } = {}): TextRun[] {
  return toPlainText(text)
    .split('\n')
    .map((line, index) => new TextRun({ text: line, break: index === 0 ? 0 : 1, ...style }))
}

function renderBlocks(
  blocks: RichBlock[],
  indent: number,
  style: { bold?: boolean; size?: number; color?: string } = {},
  prefix: TextRun | null = null
): Block[] {
  const output: Block[] = []
  let pending = prefix

  const flushPrefix = (): void => {
    if (!pending) return
    output.push(new Paragraph({ indent: { left: indent }, children: [pending] }))
    pending = null
  }

  for (const block of blocks) {
    if (block.kind === 'table') {
      flushPrefix()
      const header = new TableRow({
        children: block.header.map(
          (cell) => new TableCell({ children: [new Paragraph({ children: runs(cell, { bold: true }) })] })
        )
      })
      const rows = block.rows.map(
        (row) =>
          new TableRow({
            children: row.map(
              (cell) => new TableCell({ children: [new Paragraph({ children: runs(cell) })] })
            )
          })
      )
      output.push(new Table({ rows: [header, ...rows], width: { size: 100, type: WidthType.PERCENTAGE } }))
      continue
    }

    const content = block.lines.join('\n')
    if (content.trim() === '' && !pending) continue
    output.push(
      new Paragraph({
        indent: { left: indent },
        children: [...(pending ? [pending] : []), ...runs(content, style)]
      })
    )
    pending = null
  }

  flushPrefix()
  return output
}

function renderRich(
  text: string,
  prefix: TextRun | null,
  indent: number,
  style: { bold?: boolean; size?: number; color?: string } = {}
): Block[] {
  return renderBlocks(parseBlocks(text), indent, style, prefix)
}

export async function renderDocx(papers: ExportPaper[]): Promise<Buffer> {
  const children: Block[] = []

  for (const [index, paper] of papers.entries()) {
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
          ...renderRich(
            question.stem,
            new TextRun({ text: `${question.seq}. （${question.score} 分）`, bold: true }),
            0
          )
        )

        const figure = await rasterizeSvg(question.figure)
        if (figure) {
          children.push(
            new Paragraph({
              indent: { left: INDENT },
              children: [
                new ImageRun({
                  type: 'png',
                  data: figure.buffer,
                  transformation: { width: figure.width, height: figure.height }
                })
              ]
            })
          )
        }

        for (const option of question.options ?? []) {
          children.push(
            ...renderRich(
              option.text,
              new TextRun({ text: `${option.label}. ` }),
              INDENT
            )
          )
        }

        if (paper.showAnswers) {
          children.push(
            ...renderRich(question.answer, new TextRun({ text: '答案：', bold: true }), INDENT),
            ...renderRich(question.explanation, new TextRun({ text: '解析：', bold: true }), INDENT),
            new Paragraph({
              indent: { left: INDENT },
              children: [new TextRun({ text: questionFootnote(question), size: 18, color: '666666' })]
            })
          )
        }
      }
    }
  }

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
