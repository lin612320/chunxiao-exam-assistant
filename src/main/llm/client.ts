export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string }

export type ChatOptions = {
  baseUrl: string
  apiKey: string
  model: string
  temperature: number
  messages: ChatMessage[]
  jsonMode?: boolean
}

export async function chatCompletion(options: ChatOptions): Promise<string> {
  const endpoint = `${options.baseUrl.replace(/\/+$/, '')}/chat/completions`
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${options.apiKey}`
    },
    body: JSON.stringify({
      model: options.model,
      temperature: options.temperature,
      messages: options.messages,
      ...(options.jsonMode ? { response_format: { type: 'json_object' } } : {})
    })
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`模型服务返回 ${response.status}：${detail.slice(0, 300)}`)
  }

  const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> }
  const content = payload.choices?.[0]?.message?.content
  if (!content) throw new Error('模型服务返回内容为空')
  return content
}
