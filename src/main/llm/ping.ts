import { PingSchema, type ConnectionTestResult } from '../../shared/types'
import { API_KEY_SECRET, getSecret } from '../secret'
import { getLlmSettings } from '../settings'
import { generateStructured } from './structured'

export async function testConnection(): Promise<ConnectionTestResult> {
  const settings = getLlmSettings()
  const apiKey = getSecret(API_KEY_SECRET)
  if (!apiKey) {
    return { ok: false, latencyMs: 0, model: settings.model, error: '尚未配置 API Key' }
  }

  const startedAt = Date.now()
  try {
    const sample = await generateStructured({
      baseUrl: settings.baseUrl,
      apiKey,
      model: settings.model,
      temperature: settings.temperature,
      system: '你是一个连通性测试助手，只需按要求返回 JSON。',
      user: '请返回 JSON：{"status":"ok","echo":"春晓考试助手"}',
      schema: PingSchema,
      maxRetries: 1
    })
    return { ok: true, latencyMs: Date.now() - startedAt, model: settings.model, sample }
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      model: settings.model,
      error: error instanceof Error ? error.message : String(error)
    }
  }
}
