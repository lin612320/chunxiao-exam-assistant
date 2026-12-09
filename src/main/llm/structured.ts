import { z } from 'zod'
import { chatCompletion, type ChatMessage } from './client'

export type StructuredOptions<T> = {
  baseUrl: string
  apiKey: string
  model: string
  temperature: number
  system: string
  user: string
  schema: z.ZodType<T>
  maxRetries?: number
}

const JSON_INSTRUCTION = '你必须只输出一个 JSON 对象，不要输出 Markdown 代码块、注释或任何额外说明。'

function extractJson(raw: string): unknown {
  const withoutFence = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  const start = withoutFence.indexOf('{')
  const end = withoutFence.lastIndexOf('}')
  if (start === -1 || end < start) throw new Error('输出中未找到 JSON 对象')
  return JSON.parse(withoutFence.slice(start, end + 1))
}

function describeIssues(error: z.ZodError): string {
  return error.issues.map((issue) => `${issue.path.join('.') || '根字段'}: ${issue.message}`).join('；')
}

export async function generateStructured<T>(options: StructuredOptions<T>): Promise<T> {
  const maxRetries = options.maxRetries ?? 2
  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: `${options.system}\n\n${JSON_INSTRUCTION}\n输出必须符合以下 JSON Schema：\n${JSON.stringify(
        z.toJSONSchema(options.schema)
      )}`
    },
    { role: 'user', content: options.user }
  ]

  let lastError = ''
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const raw = await chatCompletion({
      baseUrl: options.baseUrl,
      apiKey: options.apiKey,
      model: options.model,
      temperature: options.temperature,
      messages,
      jsonMode: true
    })

    try {
      const result = options.schema.safeParse(extractJson(raw))
      if (result.success) return result.data
      lastError = describeIssues(result.error)
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
    }

    messages.push({ role: 'assistant', content: raw })
    messages.push({
      role: 'user',
      content: `上一次输出未通过校验：${lastError}\n请修正后重新输出完整的 JSON 对象。`
    })
  }

  throw new Error(`模型未能返回符合结构的结果（已重试 ${maxRetries} 次）：${lastError}`)
}
