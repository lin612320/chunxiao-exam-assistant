import type { SearchResult } from '../../shared/exam'

type DeepSeekResult = {
  rerank_score?: number
  title?: string
  url?: string
  snippet?: string
  summary?: string
}

const MAX_QUERY_LENGTH = 128
const MAX_SUMMARY_LENGTH = 300
const QUALITY_SCORE = 1.5
const MIN_RESULTS = 3

export async function deepseekSearch(params: {
  baseUrl: string
  apiKey: string
  query: string
  count: number
}): Promise<SearchResult[]> {
  const query = params.query.trim().slice(0, MAX_QUERY_LENGTH)
  if (query === '') return []

  const response = await fetch(`${params.baseUrl.replace(/\/+$/, '')}/v1/tools/search`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`
    },
    body: JSON.stringify({ query, count: params.count })
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`搜索服务返回 ${response.status}：${detail.slice(0, 300)}`)
  }

  const payload = (await response.json()) as { results?: DeepSeekResult[] }
  const ranked = (payload.results ?? [])
    .map((item) => ({
      score: item.rerank_score ?? 0,
      title: (item.title ?? '').trim(),
      url: (item.url ?? '').trim(),
      snippet: (item.summary ?? item.snippet ?? '').trim().slice(0, MAX_SUMMARY_LENGTH)
    }))
    .filter((item) => item.title !== '' && item.url !== '')
    .sort((a, b) => b.score - a.score)

  const quality = ranked.filter((item) => item.score >= QUALITY_SCORE)
  const chosen = quality.length >= MIN_RESULTS ? quality : ranked.slice(0, MIN_RESULTS)
  return chosen.map(({ title, url, snippet }) => ({ title, url, snippet }))
}
