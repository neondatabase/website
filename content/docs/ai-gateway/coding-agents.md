---
title: Use coding agents with Neon AI Gateway
subtitle: Connect Claude Code, Codex CLI, OpenCode, and other coding agents to AI Gateway with one Neon credential.
summary: >-
  Use Neon AI Gateway as the model provider for coding agents such as Claude
  Code, Codex CLI, and OpenCode. Each agent uses its own Neon credential instead
  of provider API keys, and its usage is billed to your organization's prepaid
  AI Gateway balance. Learn which gateway endpoint an agent needs and how to
  connect it.
enableTableOfContents: true
updatedOn: '2026-12-29T09:30:00.028Z'
---

Coding agents usually need a provider API key or a subscription. [Claude Code](/guides/claude-code-neon-ai-gateway) expects an Anthropic API key or a Claude plan, and the [Codex CLI](/guides/codex-neon-ai-gateway) expects an OpenAI API key or a ChatGPT plan. [Neon AI Gateway](/docs/ai-gateway/overview) can be their model provider instead. Each agent sends its model requests to your branch's gateway endpoint with a Neon credential, and the gateway routes them to Claude, GPT, Gemini, and open-weight models like Kimi and GLM.

With the gateway as the model provider:

- Each agent gets its own credential with the `ai_gateway:invoke` scope. You can rotate or revoke it with the Neon CLI without affecting your other agents or your apps.
- Usage is billed to your organization's [prepaid AI Gateway balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. Agents and apps in the same organization draw on the same balance.
- Agents that accept several providers can switch between Claude, GPT, Gemini, and open-weight models without another API key.

## Supported agents

Each guide creates a credential for the agent, points the agent at your branch's gateway, and checks the connection. The guides share the same prerequisites: the agent installed, a Neon account with prepaid credits, and the [Neon CLI](/docs/cli/install). You can buy credits on any plan, including Free. Your project must be in a [supported region](/docs/ai-gateway/get-started#get-access).

<DetailIconCards cols={3}>

<a href="/guides/agent-zero-neon-ai-gateway" description="Self-hosted agent that runs code in its own container, with gateway models for chat, utility tasks, and memory embeddings." icon="agent-zero">Agent Zero</a>

<a href="/guides/aichat-neon-ai-gateway" description="All-in-one LLM CLI with a REPL, roles, RAG, and function calls, with gateway clients in config.yaml." icon="aichat">aichat</a>

<a href="/guides/aider-neon-ai-gateway" description="Open-source pair programmer that edits and commits files in your git repository." icon="aider">Aider</a>

<a href="/guides/android-studio-neon-ai-gateway" description="Google's Android IDE, with Agent mode on the gateway through a third-party model provider." icon="android-studio">Android Studio</a>

<a href="/guides/avante-nvim-neon-ai-gateway" description="AI sidebar and inline edits for Neovim, with gateway providers for Claude, GPT, and Chat Completions models in the lazy.nvim spec." icon="avante-nvim">avante.nvim</a>

<a href="/guides/bolt-diy-neon-ai-gateway" description="Self-hosted AI app builder, with OpenAI-like and Anthropic providers pointed at the gateway in its .env file." icon="bolt-diy">bolt.diy</a>

<a href="/guides/claude-code-neon-ai-gateway" description="Anthropic's coding agent, without an Anthropic API key or a Claude plan." icon="claude-code">Claude Code</a>

<a href="/guides/claude-desktop-neon-ai-gateway" description="Anthropic's desktop app with Third-Party Inference, running Chat and the Code tab on gateway Claude models." icon="claude">Claude Desktop</a>

<a href="/guides/cline-neon-ai-gateway" description="Open-source coding agent for VS Code and the terminal, with a Neon provider in VS Code." icon="cline">Cline</a>

<a href="/guides/codecompanion-nvim-neon-ai-gateway" description="Neovim plugin for chat, inline edits, and agent workflows, with adapters for every gateway endpoint." icon="codecompanion">CodeCompanion.nvim</a>

<a href="/guides/codex-neon-ai-gateway" description="OpenAI's terminal coding agent, without an OpenAI API key or a ChatGPT plan." icon="codex">Codex CLI</a>

<a href="/guides/command-code-neon-ai-gateway" description="Terminal coding agent that adds the gateway as a bring your own key provider." icon="command-code">Command Code</a>

<a href="/guides/continue-neon-ai-gateway" description="Continue's open-source coding agent for the terminal, started with cn." icon="continue">Continue CLI</a>

