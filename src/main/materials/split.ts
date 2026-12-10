import { PDFDocument } from 'pdf-lib'

const MIN_SPLIT_BYTES = 2 * 1024 * 1024

async function extractPages(source: PDFDocument, from: number, to: number): Promise<Buffer> {
  const target = await PDFDocument.create()
  const indices = Array.from({ length: to - from }, (_, index) => from + index)
  for (const page of await target.copyPages(source, indices)) target.addPage(page)
  return Buffer.from(await target.save())
}

export async function splitPdfInHalf(buffer: Buffer): Promise<[Buffer, Buffer] | null> {
  if (buffer.byteLength < MIN_SPLIT_BYTES) return null
  try {
    const source = await PDFDocument.load(buffer, { ignoreEncryption: true })
    const pageCount = source.getPageCount()
    if (pageCount < 2) return null
    const middle = Math.ceil(pageCount / 2)
    return [await extractPages(source, 0, middle), await extractPages(source, middle, pageCount)]
  } catch {
    return null
  }
}
