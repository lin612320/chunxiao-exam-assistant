import type { MaterialExcerpt } from '../../shared/exam'
import { getDb } from '../db'

const K1 = 1.5
const B = 0.75

type ChunkRow = {
  id: string
  material_id: string
  page_index: number
  text: string
  filename: string
}

export function tokenize(text: string): string[] {
  const normalized = text.toLowerCase()
  const tokens: string[] = []
  for (const word of normalized.match(/[a-z0-9]+/g) ?? []) tokens.push(word)

  const han = normalized.match(/[\u4e00-\u9fff]/g) ?? []
  for (let index = 0; index < han.length - 1; index++) {
    tokens.push(han[index] + han[index + 1])
  }
  return tokens
}

function loadChunks(materialIds: string[]): ChunkRow[] {
  if (materialIds.length === 0) return []
  const placeholders = materialIds.map(() => '?').join(', ')
  return getDb()
    .prepare(
      `SELECT c.id, c.material_id, c.page_index, c.text, m.filename
       FROM material_chunks c JOIN materials m ON m.id = c.material_id
       WHERE c.material_id IN (${placeholders})`
    )
    .all(...materialIds) as ChunkRow[]
}

export function retrieveOutline(materialIds: string[], perMaterial = 3): MaterialExcerpt[] {
  if (materialIds.length === 0) return []

  const rows = getDb()
    .prepare(
      `SELECT id, material_id, page_index, text, filename FROM (
         SELECT c.id, c.material_id, c.page_index, c.text, m.filename,
                row_number() OVER (PARTITION BY c.material_id ORDER BY c.seq) AS rank
         FROM material_chunks c JOIN materials m ON m.id = c.material_id
         WHERE c.material_id IN (${materialIds.map(() => '?').join(', ')})
       ) WHERE rank <= ?`
    )
    .all(...materialIds, perMaterial) as ChunkRow[]

  return rows.map((chunk) => ({
    materialId: chunk.material_id,
    filename: chunk.filename,
    pageIndex: chunk.page_index,
    text: chunk.text
  }))
}

export function retrieveExcerpts(params: {
  materialIds: string[]
  queries: string[]
  perQuery: number
  limit: number
}): MaterialExcerpt[] {
  const chunks = loadChunks(params.materialIds)
  if (chunks.length === 0 || params.queries.length === 0) return []

  const documents = chunks.map((chunk) => tokenize(chunk.text))
  const lengths = documents.map((tokens) => tokens.length)
  const averageLength = lengths.reduce((sum, length) => sum + length, 0) / lengths.length

  const documentFrequency = new Map<string, number>()
  for (const tokens of documents) {
    for (const token of new Set(tokens)) {
      documentFrequency.set(token, (documentFrequency.get(token) ?? 0) + 1)
    }
  }

  const idf = (token: string): number => {
    const frequency = documentFrequency.get(token) ?? 0
    return Math.log(1 + (chunks.length - frequency + 0.5) / (frequency + 0.5))
  }

  const termFrequencies = documents.map((tokens) => {
    const counts = new Map<string, number>()
    for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1)
    return counts
  })

  const chosen = new Map<string, number>()
  for (const query of params.queries) {
    const queryTokens = [...new Set(tokenize(query))]
    if (queryTokens.length === 0) continue

    const scored = chunks.map((chunk, index) => {
      const counts = termFrequencies[index]
      let score = 0
      for (const token of queryTokens) {
        const frequency = counts.get(token)
        if (!frequency) continue
        const norm = K1 * (1 - B + B * (lengths[index] / averageLength))
        score += idf(token) * ((frequency * (K1 + 1)) / (frequency + norm))
      }
      return { chunk, score }
    })

    scored
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, params.perQuery)
      .forEach((item) => chosen.set(item.chunk.id, item.score))
  }

  return [...chosen.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, params.limit)
    .map(([id]) => {
      const chunk = chunks.find((item) => item.id === id)!
      return {
        materialId: chunk.material_id,
        filename: chunk.filename,
        pageIndex: chunk.page_index,
        text: chunk.text
      }
    })
}