<a href="/guides/crush-neon-ai-gateway" description="Charm's open-source terminal coding agent, with the gateway as providers in crushrc." icon="crush">Crush</a>

<a href="/guides/deep-agents-cli-neon-ai-gateway" description="LangChain's terminal coding agent, built on the Deep Agents SDK and started with dcode." icon="langchain">Deep Agents Code</a>

<a href="/guides/deepseek-harness-neon-ai-gateway" description="DeepSeek's open-source agent harness, with a Web UI and a headless mode started with dsh." icon="deepseek">DeepSeek Harness</a>

<a href="/guides/dyad-neon-ai-gateway" description="Local open-source app builder, with a custom gateway provider for Chat Completions models and GPT through Responses." icon="dyad">Dyad</a>

<a href="/guides/fabric-neon-ai-gateway" description="Daniel Miessler's prompt-pattern CLI, with the Anthropic, OpenAI, and LM Studio vendors pointed at the gateway." icon="fabric">Fabric</a>

<a href="/guides/factory-droid-neon-ai-gateway" description="Factory's coding agent, run headless with droid exec and custom models." icon="factory-droid">Factory Droid</a>

<a href="/guides/fast-agent-neon-ai-gateway" description="Open-source agent framework and CLI built around MCP, with a provider for each gateway endpoint." icon="fast-agent">fast-agent</a>

<a href="/guides/forgecode-neon-ai-gateway" description="Open-source terminal coding agent, started with forge." icon="forgecode">ForgeCode</a>

<a href="/guides/fx-neon-ai-gateway" description="Terminal coding agent with a custom connection for each gateway endpoint." icon="fx">fx</a>

<a href="/guides/gemini-cli-neon-ai-gateway" description="Google's terminal coding agent on the gateway's Gemini endpoint, without a Google sign-in." icon="geminicli">Gemini CLI</a>

<a href="/guides/github-copilot-cli-neon-ai-gateway" description="GitHub's terminal coding agent in bring your own key mode, without a GitHub sign-in." icon="copilot">GitHub Copilot CLI</a>

<a href="/guides/goose-neon-ai-gateway" description="Open-source agent for the terminal and desktop, with the gateway as custom providers." icon="goose">Goose</a>

<a href="/guides/gpt-researcher-neon-ai-gateway" description="Open-source research agent that writes cited reports, with gateway models for each role and reports saved to Postgres on Neon." icon="gpt-researcher">GPT Researcher</a>

<a href="/guides/gptme-neon-ai-gateway" description="Open-source terminal agent, with the gateway as a custom provider in config.toml." icon="gptme">gptme</a>

<a href="/guides/grok-build-neon-ai-gateway" description="xAI's terminal coding agent, with the gateway in its model entries." icon="grok">Grok Build TUI</a>

<a href="/guides/hermes-agent-neon-ai-gateway" description="Nous Research's agent, with the gateway as custom providers and a fallback model." icon="hermes-agent">Hermes Agent</a>

<a href="/guides/junie-neon-ai-gateway" description="JetBrains' terminal coding agent, with the gateway in custom model profiles." icon="junie">Junie CLI</a>

<a href="/guides/kilo-code-neon-ai-gateway" description="Open-source coding agent for the terminal and VS Code, with a built-in neon provider." icon="kilo-code">Kilo Code</a>

<a href="/guides/kimchi-neon-ai-gateway" description="Open-source terminal coding agent with custom providers in models.json, with no Kimchi account." icon="kimchi">Kimchi</a>

<a href="/guides/kimi-code-neon-ai-gateway" description="Moonshot AI's terminal coding agent, started with kimi." icon="kimi">Kimi Code CLI</a>

<a href="/guides/letta-code-neon-ai-gateway" description="Terminal coding agent with memory that persists across sessions, connected through a provider mod." icon="letta">Letta Code</a>

<a href="/guides/llm-cli-neon-ai-gateway" description="Simon Willison's command-line tool for prompts, chat, tools, and schemas, with gateway models in extra-openai-models.yaml." icon="llm-cli">llm CLI</a>

<a href="/guides/marimo-neon-ai-gateway" description="Reactive Python notebook whose AI chat, cell generation, and completion use gateway models set in marimo.toml." icon="marimo">marimo</a>

<a href="/guides/mistral-vibe-neon-ai-gateway" description="Mistral AI's open-source terminal coding agent, started with vibe." icon="mistral">Mistral Vibe</a>

