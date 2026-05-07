import fs from 'fs'
import path from 'path'
import * as openai from '../providers/openai.js'
import * as claude from '../providers/claude.js'

const models = JSON.parse(
  fs.readFileSync(
    path.resolve('config/models.json'),
    'utf8'
  )
)

const fallbackOrder = [
  'gpt53',
  'claude-sonnet',
  'kimi'
]

async function callProvider(config, messages) {
  if (config.provider === 'openai')
    return openai.chat(config, messages)

  if (config.provider === 'claude')
    return claude.chat(config, messages)

  throw new Error('provider not supported')
}

async function callProviderStream(config, opts, onChunk) {
  if (config.provider === 'openai')
    return openai.chatStream(config, opts, onChunk)

  if (config.provider === 'claude')
    return claude.chatStream(config, opts, onChunk)

  throw new Error('provider not supported')
}

export async function route(model, messages) {
  const tryModels = [model, ...fallbackOrder]

  let lastError

  for (const m of tryModels) {
    const config = models[m]
    if (!config) continue

    try {
      return await callProvider(config, messages)
    } catch (err) {
      lastError = err
      console.log('model failed:', m)
    }
  }

  throw lastError
}

export async function routeStream(opts, onChunk) {
  const { model, messages, temperature, max_tokens, tools, tool_choice } = opts
  const tryModels = [model, ...fallbackOrder]

  const tasks = tryModels.map(m => {
    const config = models[m]
    if (!config) return null

    console.log(`[ROUTE-RACE] ${m} → ${config.provider}/${config.model}`)

    return callProviderStream(
      config,
      { model: config.model, messages, temperature, max_tokens, tools, tool_choice },
      onChunk
    )
  }).filter(Boolean)

  return Promise.any(tasks)
}
