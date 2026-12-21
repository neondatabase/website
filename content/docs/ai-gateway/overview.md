---
title: Neon AI Gateway
subtitle: One API for open-weight and foundation models from OpenAI, Google, and more. Built into your Neon project.
summary: >-
  Neon AI Gateway is the LLM gateway built into your Neon project. One
  Neon credential gives you access to models across multiple providers. Standard AI
  SDKs work without code changes. Each branch gets its own gateway endpoint.
enableTableOfContents: true
redirectFrom:
  - /docs/ai/ai-gateway
updatedOn: '2026-12-21T13:58:16.034Z'
layout: wide
hideCopyPage: true
---

<div className="not-prose -mb-4 grid grid-cols-[minmax(0,7fr)_minmax(0,4fr)] items-start gap-16 lg:mb-6 lg:grid-cols-1 lg:gap-10">

<div className="[&>div]:my-0!">
<p className="mt-0 mb-4 max-w-2xl text-base leading-[1.6] tracking-tight text-gray-new-20 [text-wrap:pretty] dark:text-gray-new-80">Add chat, agents, and embeddings to your app through one endpoint and one Neon credential, with models from many providers, scoped to your branch the same way your data is.</p>
<p className="mt-0 mb-6 max-w-2xl text-sm leading-[1.6] tracking-tight text-gray-new-30 [text-wrap:pretty] dark:text-gray-new-70"><strong className="font-medium text-black-pure dark:text-white">Before you start:</strong> AI Gateway needs <a className="underline underline-offset-2 hover:text-green-45" href="/docs/ai-gateway/prepaid-credits">prepaid credits</a> ($5 minimum), which you can buy on any Neon plan, including Free, and a project in AWS US East (Ohio) (<code>aws-us-east-2</code>), AWS US East (N. Virginia) (<code>aws-us-east-1</code>), AWS Europe (Frankfurt) (<code>aws-eu-central-1</code>), or AWS Asia Pacific (Singapore) (<code>aws-ap-southeast-1</code>). Support is expanding toward <a className="underline underline-offset-2 hover:text-green-45" href="/docs/introduction/regions">all regions</a>.</p>
<AgentPrompt title="Set up with your agent" src="/prompts/ai-gateway-landing.md" buttonText="Copy prompt" />
</div>

<img
  src="/docs/ai-gateway/hero-ai-gateway.svg"
  alt="One AI Gateway endpoint for your app reaches many model providers."
  className="not-prose aspect-[364/350] w-full max-w-[320px] object-contain object-top lg:max-w-[420px]"
/>

</div>

## Available models

Browse the full catalog below. Switch between the **Text**, **Image**, **Embeddings**, and **Decisions** tabs, filter by lab or open weights, sort any column, and click a model for a copy-paste quickstart. Chat and image models get AI SDK, Mastra, Python, TypeScript, and cURL; embedding models get Python, TypeScript, and cURL; System One decision models get AI SDK, TypeScript, Python, and cURL. The endpoint each snippet targets is baked into its base URL: `/v1` for chat completions and embeddings, `/openai/v1` for the Responses API (image generation), `/typesafe/v1/systemone` for decisions.

The per-token prices in the catalog are each provider's published list prices. Neon passes them through with no markup. See [Pricing](/docs/ai-gateway/models#pricing).

<AiGatewayModelIndex/>

