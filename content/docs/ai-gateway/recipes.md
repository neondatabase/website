---
title: AI Gateway recipes
subtitle: Runnable examples for common AI tasks on AI Gateway
summary: >-
  Copy-paste recipes for building with Neon AI Gateway across the Vercel AI SDK,
  OpenAI SDK (TypeScript and Python), Mastra, Anthropic SDK, Google GenAI SDK,
  TypeSafe SDK, and cURL. Covers tool calling, structured output, search
  grounding, image generation, model fallback, multimodal input, extraction,
  cost controls, and evals.
enableTableOfContents: true
docType: Conceptual
updatedOn: '2026-12-26T21:58:59.320Z'
---

Each recipe covers one task, such as tool calling, structured output, or invoice extraction, and shows the code for it across the Vercel AI SDK, OpenAI SDK (TypeScript and Python), Mastra, provider-native SDKs where useful, and cURL. Every example reads `NEON_AI_GATEWAY_TOKEN` and `NEON_AI_GATEWAY_BASE_URL` from your branch's environment.

## Core patterns

<DetailIconCards>

<a href="/docs/ai-gateway/recipes/tool-calling" description="Give models typed tools and handle multi-step tool loops across providers." icon="wrench">Tool calling</a>

<a href="/docs/ai-gateway/recipes/structured-output" description="Return schema-validated JSON with Zod, Pydantic, and json_schema." icon="code">Structured output</a>

<a href="/docs/ai-gateway/recipes/search-grounding" description="Answer with current sources using Gemini Google Search and OpenAI web search." icon="search">Search grounding</a>

<a href="/docs/ai-gateway/recipes/model-fallback" description="Handle 429 and 503 errors with backoff and cross-provider model fallback." icon="refresh">Model fallback on 429 and 503</a>

<a href="/docs/ai-gateway/recipes/multimodal-input" description="Send images, PDFs, and audio files to multimodal models." icon="cards">Vision, PDF, and audio input</a>

</DetailIconCards>

## Text and image tasks

<DetailIconCards>

<a href="/docs/ai-gateway/recipes/summarize" description="Summarize articles, threads, and long documents with streaming or chunking." icon="research">Summarize text</a>

<a href="/docs/ai-gateway/recipes/classify" description="Label and route text using structured output or System One decision models." icon="filter">Classify text</a>

<a href="/docs/ai-gateway/recipes/translate" description="Translate prose and keyed UI strings while preserving glossaries and variables." icon="globe">Translate text</a>

<a href="/docs/ai-gateway/recipes/image-generation" description="Generate images with OpenAI gpt-image-2 and Google Gemini image models." icon="sparkle">Image generation</a>

<a href="/docs/ai-gateway/recipes/caption" description="Generate accessible alt text and structured tags from images." icon="search">Caption images</a>

</DetailIconCards>

## Full workflows

<DetailIconCards>

<a href="/docs/ai-gateway/recipes/invoice-extraction" description="Extract typed line items from PDF or image invoices and validate the totals." icon="cheque">Invoice and receipt extraction</a>

<a href="/docs/ai-gateway/recipes/audio-transcription" description="Transcribe audio files into structured JSON with Gemini models." icon="audio-jack">Audio transcription</a>

<a href="/docs/ai-gateway/recipes/per-user-cost-rate-limits" description="Track token spend per user in Postgres and enforce rolling rate and budget caps." icon="wallet">Per-user cost and rate limits</a>

<a href="/docs/ai-gateway/recipes/evals" description="Compare models with LLM judges, System One decision models, and Promptfoo." icon="metrics">Evals</a>

</DetailIconCards>

## Proxy patterns

These guides put a proxy on a Neon Function in front of AI Gateway. The proxy keeps the gateway's API paths, so SDKs and coding agents change only their base URL and key. Each guide after the first adds one policy module to the proxy:

<DetailIconCards>

<a href="/guides/ai-gateway-proxy-neon-functions" description="Deploy the proxy, issue proxy keys, and connect SDKs and coding agents." icon="network">API-compatible proxy</a>

<a href="/guides/ai-gateway-proxy-spend-limits" description="Set daily, weekly, and monthly budgets per key, user, team, or branch." icon="wallet">Spend limits</a>

<a href="/guides/ai-gateway-proxy-model-access" description="Allow, deny, and alias models per key and team." icon="filter">Model access</a>

<a href="/guides/ai-gateway-proxy-retries-fallback" description="Retry 429 and 5xx responses and fall back to other models." icon="refresh">Retries and fallback</a>

<a href="/guides/ai-gateway-proxy-byok-failover" description="Fail over to OpenAI, Anthropic, or Google with your own provider keys." icon="split-branch">Provider key fallback</a>

<a href="/guides/ai-gateway-proxy-oidc-session-auth" description="Accept Managed Better Auth sessions and Vercel OIDC tokens instead of stored keys." icon="lock-landscape">OIDC and session tokens</a>

<a href="/guides/ai-gateway-proxy-cost-logs-traces" description="Log tokens and cost per request in Postgres and export OpenTelemetry traces." icon="metrics">Cost logs and traces</a>

<a href="/guides/ai-gateway-proxy-request-archive" description="Keep a copy of each request and response in Object Storage." icon="database">Request archive</a>

<a href="/guides/ai-gateway-proxy-redaction-guardrails" description="Redact personal data, block secrets, and run guardrail checks." icon="privacy">Redaction and guardrails</a>

</DetailIconCards>

## More full-stack AI guides

End-to-end tutorials from Neon Guides that pair AI Gateway with Next.js, Neon Functions, pgvector, and Managed Better Auth:

<DetailIconCards>

<a href="/guides/switch-openai-anthropic-gemini-models-one-base-url" description="Call GPT, Claude, and Gemini through one OpenAI SDK client." icon="zap">Switch providers with one base URL</a>

<a href="/guides/generate-embeddings-store-postgres-pgvector" description="Generate embeddings on AI Gateway and query them with pgvector." icon="database">Embeddings with pgvector</a>

<a href="/guides/nextjs-ai-sdk-chatbot-postgres-chat-history" description="Build a Next.js AI SDK chatbot with persistent Postgres chat history." icon="code">Next.js chatbot with Postgres history</a>

<a href="/guides/jev-content-moderation" description="Build a content moderation pipeline with System One decision models." icon="check">Content moderation with Jev</a>

<a href="/guides/llm-proxy-neon-functions" description="Deploy an authenticated LLM proxy with Managed Better Auth on Neon Functions." icon="lock-landscape">LLM proxy on Neon Functions</a>

<a href="/guides/ai-sdk-neon-data-assistant" description="Build a Slack data assistant that queries a Neon read replica." icon="split-branch">Slack data assistant on read replicas</a>

</DetailIconCards>

<NeedHelp/>
