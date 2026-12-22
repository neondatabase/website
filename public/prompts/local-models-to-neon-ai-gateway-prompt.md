I want to set up an AI SDK app that runs local Ollama models in development (a local decision model for triage and a local chat model for tool-calling replies) and switches to Neon AI Gateway in production with one environment variable (`AI_PROVIDER=neon`).

Use this guide and these docs as a reference:
- https://neon.com/guides/local-models-to-neon-ai-gateway
- https://neon.com/docs/ai-gateway/get-started
- https://neon.com/docs/ai-gateway/decisions
- https://neon.com/docs/ai-gateway/authentication
- https://neon.com/docs/ai-gateway/models

Before writing any code:

1. Inspect my existing project (`package.json`, `tsconfig.json`, existing AI SDK or LLM clients, and env files such as `.env` and `.env.local`).

2. Check Node.js (`node -v`, requires Node 22 or later for AI SDK 7), check whether Ollama v0.35.0 or later is installed and running locally (`ollama --version` and `curl -s http://localhost:11434/api/tags`), and check if the Neon CLI is authenticated (`neon me`). If the Neon CLI is not authenticated, run `neon login` and wait for me to complete sign-in before continuing.

3. Ask me only what you need to understand my setup:
   - Am I starting from scratch or adapting an existing AI SDK app?
   - Which local Ollama models do I want to use in development (defaults: `qwen3.5:9b` for chat/tools or `qwen3.5:4b` on 8 GB machines, and `nimble` or `tev1` for decisions)?
   - Which Neon AI Gateway models do I want to use in production (for example `qwen35-122b-a10b`, `gpt-6-1-terra`, or `claude-sonnet-5-5` for chat, and `typesafeai-jev-1-14-0` or `openjev-qwen35-4b` for decisions), and do I already have a Neon project in a supported AI Gateway region (`aws-us-east-2`, `aws-us-east-1`, `aws-eu-central-1`, `aws-ap-southeast-1`) with prepaid credits?

4. Propose a short implementation plan and wait for my confirmation before installing packages or editing files.

Then build:

- A single provider module (`src/model.ts`) that exports `getProvider()`, `getModelInfo()`, `getModel(): LanguageModel`, and `getDecisionModel(): Experimental_DecisionModel`. `getModelInfo()` returns the active provider, `modelId`, and `decisionModelId`, defaulting to `qwen3.5:9b` and `nimble` locally and `qwen35-122b-a10b` and `typesafeai-jev-1-14-0` on the gateway, and reads `OLLAMA_MODEL`, `OLLAMA_DECISION_MODEL`, `NEON_MODEL`, and `NEON_DECISION_MODEL` when set.
  - When `AI_PROVIDER=ollama` (the default), use `createOllama` from `ai-sdk-ollama` with `baseURL: process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434'` (and optional `apiKey` when `OLLAMA_API_KEY` is set), returning `ollama(modelId)` for chat and `ollama.decisionModel(decisionModelId)` for decisions.
  - When `AI_PROVIDER=neon`, call `neon(modelId)` and `neon.decisionModel(decisionModelId)` from `@neon/ai-sdk-provider`, which reads `NEON_AI_GATEWAY_BASE_URL` and `NEON_AI_GATEWAY_TOKEN` from the environment.
- Application code that imports only `getDecisionModel()` and `getModel()` and never branches on `AI_PROVIDER`:
  - Single-pass triage using `experimental_decide` from `ai` with `choice`, `score`, and `boolean` questions.
  - Streaming replies with `streamText` and tool calling gated by the decision model's boolean probability.
- `.env.local` entries with `AI_PROVIDER=ollama` as the local default, plus the Neon AI Gateway variables the CLI writes. If a local model differs from the defaults (for example `qwen3.5:4b` on an 8 GB machine), set `OLLAMA_MODEL` or `OLLAMA_DECISION_MODEL` to match.

Constraints:

- Install `ai@7`, `@neon/ai-sdk-provider`, `ai-sdk-ollama`, and `zod`.
- Load environment variables before any model call, from the file the Neon CLI actually wrote. `init`, `link`, and `env pull` write to `.env` when one exists and to `.env.local` otherwise, so check which file holds `NEON_AI_GATEWAY_TOKEN` instead of assuming `.env.local`. Do not create your own `.env` before running them, because a `.env` you create makes the CLI skip `.env.local`. For a standalone script, use `process.loadEnvFile('<that file>')`; if the project already loads env files (Next.js, `dotenv`, `@neon/env`), use its existing mechanism so you don't override it.
- Validate `AI_PROVIDER` explicitly so invalid values throw a clear error, and call `neon` only inside the `neon` code path. Local Ollama runs must not call the gateway, even when the credential is already in `.env.local`.
- To create and link a new Neon project non-interactively with AI Gateway enabled, use `neon init -y --no-agent-setup --services ai-gateway --org-id <org-id> --project-name <name> --region-id aws-us-east-2` (or pass `--project-id <id>` to reuse an existing project). That writes `NEON_AI_GATEWAY_TOKEN` and `NEON_AI_GATEWAY_BASE_URL` to `.env.local`, or to `.env` when that file already exists. If either is missing from the file you loaded, run `neon env pull --service ai-gateway` and load what it wrote. Then add `AI_PROVIDER=ollama` to that same file.
- Keep the implementation minimal and avoid extra wrapper classes or registries unless needed.

After implementation, show me how to:

- Verify TypeScript with `npx tsc --noEmit`.
- Run the app locally against Ollama (`npm run triage` or my app's script).
- Switch to Neon AI Gateway with `AI_PROVIDER=neon` and test switching models with environment variables (`NEON_MODEL=gpt-6-1-terra NEON_DECISION_MODEL=openjev-qwen35-4b`).

Never print tokens, API keys, or other secrets back to me. If the guide and my repo state disagree, trust the guide and tell me what you changed.
