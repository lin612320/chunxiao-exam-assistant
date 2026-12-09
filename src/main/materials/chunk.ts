const CHUNK_SIZE = 600
const CHUNK_OVERLAP = 100

export type Chunk = { pageIndex: number; text: string }

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n{2,}|\r\n/)
    .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
    .filter((paragraph) => paragraph !== '')
}

function hardSplit(text: string): string[] {
  const pieces: string[] = []
  for (let start = 0; start < text.length; start += CHUNK_SIZE - CHUNK_OVERLAP) {
    pieces.push(text.slice(start, start + CHUNK_SIZE))
  }
  return pieces
}

export function chunkPages(pages: string[]): Chunk[] {
  const chunks: Chunk[] = []

  pages.forEach((page, pageIndex) => {
    let current = ''
    for (const paragraph of splitParagraphs(page)) {
      if (current.length > 0 && current.length + paragraph.length > CHUNK_SIZE) {
        chunks.push({ pageIndex, text: current })
        current = current.slice(-CHUNK_OVERLAP)
      }
      const units = paragraph.length > CHUNK_SIZE ? hardSplit(paragraph) : [paragraph]
      for (const unit of units) {
        current = current === '' ? unit : `${current}\n${unit}`
        if (current.length >= CHUNK_SIZE) {
          chunks.push({ pageIndex, text: current })
          current = current.slice(-CHUNK_OVERLAP)
        }
      }
    }
    if (current.trim() !== '') chunks.push({ pageIndex, text: current.trim() })
  })

  return chunks
}
