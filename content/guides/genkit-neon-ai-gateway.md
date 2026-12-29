---
title: Use Genkit with Neon AI Gateway
subtitle: Connect Genkit's OpenAI-compatible and Anthropic plugins to Neon AI Gateway's Chat Completions, Anthropic Messages, and embeddings endpoints, with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T10:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Genkit](https://genkit.dev) is Google's open source framework for AI apps and agents in TypeScript, Go, Python, and Dart. Genkit sends the model requests for the flows, tools, and prompts you write in code. The TypeScript setup in this guide uses two official plugins. The `@genkit-ai/compat-oai` plugin sends Chat Completions requests to any OpenAI-compatible base URL, and the `@genkit-ai/anthropic` plugin sends Anthropic Messages requests. Both plugins reach [Neon AI Gateway](/docs/ai-gateway/overview) through the matching endpoint of your branch.

Genkit's Chat Completions plugin also covers embeddings. Its embedder calls the gateway's `/v1/embeddings` endpoint, so the vectors can go to a Postgres table on Neon with the pgvector extension.

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to connect Genkit to each endpoint and how to check the connection with a tool call. You'll also stream replies, get structured output, run a prompt file and a flow in the Developer UI, and store embeddings in Lakebase Postgres for a retriever.

## Demo

The tabs below show Genkit 1.45.0 and the Genkit CLI 1.46.0 running through the gateway on Linux.

<Tabs labels={["Session", "Developer UI", "Trace"]}>

<TabItem>

**Session** shows the connection check. Genkit calls the `firstPrimes` tool through Chat Completions, then prints the list that the tool returned.

![Genkit printing the first 10 prime numbers through Neon AI Gateway](https://cdn.neonapi.io/public/guides/genkit-neon-ai-gateway/genkit-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Developer UI** shows the flows, the prompt, the models, the embedder, and the retriever that the app registers, along with the trace history.

![Genkit Developer UI listing the flows, prompt, models, embedder, and retriever of the app](https://cdn.neonapi.io/public/guides/genkit-neon-ai-gateway/genkit-neon-ai-gateway-dev-ui.png)

</TabItem>

<TabItem>

**Trace** shows one run of the `askNotes` flow. The retriever embeds the question and reads the notes from Postgres, then the model answers from them.

![Genkit trace of the askNotes flow with the retriever, embedder, and model spans](https://cdn.neonapi.io/public/guides/genkit-neon-ai-gateway/genkit-neon-ai-gateway-trace.png)

</TabItem>

</Tabs>

## How Genkit uses the gateway

Your TypeScript program creates a Genkit instance with the two plugins, and each plugin holds the gateway base URL and the token from the environment. When the program calls `ai.generate`, Genkit sends the request with the tool definitions to the endpoint for that model. If the model asks for a tool, Genkit runs your function and sends its result in the next request. The gateway only receives model requests and embedding requests:

<InlineSvg src="/docs/guides/genkit-neon-ai-gateway/genkit-neon-ai-gateway-flow.svg" title="A TypeScript program on your machine reads the gateway base URL and token from a .env file. Genkit sends each model request with its tool definitions to the matching endpoint of your branch, and the gateway streams the reply back. When the reply asks for a tool, the program runs your function and sends the result in the next request. Embeddings go to the /v1/embeddings endpoint, and the vectors are stored in Lakebase Postgres." />

## Prerequisites

- [Node.js](https://nodejs.org/) 22 or later, with npm
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir genkit-neon && cd genkit-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name genkit --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. To use an existing project, run `neon link` without flags and choose it.

## Get the gateway URL

Each branch has its own gateway host. The Neon CLI can write that host to a `.env` file for you. The command below writes only the base URL, and `chmod` makes the file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`. The examples add the endpoint path to it, so the base URL has no `/v1` at the end.

## Create a credential for Genkit

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. The command below creates one named `genkit` and appends its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The awk filter keeps the other values in the output out of the file.

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name genkit -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

A separate credential lets you rotate or revoke the token for Genkit without affecting the `Default AI gateway credential` that new projects get, or the credentials your apps use.

## Install Genkit

Create the project and install the packages. The guide uses `tsx` to run TypeScript files, and the Genkit CLI to start the Developer UI:

```bash filename="Terminal"
npm init -y
npm pkg set type=module
npm install genkit @genkit-ai/compat-oai @genkit-ai/anthropic zod
npm install -D tsx
npm install -g genkit-cli
```

The `@genkit-ai/google-genai` package is for Genkit's Google plugin. That plugin sends Gemini requests to an Interactions API path, which the gateway returns 404 for. This guide sends Gemini models through the Chat Completions plugin instead, so you can leave the package out.

According to the Genkit docs, the Genkit CLI and Developer UI send usage analytics to Google by default. To opt out, run the command below:

```bash filename="Terminal"
genkit config set analyticsOptOut true
```

## Connect Genkit to the gateway

The file below creates one Genkit instance with both plugins. The `openAICompatible` call sends Chat Completions requests to `/v1`, and the `anthropic` plugin sends Anthropic Messages requests. The plugin reads its token from the `apiKey` option. Its base URL comes from the `ANTHROPIC_BASE_URL` variable, because the plugin has no base URL option, and the Anthropic SDK reads that variable when it starts a request.

The embedder in the same file calls `/v1/embeddings`. Genkit registers all plugins on one instance, so the other files in this guide import this one instead of repeating the setup.

```typescript filename="src/genkit.ts"
import { genkit } from 'genkit';
import { defineCompatOpenAIEmbedder, openAICompatible } from '@genkit-ai/compat-oai';
import { anthropic } from '@genkit-ai/anthropic';

const base = process.env.NEON_AI_GATEWAY_BASE_URL;
const token = process.env.NEON_AI_GATEWAY_TOKEN;

// The Anthropic plugin doesn't take a base URL, and the Anthropic SDK reads this variable instead.
process.env.ANTHROPIC_BASE_URL ??= `${base}/anthropic`;

export const ai = genkit({
  plugins: [
    openAICompatible({
      name: 'neon',
      apiKey: token,
      baseURL: `${base}/v1`,
      initializer: (client) => [
        defineCompatOpenAIEmbedder({
          name: 'qwen3-embedding-0-6b',
          client,
          pluginOptions: { name: 'neon' },
        }),
      ],
    }),
    anthropic({ apiKey: token }),
  ],
});
```

Model names carry the plugin name as a prefix. A Chat Completions model is `neon/<model-id>`, such as `neon/kimi-k3`. An Anthropic model is `anthropic.model('<model-id>')`, such as `anthropic.model('claude-sonnet-5-5')`.

Run a short Chat Completions request with:

```typescript filename="src/chat-completions.ts"
import { ai } from './genkit.js';

const { text } = await ai.generate({
  model: 'neon/kimi-k3',
  prompt: 'Say hello in five words.',
});
console.log(text);
```

```bash filename="Terminal"
npx tsx --env-file=.env src/chat-completions.ts
```

To run the same request against the Anthropic Messages endpoint, change the model to `anthropic.model('claude-sonnet-5-5')`.

## Check the connection

Run an agent with one tool function. The model calls `firstPrimes` to get the list, then it answers. Genkit turns the tool's input schema and description into the tool definition, so the model sees the name and the description from the code:

```typescript filename="src/check-connection.ts"
import { z } from 'genkit';
import { ai } from './genkit.js';

const firstPrimes = ai.defineTool(
  {
    name: 'firstPrimes',
    description: 'Return the first N prime numbers, starting at 2.',
    inputSchema: z.object({ count: z.number() }),
    outputSchema: z.array(z.number()),
  },
  async ({ count }) => {
    const primes: number[] = [];
    let candidate = 2;
    while (primes.length < count) {
      if (primes.every((p) => candidate % p !== 0)) primes.push(candidate);
      candidate++;
    }
    return primes;
  },
);

const { text } = await ai.generate({
  model: 'neon/kimi-k3',
  prompt: 'Use the firstPrimes tool to get the first 10 prime numbers, then list them.',
  tools: [firstPrimes],
});

console.log(text);
```

```bash filename="Terminal"
npx tsx --env-file=.env src/check-connection.ts
```

```text
Here are the first 10 prime numbers:

1. 2
2. 3
3. 5
4. 7
5. 11
6. 13
7. 17
8. 19
9. 23
10. 29
```

The list comes from the return value of `firstPrimes`, so the model called the function and used its result. To see the credential on the Neon side, run `neon credentials list`. Each credential appears with its scope:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_...                               Default AI gateway credential      user            ai_gateway:invoke            2026-12-19T06:36:10Z
nak_live_...                               genkit                             user            ai_gateway:invoke            2026-12-29T11:00:01Z
```

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                    | Plugin and call                        | Endpoint           |
| ----------------------------------------- | -------------------------------------- | ------------------ |
| Claude                                    | `anthropic.model('claude-sonnet-5-5')` | Anthropic Messages |
| GPT, Gemini                               | `neon/gpt-5-5`, `neon/gemini-3-1-pro`  | Chat Completions   |
| Kimi, GLM, Qwen, Grok, Llama, and gpt-oss | `neon/kimi-k3`                         | Chat Completions   |

For a GPT-6 model, pass `config: { reasoning_effort: 'none' }` in the call. Without it, a request that sends tools fails with `GenkitError: INVALID_ARGUMENT: 400 status code (no body)`. The other models in the table take their defaults.

To use another model, copy its ID from the catalog and keep the plugin for its family. Take `context_window` and output limits from the `limit` field of that model in [neon.com/models.json](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `genkit` token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one is named `genkit`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and write the new token into `.env`. The check before the write keeps the old token if the rotation fails, for example with a wrong token ID:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && { grep -v '^NEON_AI_GATEWAY_TOKEN=' .env > .env.new; echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env.new; mv .env.new .env; chmod 600 .env; }
```

A script reads `.env` when it starts, so restart it after a rotation. A script that still holds the old token gets a `401` on its next request, and the error ends with a message like this one:

```text
GenkitError: UNAUTHENTICATED: 401 invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

The message is the same for a revoked credential, so check the token ID and run `neon credentials list` when a script suddenly fails.

To stop Genkit from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

To connect again, create a new credential as in [Create a credential for Genkit](#create-a-credential-for-genkit).

</Steps>

## Stream the reply

`generateStream` returns a stream of chunks as the model writes them. Each chunk carries the new text in `text`, so the script prints each chunk as it arrives. The example asks `kimi-k3` for a haiku:

```typescript filename="src/stream.ts"
import { ai } from './genkit.js';

const { stream, response } = ai.generateStream({
  model: 'neon/kimi-k3',
  prompt: 'Write a haiku about serverless databases.',
});

for await (const chunk of stream) {
  process.stdout.write(chunk.text);
}
console.log();
await response;
```

```bash filename="Terminal"
npx tsx --env-file=.env src/stream.ts
```

## Get structured output

Pass a Zod schema as `output.schema`, and Genkit asks the model to fill it. `kimi-k3` can add fields that the schema doesn't list, so the script parses the output with the schema again. The `City.parse` call drops any field that the schema doesn't define:

```typescript filename="src/structured.ts"
import { z } from 'genkit';
import { ai } from './genkit.js';

const City = z.object({
  name: z.string(),
  country: z.string(),
  population: z.number().describe('Approximate population of the city proper'),
});

const { output } = await ai.generate({
  model: 'neon/kimi-k3',
  prompt: 'Describe Tokyo.',
  output: { schema: City },
});

const city = City.parse(output);
console.log(city);
console.log(JSON.stringify(city, null, 2));
```

## Run a prompt file and a flow

Genkit reads prompt files written in Dotprompt format from the `prompts` folder. The metadata at the top names the model and the input schema, and the body is the template. Save this file as `prompts/haiku.prompt`:

```text filename="prompts/haiku.prompt"
---
model: neon/kimi-k3
input:
  schema:
    topic: string
---
Write a haiku about {{topic}}.
```

A flow wraps the prompt and gives it a typed input and output. The Developer UI lists each flow, and it can run the flow with input you type in. The flow below loads the prompt and returns the text:

```typescript filename="src/flows.ts"
import { z } from 'genkit';
import { ai } from './genkit.js';

const haiku = ai.prompt('haiku');

export const haikuFlow = ai.defineFlow(
  {
    name: 'haikuFlow',
    inputSchema: z.object({ topic: z.string() }),
    outputSchema: z.string(),
  },
  async ({ topic }) => {
    const { text } = await haiku({ topic });
    return text;
  },
);
```

The `src/dev.ts` file loads the flows and the retriever, so the Developer UI lists them all:

```typescript filename="src/dev.ts"
// Loads the flows and retriever so the Developer UI can list and run them.
import './flows.js';
import './notes.js';
```

Start the Developer UI with the app file as the command. The Genkit CLI runs the app and opens the UI on a local port that the terminal prints:

```bash filename="Terminal"
genkit start -- npx tsx --env-file=.env --watch src/dev.ts
```

The Genkit CLI can also run a flow from a second terminal while the app runs. `genkit flow:run` needs a running app, so start the app without the UI and then run the flow. Pass the flow name and its input as JSON:

```bash filename="Terminal"
genkit start --noui -- npx tsx --env-file=.env src/dev.ts
```

```bash filename="Terminal"
genkit flow:run haikuFlow '{"topic": "connection pooling"}'
```

The `--noui` flag keeps the Developer UI off, and the app still runs for the CLI.

## Embed text with Neon embeddings

The embedder defined in `src/genkit.ts` sends the input text to `/v1/embeddings`. Use `qwen3-embedding-0-6b`, which returns 1024-dimensional vectors, and pass `encodingFormat: 'float'` with each call, because without it the vectors come back as zeros.

```typescript filename="src/embed.ts"
import { ai } from './genkit.js';

const embeddings = await ai.embed({
  embedder: 'neon/qwen3-embedding-0-6b',
  content: 'Neon is serverless Postgres.',
  options: { encodingFormat: 'float' },
});

console.log(embeddings[0].embedding.length);
```

```bash filename="Terminal"
npx tsx --env-file=.env src/embed.ts
```

```text
1024
```

## Store and search embeddings in Postgres on Neon

Genkit's [pgvector guide](https://genkit.dev/docs/integrations/pgvector/) gives a pattern for a retriever backed by Postgres. This section follows that pattern with the `postgres` and `pgvector` packages and the gateway embedder. Add the packages and the connection string to `.env`:

```bash filename="Terminal"
npm install postgres pgvector
neon env pull --env DATABASE_URL --file .env
```

The retriever below embeds a question with the gateway, then orders the rows by cosine distance. The pgvector operator `<=>` returns that distance, so the closest notes come first:

```typescript filename="src/notes.ts"
import { Document, z } from 'genkit';
import { toSql } from 'pgvector';
import postgres from 'postgres';
import { ai } from './genkit.js';

export const sql = postgres(process.env.DATABASE_URL!, { ssl: 'require', onnotice: () => {} });
const embedder = 'neon/qwen3-embedding-0-6b';

export async function embed(text: string): Promise<number[]> {
  const [{ embedding }] = await ai.embed({
    embedder,
    content: text,
    options: { encodingFormat: 'float' },
  });
  return embedding;
}

export const notesRetriever = ai.defineRetriever(
  {
    name: 'neon/notes',
    configSchema: z.object({ k: z.number().optional() }),
  },
  async (query, options) => {
    const vector = await embed(query.text);
    const rows = await sql`
      SELECT content FROM notes
      ORDER BY embedding <=> ${toSql(vector)}
      LIMIT ${options?.k ?? 2}
    `;
    return { documents: rows.map((row) => Document.fromText(row.content)) };
  },
);

export const askNotes = ai.defineFlow(
  {
    name: 'askNotes',
    inputSchema: z.object({ question: z.string() }),
    outputSchema: z.string(),
  },
  async ({ question }) => {
    const docs = await ai.retrieve({
      retriever: notesRetriever,
      query: question,
      options: { k: 2 },
    });
    const { text } = await ai.generate({
      model: 'neon/kimi-k3',
      prompt: `Answer the question using only the notes. Question: ${question}`,
      docs,
    });
    return text;
  },
);
```

The ingest script creates the `vector` extension and a `notes` table with a 1024-dimensional column, then stores the embedding of each note. Run it once with `ingest`, and run it with `ask` followed by a question to answer from the stored notes:

```typescript filename="src/ingest.ts"
import { toSql } from 'pgvector';
import { askNotes, embed, sql } from './notes.js';

const [command, ...rest] = process.argv.slice(2);

if (command === 'ingest') {
  await sql`CREATE EXTENSION IF NOT EXISTS vector`;
  await sql`
    CREATE TABLE IF NOT EXISTS notes (
      id serial PRIMARY KEY,
      content text NOT NULL,
      embedding vector(1024) NOT NULL
    )
  `;
  const notes = [
    'The pool closes idle connections after 30 seconds.',
    'Branches copy the schema and data of their parent at creation time.',
    'The free plan includes one project with autoscaling compute.',
  ];
  for (const content of notes) {
    await sql`INSERT INTO notes (content, embedding) VALUES (${content}, ${toSql(await embed(content))})`;
  }
  console.log(`Stored ${notes.length} notes.`);
} else if (command === 'ask') {
  console.log(await askNotes({ question: rest.join(' ') }));
}

await sql.end();
```

```bash filename="Terminal"
npx tsx --env-file=.env src/ingest.ts ingest
npx tsx --env-file=.env src/ingest.ts ask 'Do branches copy data?'
```

```text
Stored 3 notes.
Yes. According to the notes, branches copy both the schema and the data of their parent at creation time. Both notes [0] and [1] confirm this.
```

The retriever passes the two closest notes to the model as context, and the model answers from them.

## Run Genkit in scripts and CI

The scripts read two variables, so a CI job can skip the `.env` file and set them directly. Store the token as a secret, and set the base URL as a variable for the branch:

```bash filename="Terminal"
export NEON_AI_GATEWAY_BASE_URL="https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech"
export NEON_AI_GATEWAY_TOKEN="$CI_NEON_AI_GATEWAY_TOKEN"
npx tsx src/check-connection.ts
```

The command exits with `0` when the check passes. A rejected token makes the script fail with a non-zero exit code, so the job stops at the check. The `ask` and `ingest` commands need `DATABASE_URL` as well.

## Usage limits

Each request carries the messages, the tool definitions, and the tool results from earlier steps. A long agent run or a long chat history sends a larger request each time, so it can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2.

## Troubleshooting

<details>
<summary>GenkitError: UNAUTHENTICATED: 401 invalid or missing credential</summary>

The script is using a token that was rotated or revoked. Replace `NEON_AI_GATEWAY_TOKEN` in `.env` with the current token, as in [Rotate and revoke the credential](#rotate-and-revoke-the-credential), and start the script again.

</details>

<details>
<summary>INVALID_ARGUMENT: 400 status code (no body)</summary>

The model rejected the request. For a GPT-6 model, set `reasoning_effort` to `'none'` in the call's `config`, as shown in [Choose a model](#choose-a-model).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need OpenAI or Anthropic accounts to use Genkit with Neon AI Gateway?">
No. The plugins send their requests to the gateway with your Neon credential. The gateway bills them to your AI Gateway prepaid balance at each provider's list price.
</FaqItem>

<FaqItem question="Why does the Anthropic plugin read a base URL from an environment variable?">
The Genkit Anthropic plugin doesn't take a base URL option. Its requests use the Anthropic SDK, and the SDK reads `ANTHROPIC_BASE_URL` when it starts a request. The `src/genkit.ts` file sets that variable from the gateway base URL.
</FaqItem>

<FaqItem question="Can Genkit call the OpenAI Responses endpoint?">
The Genkit plugins in this guide use Chat Completions for OpenAI-compatible models, so GPT models use the Chat Completions endpoint here.
</FaqItem>

<FaqItem question="Should the app and the agent use the same credential?">
Use separate credentials. A separate credential lets you rotate or revoke one without affecting the other. The Neon CLI creates each one with `neon credentials create`.
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), and [Embeddings](/docs/ai-gateway/embeddings) endpoint references.
- Read the [Genkit documentation](https://genkit.dev/docs/get-started/) for flows, tools, and prompts.
- Read the [Genkit pgvector integration](https://genkit.dev/docs/integrations/pgvector/) for other retriever options.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
