# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AI Gateway — a lightweight Fastify-based reverse proxy that exposes an OpenAI-compatible API (`/v1/chat/completions`, `/v1/models`) and routes chat requests to multiple AI providers (OpenAI-compatible proxies, Anthropic Claude). Supports synchronous and streaming (SSE) responses with automatic model fallback.

## Commands

```bash
npm start          # Start the gateway (runs server.js, listens on port 3000)
node server.js     # Equivalent to npm start
```

No build step, no test framework, no linter configured. All dependencies are production-only.

## Architecture

### Request Flow

**Non-streaming:** Client → `server.js` → `modelRouter.route()` tries models sequentially (requested model first, then hardcoded fallback chain `gpt53 → claude-sonnet → kimi`) → provider makes upstream HTTP call → response returned as OpenAI-format JSON.

**Streaming:** Client → `server.js` (hijacks connection for raw SSE) → `modelRouter.routeStream()` races all fallback models concurrently via `Promise.any()` → first successful provider wins → chunks translated to OpenAI SSE format → `[DONE]` sentinel sent.

### Key Files

- **`server.js`** — Entry point. Fastify server with two routes. Reads `config/models.json` at startup. Handles SSE framing for streaming (uses `res.hijack()` for raw socket control).
- **`config/models.json`** — Model routing table. Each key is an alias; values contain `provider`, `url`, `model`, `key`. Determines which provider module handles each model.
- **`router/modelRouter.js`** — Fallback/racing logic. `route()` does sequential fallback; `routeStream()` does concurrent racing with `Promise.any()`.
- **`providers/openai.js`** — OpenAI-compatible provider. Uses axios directly (not the openai SDK). Handles SSE parsing with `[DONE]` sentinel. Uses `max_completion_tokens` for newer models. Supports `tools`/`tool_choice` pass-through.
- **`providers/claude.js`** — Anthropic Claude provider. Converts OpenAI-format messages to/from Claude format. Uses axios directly (not the Anthropic SDK).
- **`utils/normalize.js`** — Response format converters. `claudeToOpenAI()` maps Claude API responses to OpenAI format.

### Provider Selection

Each model in `config/models.json` has a `provider` field (`"openai"` or `"claude"`). The router reads this field to decide which provider module to invoke. Currently all models use `"openai"` provider because they go through an OpenAI-compatible proxy (`yxai.chat`).

### Known Issues

- **Dead code** in `server.js` lines 88-136: unreachable duplicate streaming logic after an early `return`.
- **Unused npm dependencies:** `openai` and `@anthropic-ai/sdk` are declared but never imported — all HTTP calls use axios directly.
- **API keys in plaintext** in `config/models.json` — no `.env` or secrets management.
- **Streaming race condition:** `routeStream()` fires all providers concurrently without cancellation; a slower provider's chunks could leak to the client after a faster one wins.