<a href="/guides/nanobot-neon-ai-gateway" description="Self-hosted personal AI assistant with tools and memory, started with nanobot." icon="nanobot">nanobot</a>

<a href="/guides/omp-neon-ai-gateway" description="Open-source fork of Pi, with the gateway as a custom provider in models.yml." icon="omp">omp</a>

<a href="/guides/open-interpreter-neon-ai-gateway" description="Terminal coding agent forked from Codex, with a harness for each model family." icon="open-interpreter">Open Interpreter</a>

<a href="/guides/opencode-neon-ai-gateway" description="Open-source terminal coding agent with a built-in neon provider, for V2 and V1." icon="opencode">OpenCode</a>

<a href="/guides/openhands-neon-ai-gateway" description="Open-source coding agent with a local GUI, a CLI, and a headless mode." icon="openhands">OpenHands</a>

<a href="/guides/openmanus-neon-ai-gateway" description="Open-source general agent with Python, browser, and MCP tools, with gateway models in config.toml." icon="openmanus">OpenManus</a>

<a href="/guides/openwork-neon-ai-gateway" description="Open-source desktop agent built on OpenCode, with gateway providers for Chat Completions and Responses in opencode.jsonc." icon="openwork">OpenWork</a>

<a href="/guides/pi-neon-ai-gateway" description="Open-source terminal coding agent, with the gateway added as a custom provider." icon="pi">Pi</a>

<a href="/guides/poolside-neon-ai-gateway" description="Poolside's terminal coding agent in standalone mode, with gateway models and no Poolside account." icon="poolside">Poolside</a>

<a href="/guides/proxyai-neon-ai-gateway" description="JetBrains IDE plugin, formerly CodeGPT, with Chat and Agent tabs on a Custom OpenAI provider." icon="proxyai">ProxyAI</a>

<a href="/guides/qoder-cli-neon-ai-gateway" description="Qoder's terminal coding agent, with gateway models added as custom models after a Qoder sign-in." icon="qoder">Qoder CLI</a>

<a href="/guides/qwen-code-neon-ai-gateway" description="Qwen's terminal coding agent, with Anthropic, OpenAI, and Gemini providers." icon="qwen">Qwen Code</a>

<a href="/guides/stakpak-neon-ai-gateway" description="Open-source terminal agent for DevOps work, with Claude on Anthropic Messages and other models on Chat Completions." icon="stakpak">Stakpak</a>

<a href="/guides/strix-neon-ai-gateway" description="Open-source security testing agent that scans apps you own, with its sandboxed tools driven by gateway models." icon="strix">Strix</a>

<a href="/guides/t3-code-neon-ai-gateway" description="App that runs Codex and Claude Code on your machine, with each agent pointed at the gateway." icon="t3code">T3 Code</a>

<a href="/guides/wave-terminal-neon-ai-gateway" description="Open-source terminal with Wave AI, with BYOK modes in waveai.json for Claude, GPT on Responses, and Chat Completions models." icon="wave-terminal">Wave Terminal</a>

<a href="/guides/zcode-neon-ai-gateway" description="Z.ai's desktop agent app, with the gateway as custom providers for GLM, Kimi, Grok, and GPT." icon="zai">ZCode</a>

<a href="/guides/zed-neon-ai-gateway" description="Code editor whose Agent Panel uses the gateway through its LLM providers." icon="zed">Zed</a>

</DetailIconCards>

## Endpoints and base URLs

Each branch serves four model APIs. An agent's base URL is your branch's gateway URL with the endpoint's path at the end:

| Endpoint                                                  | Path         | Models                                                                       |
| --------------------------------------------------------- | ------------ | ---------------------------------------------------------------------------- |
| [Chat Completions](/docs/ai-gateway/chat-completions)     | `/v1`        | Most models in the catalog, including Claude, Gemini, and open-weight models |
| [OpenAI Responses](/docs/ai-gateway/openai-responses)     | `/openai/v1` | GPT models, including some that work only on this endpoint                   |
| [Anthropic Messages](/docs/ai-gateway/anthropic-messages) | `/anthropic` | Claude models, with prompt caching and extended thinking                     |
| [Gemini](/docs/ai-gateway/gemini)                         | `/gemini`    | Gemini models, on the Gemini API                                             |

Some agents expect `/anthropic/v1` for Anthropic Messages, and each guide gives the exact value for its agent.