For full request paths and when to prefer each endpoint, see [Which endpoint to use](/docs/ai-gateway/models#which-endpoint-to-use). For embedding models (dimensions, normalization, and choosing a distance operator), see [Embeddings](/docs/ai-gateway/embeddings). For decision models (question types and answer shapes), see [Decisions](/docs/ai-gateway/decisions).

## Get started

<DetailIconCards>

<a href="/docs/ai-gateway/get-started" description="Get a credential and make your first inference request in minutes." icon="todo">Quickstart</a>

<a href="/docs/ai-gateway/models" description="Endpoints, model IDs, rate limits, pricing, and provider terms." icon="database">Model reference</a>

<a href="/docs/ai-gateway/neon-auto" description="Set the model to neon-auto and the gateway picks the cheapest model that can answer each request." icon="sparkle">Automatic model routing</a>

<a href="/docs/ai-gateway/chat-completions" description="Use the OpenAI-compatible endpoint with most models in the catalog." icon="code">Chat completions</a>

<a href="/docs/ai-gateway/embeddings" description="Turn text into vectors for search with the OpenAI-compatible embeddings endpoint." icon="database">Embeddings</a>

<a href="/docs/ai-gateway/decisions" description="Ask yes/no, choice, and score questions about text and get back probabilities." icon="code">Decisions</a>

<a href="/docs/ai-gateway/recipes/search-grounding" description="Answer with current sources using Gemini Google Search and OpenAI web search." icon="search">Search grounding</a>

<a href="/docs/ai-gateway/recipes/image-generation" description="Generate images with OpenAI Responses and Google Gemini image models." icon="sparkle">Image generation</a>

<a href="/docs/ai-gateway/recipes" description="Browse multi-SDK recipes for tool calling, structured output, fallback, multimodal input, and more." icon="wrench">Recipes</a>

<a href="/docs/ai-gateway/coding-agents" description="Run Claude Code, Codex CLI, OpenCode, and other coding agents with a Neon credential." icon="cli">Coding agents</a>

<a href="/docs/ai-gateway/authentication" description="Understand how Neon credentials work with AI Gateway." icon="lock-landscape">Authentication</a>

<a href="/docs/ai-gateway/data-retention" description="Where models run, and what Databricks and model providers retain." icon="lock-landscape">Data retention</a>

</DetailIconCards>

## Starter templates

Browse working examples at [build-on-neon.vercel.app](https://build-on-neon.vercel.app/). Two templates use AI Gateway:

**`ai-sdk`**: An image-generation agent that routes model calls through AI Gateway, stores results in Neon Object Storage, and writes metadata to Postgres on a Neon Function.

```bash
neon bootstrap --template ai-sdk
```

**`mastra`**: A personal assistant that uses AI Gateway for LLM calls with Postgres-backed memory on a Neon Function.

```bash
neon bootstrap --template mastra
```

## Use AI Gateway with your coding agent

You can also run your coding agent through Neon AI Gateway. Claude Code, Codex CLI, GitHub Copilot CLI, OpenCode, and other coding agents can send their model requests to the gateway with a Neon credential, so you don't need separate provider API keys for them. The [prepaid balance](/docs/ai-gateway/prepaid-credits) belongs to your Neon organization, so your agent's usage and your app's AI usage draw on the same balance when their projects are in the same organization.

Each agent reaches only the models its endpoints serve. Claude Code runs Claude models only, and Codex CLI runs GPT models only. Most other agents can use models from several providers. Each agent gets its own credential, which you can rotate or revoke with the Neon CLI without affecting your app's credentials.

<CompactCards cols="4">

<a href="/guides/claude-code-neon-ai-gateway" title="Claude Code" icon="claude-code"></a>

<a href="/guides/codex-neon-ai-gateway" title="Codex CLI" icon="codex"></a>

<a href="/guides/github-copilot-cli-neon-ai-gateway" title="GitHub Copilot CLI" icon="copilot"></a>

<a href="/guides/opencode-neon-ai-gateway" title="OpenCode" icon="opencode"></a>

<a href="/guides/cline-neon-ai-gateway" title="Cline" icon="cline"></a>

<a href="/guides/kilo-code-neon-ai-gateway" title="Kilo Code" icon="kilo-code"></a>

<a href="/guides/kimi-code-neon-ai-gateway" title="Kimi Code CLI" icon="kimi"></a>

<a href="/guides/pi-neon-ai-gateway" title="Pi" icon="pi"></a>

</CompactCards>

Other agents connect the same way, and the [coding agents page](/docs/ai-gateway/coding-agents) explains which endpoint each kind of agent needs.

<NeedHelp/>
