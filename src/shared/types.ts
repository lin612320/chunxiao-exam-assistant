import { z } from 'zod'

export const LlmSettingsSchema = z.object({
  baseUrl: z.url('请输入合法的服务地址'),
  model: z.string().min(1, '模型名称不能为空'),
  temperature: z.number().min(0).max(2)
})

export type LlmSettings = z.infer<typeof LlmSettingsSchema>

export type SettingsView = LlmSettings & { hasApiKey: boolean }

export type ConnectionTestResult = {
  ok: boolean
  latencyMs: number
  model: string
  sample?: unknown
  error?: string
}

export const PingSchema = z.object({
  status: z.literal('ok'),
  echo: z.string()
})

export type UpdateState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'available'; version: string }
  | { status: 'downloading'; percent: number }
  | { status: 'downloaded'; version: string }
  | { status: 'up-to-date'; version: string }
  | { status: 'error'; message: string }
