import axios from 'axios'
import https from 'https'
import http from 'http'
import { claudeToOpenAI } from '../utils/normalize.js'

const keepAliveAgent = new https.Agent({ keepAlive: true })
const httpAgent = new http.Agent({ keepAlive: true })

function getAgent(url) {
  return url.startsWith('https') ? keepAliveAgent : httpAgent
}

export async function chat(config, messages) {
  const system = messages
    .filter(m => m.role === 'system')
    .map(m => m.content)
    .join('\n')

  const claudeMessages = messages
    .filter(m => m.role !== 'system')
    .map(m => ({
      role: m.role,
      content: [{ type: 'text', text: m.content }]
    }))

  const res = await axios.post(
    config.url,
    {
      model: config.model,
      system,
      messages: claudeMessages,
      max_tokens: 2000
    },
    {
      headers: {
        'x-api-key': config.key,
        'anthropic-version': '2023-06-01'
      },
      httpsAgent: getAgent(config.url),
      httpAgent: getAgent(config.url)
    }
  )

  return claudeToOpenAI(res.data)
}

export async function chatStream(config, opts, onChunk) {
  const { model, messages, temperature, max_tokens } = opts

  const system = messages
    .filter(m => m.role === 'system')
    .map(m => m.content)
    .join('\n')

  const claudeMessages = messages
    .filter(m => m.role !== 'system')
    .map(m => ({
      role: m.role,
      content: [{ type: 'text', text: m.content }]
    }))

  const body = {
    model: model || config.model,
    system,
    messages: claudeMessages,
    max_tokens: max_tokens || 2000,
    stream: true
  }
  if (temperature != null) body.temperature = temperature

  const t0 = Date.now()
  const res = await axios.post(
    config.url,
    body,
    {
      headers: {
        'x-api-key': config.key,
        'anthropic-version': '2023-06-01'
      },
      responseType: 'stream',
      httpsAgent: getAgent(config.url),
      httpAgent: getAgent(config.url)
    }
  )
  console.log(`[UPSTREAM] ${config.url} status=${res.status} ttfb=${Date.now() - t0}ms`)

  let buffer = ''
  let currentEvent = ''

  res.data.on('data', (chunk) => {
    buffer += chunk.toString()

    while (buffer.includes('\n')) {
      const idx = buffer.indexOf('\n')
      const line = buffer.slice(0, idx)
      buffer = buffer.slice(idx + 1)

      if (line.startsWith('event: ')) {
        currentEvent = line.slice(7).trim()
        continue
      }

      if (line.startsWith('data: ')) {
        const payload = line.slice(6)
        try {
          const parsed = JSON.parse(payload)
          if (currentEvent === 'content_block_delta') {
            onChunk({
              content: parsed.delta?.text || '',
              role: null,
              finish_reason: null
            })
          } else if (currentEvent === 'message_stop') {
            onChunk({ done: true })
          }
        } catch { /* skip malformed */ }
      }
    }
  })

  return new Promise((resolve, reject) => {
    res.data.on('end', resolve)
    res.data.on('error', reject)
  })
}
