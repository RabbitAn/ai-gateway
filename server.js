import fs from 'fs'
import path from 'path'
import Fastify from 'fastify'
import { route, routeStream } from './router/modelRouter.js'

const models = JSON.parse(fs.readFileSync(path.resolve('config/models.json'), 'utf8'))

const app = Fastify()

app.get('/v1/models', async (req, res) => {
  return {
    object: 'list',
    data: Object.entries(models).map(([id, cfg]) => ({
      id,
      object: 'model',
      created: 0,
      owned_by: cfg.provider
    }))
  }
})

app.post('/v1/chat/completions', async (req, res) => {
  const { model, messages, stream, temperature, max_tokens, tools, tool_choice } = req.body

  const t0 = Date.now()
  console.log(`[REQ] model=${model} stream=${!!stream} msgs=${messages?.length} tools=${!!tools?.length}`)

  try {
    if (stream) {
      // Hijack Fastify reply so we fully control the socket for SSE
      res.hijack()
      const raw = res.raw

      raw.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive'
      })

      raw.flushHeaders()

      let modelName = model
      let chunkId = 'chatcmpl-' + t0
      let hasRole = false

      await routeStream(
        { model, messages, temperature, max_tokens, tools, tool_choice },
        (chunk) => {

          if (chunk.done) {
            raw.write(`data: ${JSON.stringify({
              id: chunkId,
              object: 'chat.completion.chunk',
              model: modelName,
              choices: [{ index: 0, delta: {}, finish_reason: 'stop' }]
            })}\n\n`)

            raw.write('data: [DONE]\n\n')
            raw.end()
            return
          }

          if (chunk.id) chunkId = chunk.id
          if (chunk.model) modelName = chunk.model

          if (!hasRole) {
            hasRole = true
            raw.write(`data: ${JSON.stringify({
              id: chunkId,
              object: 'chat.completion.chunk',
              model: modelName,
              choices: [{ index: 0, delta: { role: 'assistant' }, finish_reason: null }]
            })}\n\n`)
          }

          if (chunk.content) {
            raw.write(`data: ${JSON.stringify({
              id: chunkId,
              object: 'chat.completion.chunk',
              model: modelName,
              choices: [{ index: 0, delta: { content: chunk.content }, finish_reason: null }]
            })}\n\n`)
          }

        }
      )

      return
        if (chunk.done) {
          sendSSE({
            id: chunkId,
            object: 'chat.completion.chunk',
            model: modelName,
            choices: [{
              index: 0,
              delta: {},
              finish_reason: 'stop'
            }]
          })
          res.raw.write('data: [DONE]\n\n')
          res.raw.end()
          console.log(`[DONE] model=${modelName} chunks=${chunkCount} time=${Date.now() - t0}ms`)
          return
        }

        if (chunk.id) chunkId = chunk.id
        if (chunk.model) modelName = chunk.model

        if (!hasRole) {
          hasRole = true
          sendSSE({
            id: chunkId,
            object: 'chat.completion.chunk',
            model: modelName,
            choices: [{
              index: 0,
              delta: { role: 'assistant' },
              finish_reason: null
            }]
          })
        }

        if (chunk.content) {
          sendSSE({
            id: chunkId,
            object: 'chat.completion.chunk',
            model: modelName,
            choices: [{
              index: 0,
              delta: { content: chunk.content },
              finish_reason: chunk.finish_reason || null
            }]
          })
        }

    }

    const result = await route(model, messages)
    console.log(`[RES] model=${result.model} time=${Date.now() - t0}ms`)
    return result
  } catch (err) {
    console.error(`[ERR] model=${model} time=${Date.now() - t0}ms ${err.message}`)
    return res.code(500).send({ error: err.message })
  }
})

app.listen({ port: 3000, host: '0.0.0.0' }).then(() => {
  console.log('AI Gateway running on http://localhost:3000')
})
