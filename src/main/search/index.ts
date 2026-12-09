import type { SearchResult, SearchSettings, SearchTestResult } from '../../shared/exam'
import { API_KEY_SECRET, getSecret } from '../secret'
import { bochaSearch } from './bocha'
import { deepseekSearch } from './deepseek'
import { getSearchSettings } from './settings'

export const SEARCH_API_KEY_SECRET = 'search_api_key'

function resolveApiKey(provider: SearchSettings['provider']): string | null {
  const own = getSecret(SEARCH_API_KEY_SECRET)
  if (own) return own
  return provider === 'deepseek' ? getSecret(API_KEY_SECRET) : null
}

export function isSearchEnabled(): boolean {
  const { provider } = getSearchSettings()
  return provider !== 'none' && resolveApiKey(provider) !== null
}

async function runSearch(query: string): Promise<SearchResult[]> {
  const settings = getSearchSettings()
  if (settings.provider === 'none') return []
  const apiKey = resolveApiKey(settings.provider)
  if (!apiKey) return []

  const params = { baseUrl: settings.baseUrl, apiKey, query, count: settings.resultCount }
  return settings.provider === 'deepseek' ? deepseekSearch(params) : bochaSearch(params)
}

export async function testSearch(query: string): Promise<SearchTestResult> {
  const startedAt = Date.now()
  try {
    const results = await runSearch(query)
    return { ok: true, latencyMs: Date.now() - startedAt, results }
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      results: [],
      error: error instanceof Error ? error.message : String(error)
    }
  }
}

export async function collectSources(queries: string[]): Promise<SearchResult[]> {
  if (!isSearchEnabled()) return []

  const sources: SearchResult[] = []
  const seen = new Set<string>()
  let firstError: unknown = null
  let succeeded = 0

  for (const query of queries) {
    try {
      const results = await runSearch(query)
      succeeded++
      for (const item of results) {
        if (seen.has(item.url)) continue
        seen.add(item.url)
        sources.push(item)
      }
    } catch (error) {
      firstError ??= error
    }
  }

  if (succeeded === 0 && firstError) throw firstError
  return sources
}
