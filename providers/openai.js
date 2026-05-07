import axios from 'axios'
import https from 'https'
import http from 'http'

const keepAliveAgent = new https.Agent({ keepAlive: true })
const httpAgent = new http.Agent({ keepAlive: true })

function getAgent(url) {
  return url.startsWith('https') ? keepAliveAgent : httpAgent
}

export async function chat(config, messages) {
  const res = await axios.post(
    config.url,
    {
      model: config.model,
      messages
    },
    {
      headers: {
        Authorization: `Bearer ${config.key}`
      },
      httpsAgent: getAgent(config.url),
      httpAgent: getAgent(config.url)
    }
  )

  return res.data
}

export async function chatStream(config, opts, onChunk) {
  const { model, messages, temperature, max_tokens, tools, tool_choice } = opts

  const body = {
    model: model || config.model,
    messages,
    stream: true
  }
  if (temperature != null) body.temperature = temperature

  // OpenAI new models (gpt-4.1 / gpt-5.x etc.) use max_completion_tokens instead of max_tokens
  if (max_tokens != null) {
    body.max_completion_tokens = max_tokens
  }

  if (tools) body.tools = tools
  if (tool_choice) body.tool_choice = tool_choice

  const t0 = Date.now()
  const res = await axios.post(
    config.url,
    body,
    {
      headers: {
        Authorization: `Bearer ${config.key}`
      },
      responseType: 'stream',
      httpsAgent: getAgent(config.url),
      httpAgent: getAgent(config.url)
    }
  )
  console.log(`[UPSTREAM] ${config.url} status=${res.status} ttfb=${Date.now() - t0}ms`)

  let buffer = ''

  res.data.on('data', (chunk) => {
    buffer += chunk.toString()
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''

    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed || !trimmed.startsWith('data:')) continue

      const payload = trimmed.slice(5).trim()
      if (payload === '[DONE]') {
        onChunk({ done: true })
        return
      }

      try {
        const parsed = JSON.parse(payload)
        const delta = parsed.choices?.[0]?.delta
        const finish = parsed.choices?.[0]?.finish_reason
        onChunk({
          id: parsed.id,
          model: parsed.model,
          content: delta?.content || '',
          role: delta?.role,
          finish_reason: finish || null
        })
      } catch {}
    }
  })

  return new Promise((resolve, reject) => {
    res.data.on('end', resolve)
    res.data.on('error', reject)
  })
}