An agent that speaks one API can only use the models on that endpoint, so Claude Code runs only Claude models and the Codex CLI runs only GPT models. Agents that accept several providers, like [GitHub Copilot CLI](/guides/github-copilot-cli-neon-ai-gateway) and [Pi](/guides/pi-neon-ai-gateway), can send Claude to Anthropic Messages, GPT to OpenAI Responses, and the other models to Chat Completions. [OpenCode](/guides/opencode-neon-ai-gateway) and [Kilo Code](/guides/kilo-code-neon-ai-gateway) have a built-in `neon` provider that picks the endpoint for each model, so you only set the gateway URL and the token.

## Manual setup for other agents

An agent that accepts a custom base URL and API key for one of these APIs can use the gateway too. Create a credential named after the agent. The command prints the token as `api_token`:

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name <agent>
```

Run `neon status` to get your project and branch IDs, then look up the branch's gateway URL:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

Set the agent's base URL to the `base_url` from the response, followed by the path for the API the agent speaks, and set its API key to the token.

## Hosted agent platforms

These guides run Claude Code, Codex, OpenCode, and other agents on hosted machines and sandboxes, with AI Gateway as the model provider:

<DetailIconCards>

<a href="/guides/agent37-coding-agents-neon-ai-gateway" description="Create Claude Code, Codex, and OpenCode agents from a Next.js app, each with its own gateway credential." icon="agent37">Coding agents on Agent37</a>

<a href="/guides/boxd-coding-agents-neon-ai-gateway" description="Run Claude Code, Codex, and OpenCode on boxd machines that hold only a placeholder for the gateway token." icon="boxd">Coding agents on boxd</a>

<a href="/guides/jog-coding-agents-neon-ai-gateway" description="Review pull requests with Claude Code, Codex, and OpenCode on Jog runners, with one gateway credential." icon="jog">Coding agents on Jog</a>

<a href="/guides/upstash-box-neon-ai-gateway" description="Turn a GitHub issue into a pull request with OpenCode in a disposable sandbox." icon="upstash">OpenCode in Upstash Box</a>

<a href="/guides/mastra-upstash-box-neon" description="Answer Slack questions with a Mastra agent whose tools run in a fresh sandbox, with a Neon branch for each session." icon="mastra">Mastra agent with Upstash Box</a>

<a href="/guides/instabox-computer-use-agent" description="Drive a Linux desktop with a vision model and record every step in Lakebase Postgres and Object Storage." icon="instabox">Computer-use agent on InstaBox</a>

</DetailIconCards>

## Chat apps

These guides connect chat interfaces to the gateway, each with its own credential:

<DetailIconCards>

<a href="/guides/aionui-neon-ai-gateway" description="Open-source desktop cowork app with built-in agents, MCP tools, and scheduled tasks on gateway models." icon="aionui">AionUi</a>

<a href="/guides/anythingllm-neon-ai-gateway" description="Chat and document search app in Docker, with gateway models, MCP tools, and Neon Postgres as its vector store." icon="anythingllm">AnythingLLM</a>

<a href="/guides/cherry-studio-neon-ai-gateway" description="Desktop chat client with a custom provider for Claude, GPT, and other models, each on its own API protocol." icon="cherry-studio">Cherry Studio</a>

<a href="/guides/chatbox-neon-ai-gateway" description="Desktop chat client, with the gateway as a custom provider for Claude, GPT, and other models." icon="chatbox">Chatbox</a>

<a href="/guides/jan-neon-ai-gateway" description="Open-source desktop chat app, with the gateway as a custom provider and MCP tools." icon="jan">Jan</a>

<a href="/guides/librechat-neon-ai-gateway" description="Self-hosted chat app in Docker, with gateway models, agents with MCP tools, and file search on gateway embeddings." icon="librechat">LibreChat</a>

<a href="/guides/lobehub-neon-ai-gateway" description="Self-hosted chat and agent platform in Docker, with Neon Postgres and gateway models on two providers." icon="lobehub">LobeHub</a>

<a href="/guides/nextchat-neon-ai-gateway" description="Self-hosted chat web app, with the gateway set through server env vars, an access code, and MCP tools." icon="nextchat">NextChat</a>

<a href="/guides/open-notebook-neon-ai-gateway" description="Self-hosted research notebook with cited chat and transformations, with gateway providers for Claude, Chat Completions models, and embeddings." icon="open-notebook">Open Notebook</a>

<a href="/guides/open-webui-neon-ai-gateway" description="Self-hosted chat interface, with gateway models, native tool calls, and embeddings for RAG." icon="open-webui">Open WebUI</a>

<a href="/guides/sillytavern-neon-ai-gateway" description="Self-hosted chat and roleplay front end, with the gateway as a Custom OpenAI-compatible source and a Claude reverse proxy." icon="sillytavern">SillyTavern</a>

<a href="/guides/perplexica-neon-ai-gateway" description="Self-hosted AI search engine, formerly Perplexica, with a gateway connection for chat models and embeddings." icon="perplexica">Vane</a>

</DetailIconCards>

## Agent benchmarks

Run benchmark tasks with coding agents that use the gateway as their model provider:

<DetailIconCards>

<a href="/guides/harbor-neon-ai-gateway" description="Run benchmark tasks with Claude Code and Codex in sandboxes, on gateway models." icon="harbor">Harbor</a>

<a href="/guides/mini-swe-agent-neon-ai-gateway" description="Minimal software engineering agent that runs bash commands, used for SWE-bench runs on gateway models." icon="mini-swe-agent">mini-swe-agent</a>

</DetailIconCards>

## Agent frameworks

Build your own agents with a framework that sends its model requests to the gateway:

<DetailIconCards>

<a href="/guides/browser-use-neon-ai-gateway" description="Python library for browser agents that control Chromium, with gateway models for each endpoint and run history in Postgres on Neon." icon="browser-use">Browser Use</a>

<a href="/guides/claude-agent-sdk-neon-ai-gateway" description="Anthropic's Python and TypeScript SDK for agents built on the Claude Code harness, with sessions in Lakebase Postgres." icon="claude">Claude Agent SDK</a>

<a href="/guides/cognee-neon-ai-gateway" description="Memory and knowledge graph engine for agents, with gateway models for extraction and embeddings, and relational and pgvector storage on Postgres on Neon." icon="cognee">Cognee</a>

<a href="/guides/crawl4ai-neon-ai-gateway" description="Open-source crawler that turns pages into clean Markdown, with LLM extraction and schema generation on gateway models." icon="crawl4ai">Crawl4AI</a>

<a href="/guides/crewai-neon-ai-gateway" description="Python framework for crews of agents, with Claude, GPT, and other models plus knowledge embeddings." icon="crewai">CrewAI</a>

<a href="/guides/dify-neon-ai-gateway" description="Self-hosted LLM app platform for chatbots, agents, workflows, and knowledge bases, with its database on Postgres on Neon." icon="dify">Dify</a>

<a href="/guides/dspy-neon-ai-gateway" description="Python framework for programming language models with signatures, ReAct agents, and optimizers on gateway models." icon="dspy">DSPy</a>

<a href="/guides/eve-neon-ai-gateway" description="Filesystem-first TypeScript framework for durable agents, using the Neon AI SDK provider, with approvals, subagents, skills, and evals." icon="eve">eve</a>

<a href="/guides/flue-neon-ai-gateway" description="TypeScript agent framework built on Pi, with sandboxes, MCP tools, subagents, and conversations stored in Lakebase Postgres." icon="flue">Flue</a>

<a href="/guides/genkit-neon-ai-gateway" description="Google's open source TypeScript framework, with flows, Dotprompt files, the Developer UI, and a pgvector retriever on Neon." icon="genkit">Genkit</a>

<a href="/guides/google-adk-neon-ai-gateway" description="Google's Python agent framework, with Gemini, Claude, GPT, and other models, and sessions in Lakebase Postgres." icon="google-adk">Google ADK</a>

<a href="/guides/graphrag-neon-ai-gateway" description="Microsoft's graph-based RAG indexer and query engine, with gateway chat and embedding models in settings.yaml." icon="graphrag">GraphRAG</a>

<a href="/guides/haystack-neon-ai-gateway" description="deepset's Python framework for agents and pipelines, with gateway generators, embedders, and a pgvector store on Neon." icon="haystack">Haystack</a>

<a href="/guides/instructor-neon-ai-gateway" description="Python library for structured outputs from Pydantic models, with validation retries, streaming partials, and rows in Lakebase Postgres." icon="instructor">Instructor</a>

<a href="/guides/langchain-neon-ai-gateway" description="Python and TypeScript framework for agents, with checkpoints and pgvector embeddings in Lakebase Postgres." icon="langchain">LangChain</a>

<a href="/guides/langflow-neon-ai-gateway" description="Visual builder for flows, agents, and RAG, with OpenAI, Anthropic, and Embedding Model components on the gateway and PGVector on Postgres on Neon." icon="langflow">Langflow</a>

<a href="/guides/langfuse-neon-ai-gateway" description="Open source LLM tracing for Python and TypeScript agents, self-hosted with its Postgres database on Neon." icon="langfuse">Langfuse</a>

<a href="/guides/lightrag-neon-ai-gateway" description="Graph-based RAG library and server, with gateway models for extraction, queries, and embeddings, and its KV, vector, and doc status storage on Postgres on Neon." icon="lightrag">LightRAG</a>

<a href="/guides/litellm-neon-ai-gateway" description="Python SDK and proxy that call every gateway endpoint, with proxy virtual keys stored in Lakebase Postgres." icon="litellm">LiteLLM</a>

<a href="/guides/llamaindex-neon-ai-gateway" description="Python framework for agents and RAG, with gateway models and embeddings stored in Neon pgvector." icon="llamaindex">LlamaIndex</a>

<a href="/guides/mem0-neon-ai-gateway" description="Memory layer for agents, with gateway models for fact extraction and embeddings, and the pgvector store on Postgres on Neon." icon="mem0">Mem0</a>

<a href="/guides/microsoft-agent-framework-neon-ai-gateway" description="Microsoft's Python agent framework, with clients for every gateway endpoint, workflows, MCP tools, DevUI, and RAG on Neon pgvector." icon="microsoft-agent-framework">Microsoft Agent Framework</a>

<a href="/guides/mlflow-neon-ai-gateway" description="Open-source tracing and evaluation, with OpenAI and Anthropic SDK autologging and LLM judges on gateway models." icon="mlflow">MLflow</a>

<a href="/guides/openai-agents-sdk-neon-ai-gateway" description="OpenAI's Python and TypeScript SDK for agents with tools, handoffs, and guardrails, with sessions in Lakebase Postgres." icon="openai">OpenAI Agents SDK</a>

<a href="/guides/promptfoo-neon-ai-gateway" description="Open source eval CLI that compares gateway models side by side, with model-graded and embedding assertions." icon="promptfoo">Promptfoo</a>

<a href="/guides/pydantic-ai-neon-ai-gateway" description="Python agent framework with typed outputs and dependencies, gateway embeddings, and message history in Lakebase Postgres." icon="pydantic-ai">Pydantic AI</a>

<a href="/guides/ragflow-neon-ai-gateway" description="Open-source RAG engine with knowledge bases and cited chat, with gateway providers for embeddings, Claude, and Chat Completions models." icon="ragflow">RAGFlow</a>

<a href="/guides/semantic-kernel-neon-ai-gateway" description="Microsoft's SDK for agents and plugins in Python and .NET, with connectors for each gateway endpoint and a pgvector store on Neon." icon="semantic-kernel">Semantic Kernel</a>

<a href="/guides/smolagents-neon-ai-gateway" description="Hugging Face's Python agent library, with code-writing agents, tool-calling agents, and a Gradio UI." icon="huggingface">smolagents</a>

<a href="/guides/spring-ai-neon-ai-gateway" description="Java framework for Spring Boot apps, with ChatClient, tools, MCP, session memory, and pgvector RAG in Lakebase Postgres." icon="spring-ai">Spring AI</a>

<a href="/guides/strands-agents-neon-ai-gateway" description="Python SDK for model-driven agents, with model classes for every gateway endpoint, MCP tools, and multi-agent swarms." icon="strands">Strands Agents</a>

</DetailIconCards>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an Anthropic or OpenAI account?">
No. The agent authenticates to the gateway with a Neon credential, and the gateway bills your prepaid AI Gateway balance. Claude Code doesn't need a Claude subscription, and the Codex CLI doesn't need a ChatGPT plan. GitHub Copilot CLI's bring your own key (BYOK) mode works without a GitHub sign-in.
</FaqItem>

<FaqItem question="Can my coding agent and my app share a credential?">
They can, but a separate credential for each agent lets you revoke one without breaking the others. Credentials for projects in the same organization draw on the same prepaid balance.
</FaqItem>

<FaqItem question="Does the gateway run my agent's commands?">
No. When a model asks for a tool, such as a shell command or a file edit, the agent runs it on your machine. The agent then sends the output to the model in its next request, so the gateway only receives model requests.
</FaqItem>

</Faq>

<NeedHelp/>
