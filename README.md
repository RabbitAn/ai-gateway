# AI Gateway

轻量级 AI 网关 — 提供 OpenAI 兼容的 API 接口，将聊天请求路由到多个 AI 服务商（OpenAI、Claude 等），支持流式输出和自动故障转移。

## 功能特性

- **OpenAI 兼容接口** — 暴露标准的 `/v1/chat/completions` 和 `/v1/models` 端点，可直接对接任何 OpenAI 客户端
- **多服务商支持** — 支持 OpenAI 兼容接口和 Anthropic Claude API
- **流式输出 (SSE)** — 支持 Server-Sent Events 实时流式响应
- **自动故障转移** — 请求失败时自动尝试备用模型
- **并发竞速** — 流式模式下同时向多个服务商发起请求，取最快响应

## 快速开始

### 安装依赖

```bash
npm install
```

### 配置模型

复制示例配置并填入你的 API 密钥：

```bash
cp config/models.example.json config/models.json
```

编辑 `config/models.json`，配置你的模型和密钥：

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

> `provider` 字段决定使用哪个 provider 模块：`"openai"` 或 `"claude"`

### 启动服务

```bash
npm start
```

服务默认运行在 `http://localhost:3000`。

## API 接口

### 聊天补全

```
POST /v1/chat/completions
```

请求体遵循 OpenAI API 格式：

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

设置 `"stream": true` 可启用流式输出（SSE）。

### 模型列表

```
GET /v1/models
```

返回所有已配置的模型列表。

## 项目结构

```
├── server.js                  # 入口文件，Fastify HTTP 服务
├── config/
│   ├── models.json            # 模型配置（含密钥，已加入 .gitignore）
│   └── models.example.json    # 配置模板
├── providers/
│   ├── openai.js              # OpenAI 兼容服务商适配器
│   └── claude.js              # Anthropic Claude 适配器
├── router/
│   └── modelRouter.js         # 路由与故障转移逻辑
└── utils/
    └── normalize.js           # 响应格式转换（Claude → OpenAI）
```

## 许可证

MIT
