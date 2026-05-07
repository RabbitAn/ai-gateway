# AI Gateway

A lightweight AI gateway that exposes an OpenAI-compatible API, routing chat requests to multiple AI providers (OpenAI, Claude, etc.) with streaming support and automatic fallback.

## Features

- **OpenAI-Compatible API** — Exposes standard `/v1/chat/completions` and `/v1/models` endpoints, works with any OpenAI client
- **Multi-Provider Support** — Supports OpenAI-compatible endpoints and Anthropic Claude API
- **Streaming (SSE)** — Real-time Server-Sent Events streaming responses
- **Automatic Fallback** — Automatically retries with backup models on failure
- **Concurrent Racing** — Streaming mode races multiple providers concurrently, returns the fastest response

## Quick Start

### Install Dependencies

```bash
npm install
```

### Configure Models

Copy the example config and add your API keys:

```bash
cp config/models.example.json config/models.json
```

Edit `config/models.json` with your models and keys:

```json
{
  "gpt53": {
    "provider": "openai",
    "url": "https://api.openai.com/v1/chat/completions",
    "model": "gpt-4o",
    "key": "sk-your-api-key"
  },
  "claude-sonnet": {
    "provider": "openai",
    "url": "https://your-proxy/v1/chat/completions",
    "model": "claude-sonnet-4-6",
    "key": "your-api-key"
  }
}
```

> The `provider` field determines which provider module to use: `"openai"` or `"claude"`

### Start Server

```bash
npm start
```

The server runs on `http://localhost:3000` by default.

## API Endpoints

### Chat Completions

```
POST /v1/chat/completions
```

Request body follows the OpenAI API format:

```json
{
  "model": "gpt53",
  "messages": [
    { "role": "user", "content": "Hello!" }
  ],
  "stream": false,
  "temperature": 0.7,
  "max_tokens": 4096
}
```

Set `"stream": true` to enable SSE streaming.

### Model List

```
GET /v1/models
```

Returns all configured models.

## Project Structure

```
├── server.js                  # Entry point, Fastify HTTP server
├── config/
│   ├── models.json            # Model config (contains keys, in .gitignore)
│   └── models.example.json    # Config template
├── providers/
│   ├── openai.js              # OpenAI-compatible provider adapter
│   └── claude.js              # Anthropic Claude adapter
├── router/
│   └── modelRouter.js         # Routing and fallback logic
└── utils/
    └── normalize.js           # Response format conversion (Claude → OpenAI)
```

## License

MIT
