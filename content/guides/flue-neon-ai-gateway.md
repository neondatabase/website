---
title: Use Flue with Neon AI Gateway
subtitle: Register Neon AI Gateway as a Flue provider with Anthropic, Responses, Gemini, and Chat Completions endpoints, and run Claude, GPT, Gemini, Kimi, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T04:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Flue](https://flueframework.com/) is an agent framework from the Astro team. You write an agent as a TypeScript function, declare its model with `useModel()`, and add tools, sandboxes, subagents, and MCP servers with hooks. Flue builds on Pi, a provider library, so each model that you name goes to the endpoint that its provider defines.

Flue doesn't have a fixed gateway setting. You register a provider with `setProvider()`, and each model in that provider carries its own base URL and API type. This guide registers Neon AI Gateway as one provider named `neon`. Its models use [Anthropic Messages](/docs/ai-gateway/anthropic-messages) at `/anthropic`, [OpenAI Responses](/docs/ai-gateway/openai-responses) at `/openai/v1`, [Gemini](/docs/ai-gateway/gemini) at `/gemini/v1beta`, and [Chat Completions](/docs/ai-gateway/chat-completions) at `/v1`.

One Neon credential covers all four endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to read the gateway URL and token from a `.env` file, register the gateway as a provider, and run an agent. You'll also give the agent tools, stream its replies, run a subagent on another model, connect MCP tools, store conversations in Lakebase Postgres, and serve the agent over HTTP.

## Demo

The tabs below show Flue 2.3.1 running through the gateway on Linux.

<Tabs labels={["Session", "Models", "Streaming", "Tools"]}>

<TabItem>

**Session** shows Flue running the Assistant agent, writing `primes.mjs`, running it with `node`, and reporting the output.

![Flue creating and running primes.mjs on Claude Sonnet 5.5 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/flue-neon-ai-gateway/flue-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the usage observer printing one line per model turn. The main agent runs Claude Sonnet 5.5, and the summarizer subagent runs Kimi K3 through Chat Completions.

![Flue usage log showing Claude Sonnet 5.5 and Kimi K3 turns through Neon AI Gateway](https://cdn.neonapi.io/public/guides/flue-neon-ai-gateway/flue-neon-ai-gateway-models.png)

</TabItem>

<TabItem>

**Streaming** shows a client that prints the reply as the gateway streams it back, one line at a time.

![Flue streaming client printing a count from 1 to 12 through Neon AI Gateway](https://cdn.neonapi.io/public/guides/flue-neon-ai-gateway/flue-neon-ai-gateway-stream.png)

</TabItem>

<TabItem>

**Tools** shows the agent calling the `is_prime` tool from a local MCP server twice, then answering from the results.

![Flue agent calling MCP tools to check two numbers for primality through Neon AI Gateway](https://cdn.neonapi.io/public/guides/flue-neon-ai-gateway/flue-neon-ai-gateway-tools.png)

</TabItem>

</Tabs>

## How Flue uses the gateway

Flue sends each model request with its tool definitions to the endpoint of the model's provider. When the model asks for a tool, Flue runs it on your machine and sends the result in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/flue-neon-ai-gateway/flue-neon-ai-gateway-flow.svg" title="Flue on your machine reads the gateway URL and token from a .env file. It sends Claude models to the branch's /anthropic endpoint, GPT models to /openai/v1/responses, Gemini models to /gemini/v1beta, and Kimi and the other models to /v1/chat/completions. The gateway streams each reply back. When the reply asks for a tool, such as a shell command or a custom function, Flue runs it on your machine and sends the output in the next request." />

## Prerequisites

- [Node.js](https://nodejs.org/) 22.19 or later, with npm, as the [Flue getting started guide](https://flueframework.com/docs/guide/getting-started/) requires
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir flue-neon && cd flue-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name flue --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. If you want to use an existing project, run `neon link` without flags and choose it.

## Get the gateway URL

Each branch has its own gateway host. The Neon CLI can write that host to a `.env` file for you. The command below writes only the base URL, and `chmod` makes the file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

Run `awk -F= '{print $1}' .env` to list the variable names in the file without printing the values.

## Create a credential for Flue

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). The command below creates a credential named `flue` and appends its token to `.env` without printing it:

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name flue -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

A separate credential for Flue lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Install Flue

Install the runtime, the CLI, and the Pi provider library that the provider in the next step imports. Flue runs as an ES module, so the commands also set `"type": "module"` in `package.json`:

```bash filename="Terminal"
npm init -y
npm pkg set type=module
npm install @flue/runtime @flue/cli @earendil-works/pi-ai
mkdir -p src/agents workspace
```

The `workspace` folder is where the agent's shell and file tools work.

## Add the gateway as a provider

A provider is a set of models with an endpoint and a credential. This file registers one provider named `neon` with four example models, one for each endpoint. The `api` map tells Flue how to talk to each endpoint, and each model's `baseUrl` points at its endpoint. The file reads both variables from the environment. The agent imports it, so the registration runs before the agent does.

```ts filename="src/neon.ts"
import { createProvider } from '@earendil-works/pi-ai';
import { anthropicMessagesApi } from '@earendil-works/pi-ai/api/anthropic-messages.lazy';
import { googleGenerativeAIApi } from '@earendil-works/pi-ai/api/google-generative-ai.lazy';
import { openAICompletionsApi } from '@earendil-works/pi-ai/api/openai-completions.lazy';
import { openAIResponsesApi } from '@earendil-works/pi-ai/api/openai-responses.lazy';
import { setProvider } from '@flue/runtime';

const gateway = process.env.NEON_AI_GATEWAY_BASE_URL;
if (!gateway) throw new Error('Set NEON_AI_GATEWAY_BASE_URL in .env');

setProvider(
  createProvider({
    id: 'neon',
    auth: {
      apiKey: {
        name: 'Neon AI Gateway',
        resolve: async () => ({ auth: { apiKey: process.env.NEON_AI_GATEWAY_TOKEN } }),
      },
    },
    models: [
      {
        id: 'claude-sonnet-5-5',
        name: 'Claude Sonnet 5.5',
        api: 'anthropic-messages',
        provider: 'neon',
        baseUrl: `${gateway}/anthropic`,
        reasoning: true,
        input: ['text', 'image'],
        compat: { forceAdaptiveThinking: true },
        cost: { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
        contextWindow: 1000000,
        maxTokens: 128000,
      },
      {
        id: 'gpt-5-5',
        name: 'GPT 5.5',
        api: 'openai-responses',
        provider: 'neon',
        baseUrl: `${gateway}/openai/v1`,
        reasoning: true,
        input: ['text', 'image'],
        cost: { input: 5, output: 30, cacheRead: 0.5, cacheWrite: 0 },
        contextWindow: 1050000,
        maxTokens: 128000,
      },
      {
        id: 'kimi-k3',
        name: 'Kimi K3',
        api: 'openai-completions',
        provider: 'neon',
        baseUrl: `${gateway}/v1`,
        reasoning: true,
        input: ['text', 'image'],
        // Chat Completions requests leave out the store field.
        compat: { supportsStore: false },
        cost: { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 0 },
        contextWindow: 1048576,
        maxTokens: 65536,
      },
      {
        id: 'gemini-3-8-flash',
        name: 'Gemini 3.8 Flash',
        api: 'google-generative-ai',
        provider: 'neon',
        baseUrl: `${gateway}/gemini/v1beta`,
        // The Google SDK sends the token as x-goog-api-key, so add the Bearer header the gateway reads.
        headers: { Authorization: `Bearer ${process.env.NEON_AI_GATEWAY_TOKEN}` },
        reasoning: true,
        input: ['text', 'image'],
        cost: { input: 1.5, output: 7.5, cacheRead: 0.15, cacheWrite: 0 },
        contextWindow: 1048576,
        maxTokens: 65536,
      },
    ],
    api: {
      'anthropic-messages': anthropicMessagesApi(),
      'openai-responses': openAIResponsesApi(),
      'openai-completions': openAICompletionsApi(),
      'google-generative-ai': googleGenerativeAIApi(),
    },
  }),
);
```

The `cost` values come from the [model catalog](https://neon.com/models.json), in dollars per million tokens. Flue uses them to estimate the cost of each model turn. The `contextWindow` and `maxTokens` values come from the same file, under `limit`.

Three entries work around how the gateway processes requests, each one fixing a request that fails without it:

- `forceAdaptiveThinking` on the Claude entry. By default, Pi asks Claude for `thinking.type: enabled`, and the gateway returns a 400 that says to use `adaptive`. This flag makes Pi send the adaptive form.
- The `Authorization` header on the Gemini entry. The Google SDK sends the token in `x-goog-api-key`, which the gateway doesn't read, so the request gets a 401. The Bearer header is the one the gateway reads.
- `supportsStore: false` on the Chat Completions entry. Pi sends a `store` field, and Gemini, Qwen, gpt-oss, and Llama reject it on Chat Completions.

## Configure the agent

Create the agent file. The agent imports the provider, selects a Claude model with the `neon/` prefix, and mounts a sandbox, which gives it the shell and file tools. Flue reads the agent's instructions from the string that the function returns.

```ts filename="src/agents/assistant.ts"
'use agent';
import { useModel, useSandbox } from '@flue/runtime';
import { local } from '@flue/runtime/node';
import '../neon.ts';

export function Assistant() {
  useModel('neon/claude-sonnet-5-5');
  useSandbox(local({ cwd: 'workspace' }));
  return 'You are a helpful coding assistant. Use the shell and file tools to do the work, then reply briefly.';
}
```

The `'use agent'` line marks `Assistant` as an agent. Commands run on your machine, in the `workspace` folder. Flue loads the `.env` file from the project root when you run an agent with `flue run`.

## Check the connection

Run the agent with one message. The `--message` flag sends the message and prints the reply when the run completes:

```bash filename="Terminal"
npx flue run src/agents/assistant.ts --message "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

Flue prints each tool step as it runs. A `tool write` line means the agent created a file, and a `tool bash` line means it ran a command. The reply lists the first 10 primes, 2 through 29, as in the [Session](#demo) tab. The `done agent completed` line at the end means the run finished without an error.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_...                               Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_...                               flue                               user            ai_gateway:invoke            2026-12-28T04:10:02Z
```

## Choose a model

Each model entry in `src/neon.ts` names a provider, a model ID, and an endpoint. Use `neon/` followed by the model ID to select one in an agent. These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                    | Provider entry (`api`) | Endpoint           |
| ----------------------------------------- | ---------------------- | ------------------ |
| Claude                                    | `anthropic-messages`   | Anthropic Messages |
| GPT                                       | `openai-responses`     | OpenAI Responses   |
| Gemini                                    | `google-generative-ai` | Gemini             |
| Kimi, GLM, Qwen, Grok, gpt-oss, and Llama | `openai-completions`   | Chat Completions   |

GPT models use Responses, because GPT 6.1 Sol rejects tool calls on Chat Completions. To add a model, add an entry to the `models` array in `src/neon.ts`. Use the model ID from the catalog, and the `api` and `baseUrl` for its family. Copy `contextWindow`, `maxTokens`, and `cost` for the model from [neon.com/models.json](https://neon.com/models.json), and then `useModel()` accepts `neon/<model-id>` for it.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `flue` credential's token ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it and write the new token to `.env`. The `[ -n "$TOKEN" ]` check keeps the saved token if the rotation fails, for example because of a wrong token ID:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && { grep -v '^NEON_AI_GATEWAY_TOKEN=' .env > .env.new; echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env.new; mv .env.new .env; chmod 600 .env; }
```

In our test, a `vite dev` server that started before the rotation kept answering requests sent after it. Restart the server after a rotation so that it uses the new token. If its requests start failing with `401`, restart it at once. `flue run` loads the project `.env` when it starts, so a new run reads the token from the file.

To stop Flue from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns this error the next time an agent sends a request:

```text
Error: Agent failed: direct(sub_...) failed: 401 {"type":"error","error":{"type":"authentication_error","message":"invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication",...
```

To connect again, create a new credential as in [Create a credential for Flue](#create-a-credential-for-flue), then write its token to `.env`.

</Steps>

## Give the agent a tool

A tool is a function that you write and describe to the model. The model decides when to call it, and your code decides what the function does. Flue checks the arguments against a Valibot schema before it runs the function. This tool lists the primes up to a limit, so the agent gets the primes from your code instead of working them out itself.

Install Valibot, which Flue uses for tool schemas, then create the tool file:

```bash filename="Terminal"
npm install valibot
```

```ts filename="src/tools/primes-up-to.ts"
import { defineTool } from '@flue/runtime';
import * as v from 'valibot';

export const primesUpTo = defineTool({
  name: 'primes_up_to',
  description: 'List every prime number from 2 up to and including a limit. Use it when the user asks for primes.',
  input: v.object({
    limit: v.pipe(v.number(), v.integer(), v.minValue(2), v.maxValue(10000)),
  }),
  async run({ data }) {
    const primes: number[] = [];
    for (let n = 2; n <= data.limit; n++) {
      if (primes.every((p) => p * p > n || n % p !== 0)) primes.push(n);
    }
    return { output: { primes } };
  },
});
```

Mount the tool with `useTool()` in the agent. The description is the only guidance the model gets about when to call the tool, so keep it specific.

```ts filename="src/agents/assistant.ts"
'use agent';
import { useModel, useSandbox, useTool } from '@flue/runtime';
import { local } from '@flue/runtime/node';
import { primesUpTo } from '../tools/primes-up-to.ts';
import '../neon.ts';

export function Assistant() {
  useModel('neon/claude-sonnet-5-5');
  useSandbox(local({ cwd: 'workspace' }));
  useTool(primesUpTo);
  return 'You are a helpful coding assistant. Use the tools to do the work.';
}
```

Ask a question that needs the tool, for example `npx flue run src/agents/assistant.ts --message "List the primes up to 50."`. The output shows a `tool primes_up_to` line before the reply.

## Serve the agent over HTTP

Flue runs agents from the command line with `flue run` and serves them over HTTP through Vite. Install the Vite plugin, Hono, and Vite, then add the Vite config. The plugin builds the agents into a server:

```bash filename="Terminal"
npm install @flue/vite hono vite
```

```ts filename="vite.config.ts"
import { flue } from '@flue/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [flue()],
});
```

`src/app.ts` is the route map. It mounts the agent under a path, and `createAgentRouter()` builds the routes for it:

```ts filename="src/app.ts"
import { createAgentRouter } from '@flue/runtime/routing';
import { Hono } from 'hono';
import { Assistant } from './agents/assistant.ts';

const app = new Hono();

app.route('/agents/assistant', createAgentRouter(Assistant));

export default app;
```

Start the dev server with `npx vite dev`, then send a message to a conversation, which Flue creates on the first message. The conversation ID is the last part of the URL:

```bash filename="Terminal"
curl -s -X POST http://localhost:5173/agents/assistant/hello-1 \
  -H 'content-type: application/json' \
  -d '{"kind":"user","body":"Say hello in five words or fewer."}'
```

The server answers `202` as soon as it accepts the message. Read the reply with `curl -s "http://localhost:5173/agents/assistant/hello-1?view=history"`.

## Stream the reply

The conversation URL also serves a stream. A plain `view=history` read returns the finished messages, but a client that wants the text while the model writes it follows the `updates` view with server-sent events. The Flue SDK wraps that stream. This client sends a message, then prints each text part as it arrives, and stops when the reply settles.

```bash filename="Terminal"
npm install @flue/sdk
```

```js filename="client/stream.mjs"
import { createFlueClient } from '@flue/sdk';

const url = process.env.FLUE_AGENT_URL ?? 'http://localhost:5173/agents/assistant/stream-chat';
const client = createFlueClient({ url });
const admission = await client.send({ message: { kind: 'user', body: process.argv[2] } });

let printed = '';
const observation = client.observe({ live: 'sse' });
const unsubscribe = observation.subscribe(() => {
  const state = observation.getSnapshot().conversation;
  const reply = state?.messages.findLast((m) => m.role === 'assistant' && m.submissionId === admission.submissionId);
  const text = (reply?.parts ?? []).filter((p) => p.type === 'text').map((p) => p.text).join('');
  if (text.length > printed.length) {
    process.stdout.write(text.slice(printed.length));
    printed = text;
  }
});

await client.wait(admission);
process.stdout.write('\n');
unsubscribe();
observation.close();
```

Run the client while the dev server is running, with a message as the argument:

```bash filename="Terminal"
node client/stream.mjs "Count from 1 to 12, one number per line, then stop."
```

The client reads the conversation over SSE and prints text as the reply arrives. Flue keeps the conversation in its database, so the next message in the same conversation sees the earlier turns.

## Run a subagent on another model

A subagent is a delegate with its own instructions. The main agent gives it a focused task, and only the delegate's final answer returns to the parent conversation. A subagent can also name its own model. This subagent summarizes a list of numbers on Kimi K3 through Chat Completions, while the main agent stays on Claude.

```ts filename="src/agents/assistant.ts"
'use agent';
import { useModel, useSandbox, useSubagent, useTool } from '@flue/runtime';
import { local } from '@flue/runtime/node';
import { primesUpTo } from '../tools/primes-up-to.ts';
import '../neon.ts';

function Summarizer() {
  return 'Summarize the list of numbers in the task in one sentence. Do not repeat the list.';
}

export function Assistant() {
  useModel('neon/claude-sonnet-5-5');
  useSandbox(local({ cwd: 'workspace' }));
  useTool(primesUpTo);
  useSubagent({
    name: 'summarizer',
    description: 'Writes a one-sentence summary of a list of numbers.',
    agent: Summarizer,
    model: 'neon/kimi-k3',
  });
  return 'You are a helpful coding assistant. Use the tools to do the work. Delegate summaries to the summarizer subagent.';
}
```

The `Summarizer` function isn't exported, because Flue registers every exported capitalized function in a `'use agent'` file as a top-level agent. The `model` field is optional. Without it, the subagent uses the parent's model.

## Connect MCP tools

Flue connects to Model Context Protocol servers with `useMcpConnection()`. The runtime discovers each server's tools and gives them to the model under the name `mcp__<server>__<tool>`. The model calls them the same way it calls your own tools. To try it without an account, this server runs on your machine and offers one tool, `is_prime`.

```bash filename="Terminal"
npm install @modelcontextprotocol/sdk zod
```

```js filename="mcp/server.mjs"
import http from 'node:http';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import * as z from 'zod';

function makeServer() {
  const server = new McpServer({ name: 'math-tools', version: '1.0.0' });
  server.tool('is_prime', 'Return true when a whole number is prime.', { n: z.number().int() }, async ({ n }) => {
    let prime = n >= 2;
    for (let d = 2; d * d <= n && prime; d++) if (n % d === 0) prime = false;
    return { content: [{ type: 'text', text: JSON.stringify({ n, prime }) }] };
  });
  return server;
}

http.createServer(async (req, res) => {
  if (req.url !== '/mcp') { res.writeHead(404).end(); return; }
  let body = '';
  for await (const chunk of req) body += chunk;
  const parsed = body ? JSON.parse(body) : undefined;
  const server = makeServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on('close', () => { transport.close(); server.close(); });
  await server.connect(transport);
  await transport.handleRequest(req, res, parsed);
}).listen(8787, '0.0.0.0', () => console.log('mcp on 8787'));
```

Start the server in a second terminal with `node mcp/server.mjs`. Then mount it in the agent with `useMcpConnection()`:

```ts filename="src/agents/assistant.ts"
'use agent';
import { useMcpConnection, useModel, useSandbox, useSubagent, useTool } from '@flue/runtime';
import { local } from '@flue/runtime/node';
import { primesUpTo } from '../tools/primes-up-to.ts';
import '../neon.ts';

function Summarizer() {
  return 'Summarize the list of numbers in the task in one sentence. Do not repeat the list.';
}

export function Assistant() {
  useModel('neon/claude-sonnet-5-5');
  useSandbox(local({ cwd: 'workspace' }));
  useTool(primesUpTo);
  useMcpConnection({ name: 'math', url: 'http://localhost:8787/mcp' });
  useSubagent({
    name: 'summarizer',
    description: 'Writes a one-sentence summary of a list of numbers.',
    agent: Summarizer,
    model: 'neon/kimi-k3',
  });
  return 'You are a helpful coding assistant. Use the tools to do the work. Delegate summaries to the summarizer subagent.';
}
```

Ask a question that uses the server, for example `npx flue run src/agents/assistant.ts --message "Use the math tools to check whether 91 and 97 are prime."`. Flue prints `tool mcp__math__is_prime` for each call. If the server isn't running, the run fails, so start the server first.

## Use a sandbox

The `local()` sandbox runs commands on your machine, with no isolation. Flue also offers a virtual sandbox. It's an in-memory file system with an emulated shell, provided by the [just-bash](https://www.npmjs.com/package/just-bash) package. An agent with a virtual sandbox can write and read files without touching your disk. Install the package, then create an agent that uses it:

```bash filename="Terminal"
npm install just-bash
```

```ts filename="src/agents/scratch.ts"
'use agent';
import { bash, useModel, useSandbox } from '@flue/runtime';
import { Bash, InMemoryFs } from 'just-bash';
import '../neon.ts';

export function ScratchWorker() {
  useModel('neon/kimi-k3');
  useSandbox(bash(() => new Bash({ fs: new InMemoryFs() })));
  return 'You work in a scratch shell. Use the shell tools to do the work, then reply briefly.';
}
```

Run it with `npx flue run src/agents/scratch.ts --message "Write notes.txt containing the word heron, then cat the file."` The file exists only in the emulated file system. The `workspace` folder on your disk doesn't change, and the next run starts with an empty file system.

## Get structured output

When an application step needs data in a fixed shape, a tool can call `harness.prompt()` with a Valibot schema. Flue requires the model to call a finish tool whose arguments match the schema, and the call returns the parsed data. The tool below builds a prime report, and the agent returns its fields.

```ts filename="src/tools/prime-report.ts"
import { defineTool } from '@flue/runtime';
import * as v from 'valibot';

const PrimeReport = v.object({
  count: v.number(),
  largest: v.number(),
  primes: v.array(v.number()),
});

export const primeReport = defineTool({
  name: 'prime_report',
  description: 'Build a structured report of the primes up to a limit. Use it when the user asks for a report.',
  input: v.object({ limit: v.pipe(v.number(), v.integer(), v.minValue(2), v.maxValue(1000)) }),
  harness: true,
  async run({ harness, data }) {
    const { data: report } = await harness.prompt(
      `List every prime number up to ${data.limit}, then fill in the report.`,
      { result: PrimeReport },
    );
    return { output: report };
  },
});
```

```ts filename="src/agents/report.ts"
'use agent';
import { useModel, useTool } from '@flue/runtime';
import { primeReport } from '../tools/prime-report.ts';
import '../neon.ts';

export function Report() {
  useModel('neon/gpt-5-5');
  useTool(primeReport);
  return 'You write prime number reports. Call the prime_report tool for every report request, then reply with its fields.';
}
```

Run it with `npx flue run src/agents/report.ts --message "Make a prime report up to 40."`, and the agent answers through GPT 5.5 on the Responses endpoint. The nested prompt returns the report fields to the tool.

## Store conversations in Postgres on Neon

By default, `flue run` stores conversations in a local SQLite file, and a server stores them in memory. A `src/db.ts` file moves them to Postgres, so a conversation survives restarts and continues from another process. Copy the connection string into `.env` from the same project, then install the Postgres adapter and a driver:

```bash filename="Terminal"
neon env pull --env DATABASE_URL --file .env
npm install @flue/postgres pg
npm install -D @types/pg
```

```ts filename="src/db.ts"
// flue-blueprint: database/postgres@1
import { postgres } from '@flue/postgres';
import { Pool } from 'pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

export default postgres({
  query: async (text, params) => (await pool.query(text, params)).rows,
  transaction: async (fn) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn({ query: async (t, p) => (await client.query(t, p)).rows });
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },
  close: () => pool.end(),
});
```

Flue creates its `flue_*` tables the first time it starts with this file. Send a fact in one run, then ask for it in a new run with the same `--id`:

```bash filename="Terminal"
npx flue run src/agents/assistant.ts --id notes-1 --message "Remember this code word for later: heron. Reply with OK only."
npx flue run src/agents/assistant.ts --id notes-1 --message "What code word did I ask you to remember? Reply with the word only."
```

The second run answers `heron`. The `pg` driver may print a warning about SSL modes when the connection string sets `sslmode=require`. The warning doesn't stop the run.

## Run Flue in scripts and CI

`flue run` exits after one message, so it fits a CI job. Store the token, the gateway URL, and the `DATABASE_URL` from the Postgres step as secrets named `NEON_AI_GATEWAY_TOKEN`, `NEON_AI_GATEWAY_BASE_URL`, and `DATABASE_URL`, and pass them to the job as environment variables. The job then needs no `.env` file, and this script runs one message:

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
npx flue run src/agents/assistant.ts --id ci-primes \
  --message "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
```

The script exits with `0` when the run completes. With a revoked or wrong token, the run prints the `401` error from the troubleshooting section, and the script exits with `1`, so the CI job fails. Use a new `--id` for each job, or reuse an ID to continue an earlier conversation.

## Track token usage

Flue reports every model turn to `observe()`, with the model, the token counts, and an estimated cost from the rates in `src/neon.ts`. Register the observer once, at the top level of the server entry, so it applies to every agent in the process. This version of `src/app.ts` logs one line per turn and mounts the agent as before:

```ts filename="src/app.ts"
import { observe } from '@flue/runtime';
import { createAgentRouter } from '@flue/runtime/routing';
import { Hono } from 'hono';
import { Assistant } from './agents/assistant.ts';

observe((event) => {
  if (event.type !== 'turn' || !event.response.usage) return;
  const { usage } = event.response;
  console.log(
    `[usage] ${event.agentName} ${event.request.requestedModel} ${usage.totalTokens} tokens $${usage.cost.total.toFixed(6)}`,
  );
});

const app = new Hono();

app.route('/agents/assistant', createAgentRouter(Assistant));

export default app;
```

The `observe()` callback runs for every event in the process, so keep it fast. Send the totals to your metrics system from the same callback. Flue also has [OpenTelemetry](https://flueframework.com/docs/guide/observability/) and other exporters.

## Usage limits

Each model turn includes the agent's instructions, the tool definitions, and the conversation so far. A long conversation can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits). According to Flue's durability guide, a transient provider error such as a rate limit is retried after a backoff, within a fixed error budget.

## Troubleshooting

<details>
<summary>Set NEON_AI_GATEWAY_BASE_URL in .env</summary>

`src/neon.ts` reads the gateway URL when the module loads, and the variable is empty. Check that `.env` contains `NEON_AI_GATEWAY_BASE_URL=`, then run the command from the project root, where Flue finds the file.

</details>

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

The token in `.env` was rotated or revoked. Run `neon credentials list` and check that the `flue` credential has no `revoked_at` field. If it was rotated, write the new token to `.env` with the command in [Rotate and revoke the credential](#rotate-and-revoke-the-credential), then restart `vite dev`.

</details>

<details>
<summary>SECURITY WARNING: The SSL modes 'prefer', 'require', and 'verify-ca' are treated as aliases for 'verify-full'.</summary>

The `pg` driver prints this when the Neon connection string uses `sslmode=require`. The connection still works. Change `sslmode=require` to `sslmode=verify-full` in `DATABASE_URL` in `.env`, which stops the warning from printing.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an OpenAI or Anthropic account to use Flue with Neon AI Gateway?">
No. The provider in `src/neon.ts` sends each request to the gateway with your Neon credential, and the gateway bills the request to your AI Gateway prepaid balance.
</FaqItem>

<FaqItem question="Can I use @neon/ai-sdk-provider with Flue?">
No. Flue doesn't use the AI SDK. It builds its model layer on Pi, so the provider in this guide is the integration point. Use `@neon/ai-sdk-provider` in apps that call the AI SDK directly.
</FaqItem>

<FaqItem question="Why does one provider register four endpoints?">
Each model entry names its own API and base URL. Flue picks the endpoint from the model, so `useModel()` takes the same `neon/<model-id>` form for each endpoint.
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), and [Gemini](/docs/ai-gateway/gemini) endpoint references.
- Read the [Flue documentation](https://flueframework.com/docs/) for skills, durability, channels, and deploying to Cloudflare Workers.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
