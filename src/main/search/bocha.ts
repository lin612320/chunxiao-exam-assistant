import type { SearchResult } from '../../shared/exam'

type BochaWebPage = {
  name?: string
  title?: string
  url?: string
  snippet?: string
  summary?: string
}

export async function bochaSearch(params: {
  baseUrl: string
  apiKey: string
  query: string
  count: number
}): Promise<SearchResult[]> {
  const endpoint = `${params.baseUrl.replace(/\/+$/, '')}/v1/web-search`
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`
    },
    body: JSON.stringify({ query: params.query, count: params.count })
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`搜索服务返回 ${response.status}：${detail.slice(0, 300)}`)
  }

  const payload = (await response.json()) as {
    code?: number
    msg?: string | null
    data?: { webPages?: { value?: BochaWebPage[] } }
  }

  if (payload.code !== undefined && payload.code !== 200) {
    throw new Error(`搜索服务返回错误 ${payload.code}：${payload.msg ?? '未知错误'}`)
  }

  return (payload.data?.webPages?.value ?? [])
    .map((page) => ({
      title: (page.name ?? page.title ?? '').trim(),
      url: (page.url ?? '').trim(),
      snippet: (page.snippet ?? page.summary ?? '').trim()
    }))
    .filter((item) => item.title !== '' && item.url !== '')
}
