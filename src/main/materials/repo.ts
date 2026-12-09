import { randomUUID } from 'node:crypto'
import type { MaterialSummary } from '../../shared/exam'
import { getDb } from '../db'
import type { Chunk } from './chunk'

type MaterialRow = {
  id: string
  filename: string
  size_bytes: number
  page_count: number
  chunk_count: number
  char_count: number
  created_at: string
}

function mapMaterial(row: MaterialRow): MaterialSummary {
  return {
    id: row.id,
    filename: row.filename,
    sizeBytes: row.size_bytes,
    pageCount: row.page_count,
    chunkCount: row.chunk_count,
    charCount: row.char_count,
    createdAt: row.created_at
  }
}

export function insertMaterial(params: {
  filename: string
  sizeBytes: number
  pageCount: number
  chunks: Chunk[]
}): MaterialSummary {
  const id = randomUUID()
  const createdAt = new Date().toISOString()
  const charCount = params.chunks.reduce((sum, chunk) => sum + chunk.text.length, 0)

  getDb().transaction(() => {
    getDb()
      .prepare(
        `INSERT INTO materials (id, filename, size_bytes, page_count, chunk_count, char_count, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, params.filename, params.sizeBytes, params.pageCount, params.chunks.length, charCount, createdAt)

    const insertChunk = getDb().prepare(
      'INSERT INTO material_chunks (id, material_id, page_index, seq, text) VALUES (?, ?, ?, ?, ?)'
    )
    params.chunks.forEach((chunk, seq) => {
      insertChunk.run(randomUUID(), id, chunk.pageIndex, seq, chunk.text)
    })
  })()

  return {
    id,
    filename: params.filename,
    sizeBytes: params.sizeBytes,
    pageCount: params.pageCount,
    chunkCount: params.chunks.length,
    charCount,
    createdAt
  }
}

export function listMaterials(): MaterialSummary[] {
  const rows = getDb().prepare('SELECT * FROM materials ORDER BY created_at DESC').all() as MaterialRow[]
  return rows.map(mapMaterial)
}

export function deleteMaterial(id: string): void {
  getDb().prepare('DELETE FROM materials WHERE id = ?').run(id)
}
