---
title: Use eve agents with Neon AI Gateway
subtitle: Point an eve agent's model at Neon AI Gateway's Chat Completions, OpenAI Responses, Anthropic Messages, and Gemini endpoints with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T07:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[eve](https://eve.dev) is a framework for durable AI agents. You describe an agent as files, such as its instructions, tools, skills, and schedules, and eve runs each conversation as a session that survives restarts. The agent's model is set in `agent/agent.ts`, and that model can be any AI SDK language model object.

[Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project a base URL with Chat Completions, OpenAI Responses, Anthropic Messages, and Gemini endpoints, plus an embeddings endpoint. The `neon()` function from `@neon/ai-sdk-provider` picks the endpoint for each model. Claude models go to Anthropic Messages, GPT models go to Responses, and the other models go to Chat Completions.

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to point an eve agent at the gateway and check a tool call. You'll also approve a tool call, stream a session, keep sessions across restarts, delegate to a subagent, load a skill, run a schedule, and write evals.

## Demo

The tabs below show eve 1.27.0 running through the gateway on Linux. The Session tab shows the check from [Check the connection](#check-the-connection).

<Tabs labels={["Session", "Approval", "Subagent"]}>

<TabItem>

**Session** shows the eve terminal UI running the primes task on Claude Sonnet 5.5. The tool call comes first, then the list that the tool returned.

![Terminal running eve dev, showing a get_primes tool call and the first 10 primes](https://cdn.neonapi.io/public/guides/eve-neon-ai-gateway/eve-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Approval** shows the approval card for the `publish_primes` tool. The call runs only after you choose Yes.

![Terminal running eve dev, showing the approval card for publish_primes](https://cdn.neonapi.io/public/guides/eve-neon-ai-gateway/eve-neon-ai-gateway-approval.png)

</TabItem>

<TabItem>

**Subagent** shows the parent Claude agent calling the `primes_checker` subagent, which runs GPT 5.5 on the Responses endpoint.

![Terminal running eve dev, showing a primes_checker subagent call and its answer](https://cdn.neonapi.io/public/guides/eve-neon-ai-gateway/eve-neon-ai-gateway-subagent.png)

</TabItem>

</Tabs>

## How eve uses the gateway

eve reads the agent's model from `agent/agent.ts`. That file calls `neon()` with a model ID, and `neon()` reads the base URL and token from your environment. When a session runs, eve sends the messages and the tool definitions to the gateway endpoint for that model. The tool definitions include your own tools and eve's built-in tools, such as the file tools and `web_fetch`.

When the model asks for a tool, eve runs the tool function on your machine and sends the result in the next request. The gateway only receives model requests, and it never runs your tools.

<InlineSvg src="/docs/guides/eve-neon-ai-gateway/eve-neon-ai-gateway-flow.svg" title="An eve agent reads the gateway base URL and a Neon token from a .env file. Its model sends each request to one gateway endpoint, Chat Completions, OpenAI Responses, or Anthropic Messages, on the branch's gateway host. The gateway returns the streamed reply. When the reply asks for a tool, eve runs the tool on your machine and sends the result in the next request." />

## Prerequisites

- [Node.js](https://nodejs.org/) 24 or later, with npm. eve's documentation lists this as the minimum.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir eve-neon-ai-gateway && cd eve-neon-ai-gateway
npm init -y
neon link --project-name eve-neon-ai-gateway --region-id aws-us-east-2 --no-env-pull
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. The `--no-env-pull` flag keeps database connection strings out of `.env`, because this guide only needs the gateway variables. New projects have AI Gateway turned on by default.

## Get the gateway URL

Write the branch's gateway base URL to a `.env` file, and limit the file to your user:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The variable holds only the base URL. eve adds the path of each endpoint, so the same value works for each endpoint.

## Create a credential for eve

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `eve-agent` and append its token to `.env`:

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name eve-agent -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

The `awk` filter writes the token to `.env` without printing it. The `.env` file now holds both variables, and the agent reads them from there. Add `.env` to `.gitignore` if your project doesn't already list it, so the token stays out of version control.

Keep the credential separate from your apps. A separate credential lets you rotate or revoke eve's token without affecting the default credential that new projects get, or your app credentials.

## Install eve

Scaffold the agent with `eve init`, then install the Neon provider for the AI SDK:

```bash filename="Terminal"
npx eve@latest init . --non-interactive
npm install @neon/ai-sdk-provider
```

`eve init` writes the `agent/` directory and installs `eve` with its dependencies. eve collects CLI telemetry by default, which `eve telemetry disable` turns off.

## Connect eve to the gateway

Replace the model in the scaffolded `agent/agent.ts` with a `neon()` model. Pass every model through `neon()`, as in `model: neon("claude-sonnet-5-5")`, because a plain model string doesn't read this gateway's URL or token:

```ts filename="agent/agent.ts"
import { neon } from "@neon/ai-sdk-provider";
import { defineAgent } from "eve";

export default defineAgent({
  model: neon("claude-sonnet-5-5"),
  modelContextWindowTokens: 1_000_000,
});
```

Set `modelContextWindowTokens` to the `limit.context` value for the model in [neon.com/models.json](https://neon.com/models.json). Without this value, the turn stops because eve has no context window for `neon()` model IDs. eve also uses the value to decide when to compact a session.

## Give the agent a tool

Create the tool that the check uses. The file name becomes the tool name, so `get_primes.ts` gives the model a `get_primes` tool. eve checks the input against the Zod schema before it runs the function:

```ts filename="agent/tools/get_primes.ts"
import { defineTool } from "eve/tools";
import { z } from "zod";

function primes(count: number): number[] {
  const found: number[] = [];
  for (let n = 2; found.length < count; n++) {
    if (found.every((p) => n % p !== 0)) found.push(n);
  }
  return found;
}

export default defineTool({
  description: "Return the first N prime numbers.",
  inputSchema: z.object({ count: z.number().int().min(1).max(1000) }),
  async execute({ count }) {
    return { primes: primes(count) };
  },
});
```

Then tell the agent when to use it. The second line covers the approval step later in this guide:

```md filename="agent/instructions.md"
# Identity

You are a helpful assistant that answers questions about numbers.

# Tools

When the user asks for prime numbers, call `get_primes` with the count and reply with the list it returns.
When the user asks you to publish a list, call `publish_primes` with the list. A person must approve the call first.
```

## Check the connection

Start the agent with `npx eve dev`. The terminal UI opens, and you can type a message into it:

```bash filename="Terminal"
npx eve dev
```

Send this message:

```text
Use get_primes to get the first 10 primes, then reply with only the list.
```

The line that starts with a square shows the `get_primes` call and its input. The line that starts with a triangle shows the model's reply, which repeats the list that the tool returned. eve doesn't ask for a sign-in, because the model's credential comes from `.env`.

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                            | Example model       | Endpoint with `neon()`                    |
| ------------------------------------------------- | ------------------- | ----------------------------------------- |
| Claude                                            | `claude-sonnet-5-5` | Anthropic Messages, at `<base>/anthropic` |
| GPT                                               | `gpt-5-5`           | OpenAI Responses, at `<base>/openai/v1`   |
| Gemini, Kimi, GLM, Qwen, Grok, gpt-oss, and Llama | `kimi-k3`           | Chat Completions, at `<base>/v1`          |

To use another model, change the ID in `neon()` and set its `modelContextWindowTokens` value, as shown in [Connect eve to the gateway](#connect-eve-to-the-gateway). That file also lists output limits and reasoning options for each model. Some models cap output below eve's default. When the gateway rejects a request for that reason, eve lowers the output cap and sends the request again.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `eve-agent` credential's token ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it and write the new token to `.env`:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && awk -v t="$TOKEN" '/^NEON_AI_GATEWAY_TOKEN=/ {print "NEON_AI_GATEWAY_TOKEN=" t; next} {print}' .env > .env.new && mv .env.new .env && chmod 600 .env
```

The list also shows revoked credentials. If more than one is named `eve-agent`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field.

The `[ -n "$TOKEN" ]` check keeps the saved token if the rotation fails, and `chmod` keeps the file limited to your user. eve reads `.env` when it starts, so restart `eve dev` after a rotation. A session that runs with the old token fails with the error in [Troubleshooting](#troubleshooting).

To revoke the credential, run the command with the same token ID:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After a revoke, the gateway rejects the token with `invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication`

</Steps>

## Ask for approval before a tool runs

A tool can wait for a person before it runs. Set `approval` to `always()`, which makes eve pause the turn before each call. This file publishes a list to a shared report. Its `execute` function returns a count, so replace it with a call to your own service:

```ts filename="agent/tools/publish_primes.ts"
import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";

export default defineTool({
  description: "Publish a list of prime numbers to the shared report.",
  inputSchema: z.object({ primes: z.array(z.number().int()).min(1) }),
  approval: always(),
  async execute({ primes }) {
    return { published: primes.length };
  },
});
```

Send the message `Publish the first 5 primes to the shared report.` in `eve dev`. The terminal UI shows an approval card with **Yes** and **No** options. Press `y` to approve the call, or `n` to decline it. A declined call never runs, and the model tells you it didn't publish the list.

The same answer works over HTTP. The session stream shows the open request with an `interactionId`, and you send the choice back with `optionId` set to `approve` or `deny`:

```bash filename="Terminal"
curl -X POST http://localhost:2000/eve/v1/session/<sessionId> \
  -H 'content-type: application/json' \
  -d '{"answers":[{"interactionId":"<interactionId>","optionId":"approve"}]}'
```

The `answers` field replies to an open request, so the turn continues from where it paused. According to eve's docs, approval doesn't guarantee that a charge or email runs once, so give those side effects their own idempotency keys.

## Stream a session and reconnect

Run the agent without the terminal UI when a program or a browser calls it. The `--no-ui` flag starts the same server on port 2000:

```bash filename="Terminal"
npx eve dev --no-ui
```

Create a session with a message. The response includes the `sessionId` that the other requests use:

```bash filename="Terminal"
curl -X POST http://localhost:2000/eve/v1/session \
  -H 'content-type: application/json' \
  -d '{"message":"Use get_primes to get the first 20 primes, then reply with only the list."}'
```

Read the session's stream. The stream is newline-delimited JSON where each line holds the events that one state change produced:

```bash filename="Terminal"
curl -N "http://localhost:2000/eve/v1/session/<sessionId>/stream?startIndex=0"
```

If the connection drops, start the read again from the line after the last one you processed. Pass that line number as `startIndex`, so the stream continues without repeating events. Lines such as `{"$eve":"heartbeat"}` are transport messages that don't belong to the session.

## Keep sessions across restarts

`eve dev` keeps sessions in memory, so a restart ends them. For sessions that survive a restart, build the agent and run it with `eve start`. That server needs credentials for its routes, so the channel file below replaces the scaffolded one. It accepts a shared username and password from `EVE_PASSWORD` and still accepts local calls in `eve dev`:

```ts filename="agent/channels/eve.ts"
import { eveChannel } from "eve/channels/eve";
import { httpBasic, localDev } from "eve/channels/auth";

export default eveChannel({
  auth: [
    // Shared username and password for `eve start`, read from the EVE_PASSWORD env var.
    httpBasic({ username: "eve", password: process.env.EVE_PASSWORD! }),
    // Open on localhost for `eve dev` and the REPL; ignored by `eve start`.
    localDev(),
  ],
});
```

Add a random password to `.env`, then build and start the server:

```bash filename="Terminal"
printf 'EVE_PASSWORD=%s\n' "$(openssl rand -hex 16)" >> .env
npx eve build
npx eve start
```

Load `.env` into your shell, so the next commands can read `EVE_PASSWORD`:

```bash filename="Terminal"
set -a && source .env && set +a
```

Create a session with the username and password. The response includes the `sessionId`:

```bash filename="Terminal"
curl -X POST -u "eve:$EVE_PASSWORD" http://localhost:3000/eve/v1/session \
  -H 'content-type: application/json' \
  -d '{"message":"My codename is Heron. Reply with only OK."}'
```

Stop `eve start` and run `npx eve start` again. Then send a follow-up to the same session. The reply uses the first message, because the session's history is stored outside the server process:

```bash filename="Terminal"
curl -X POST -u "eve:$EVE_PASSWORD" http://localhost:3000/eve/v1/session/<sessionId> \
  -H 'content-type: application/json' \
  -d '{"message":"What is my codename? Reply with one word."}'
```

Leave out the `-u` flag, and `eve start` returns `401` with `Authorization is required for this route.`

## Delegate work to a subagent

A subagent is a second agent with its own instructions and model. The parent agent calls it like a tool. The subagent's `description` tells the parent when to use it, so write it as a task. This subagent uses GPT 5.5, so its requests go to the Responses endpoint:

```ts filename="agent/subagents/primes_checker/agent.ts"
import { neon } from "@neon/ai-sdk-provider";
import { defineAgent } from "eve";

export default defineAgent({
  description: "Checks a list of prime numbers and reports any value that is not prime.",
  model: neon("gpt-5-5"),
  modelContextWindowTokens: 1_050_000,
});
```

Give the subagent its own instructions in a file next to `agent.ts`:

```md filename="agent/subagents/primes_checker/instructions.md"
# Identity

You check lists of prime numbers. Confirm each value is prime, and say which value is wrong, if any.
```

Ask the parent agent to use the subagent. In the terminal UI, the parent shows a line for the delegation, and then it answers with the subagent's result. The subagent doesn't see the parent's conversation, so the message you send it must include everything it needs.

## Load a skill on demand

A skill is a procedure that the model reads only when it needs one. Put the procedure in a markdown file under `agent/skills/`, and give it a description so the model can choose it:

```md filename="agent/skills/prime-table.md"
---
description: Format a list of prime numbers as a markdown table with one row per prime and its position in the list.
---

Put each prime in its own row. Use two columns: `position` and `prime`. Start the position at 1.
```

Ask for the first five primes as a table. The model loads the skill with its name, `prime-table`, and then calls `get_primes` to get the numbers.

## Run a prompt on a schedule

A schedule runs the agent on a cron cadence, without a message from a person. The block at the top holds the cron expression, and the text below it is the prompt:

```md filename="agent/schedules/daily-primes.md"
---
cron: "0 9 * * *"
---

Reply with the first 10 prime numbers.
```

`eve dev` never runs schedules on their cadence. To test one, fire it by name with the dev route, which starts a session and returns its ID:

```bash filename="Terminal"
curl -X POST http://localhost:2000/eve/v1/dev/schedules/daily-primes
```

Open the new session's stream to read the reply. According to eve's docs, `eve build` and `eve start` run schedules while the server process runs.

## Write evals

An eval sends a message to the agent and checks what happened. The file path becomes the eval's name. This eval checks that the agent called `get_primes` and that the reply includes the tenth prime:

```ts filename="evals/primes.eval.ts"
import { defineEval } from "eve/evals";
import { includes } from "eve/evals/expect";

export default defineEval({
  description: "The agent calls get_primes and lists the first ten primes.",
  async test(t) {
    const turn = await t.send("Use get_primes to get the first 10 primes, then reply with only the list.");
    t.succeeded();
    t.calledTool("get_primes");
    t.check(turn.reply, includes("29"));
  },
});
```

The `evals.config.ts` file sets defaults for every eval in the folder. Here it sets one eval to run at a time:

```ts filename="evals/evals.config.ts"
import { defineEvalConfig } from "eve/evals";

export default defineEvalConfig({
  maxConcurrency: 1,
});
```

Run the evals with `npx eve eval`. The command starts its own local server, so stop `eve dev` first. The output lists each eval with its gates and a summary line.

## Run eve in scripts and CI

The `eve eval` command exits with `0` when every eval passes, `1` when an eval fails, and `2` when the configuration is wrong. The `--strict` flag makes a below-threshold score fail the run too. The script below writes a JUnit report for your CI system and passes the exit code through:

```bash filename="ci/run-primes.sh"
#!/usr/bin/env bash
# Runs the eve evals against a local server and fails the job when an eval fails.
set -euo pipefail
cd "$(dirname "$0")/.."
EVE_TELEMETRY_DISABLED=1 npx eve eval --strict --junit reports/primes-junit.xml
```

Run it with `bash ci/run-primes.sh`. The `set -euo pipefail` line stops the script at the first failed command, so the job reports the failure. Set `NEON_AI_GATEWAY_BASE_URL` and `NEON_AI_GATEWAY_TOKEN` as secrets in your CI system.

## Call the Gemini endpoint directly

`neon()` sends Gemini models to Chat Completions. To send requests to Gemini's own endpoint instead, use `@ai-sdk/google`, which takes a base URL. The gateway expects the token in an `Authorization: Bearer` header, not `x-goog-api-key`, so the file passes a placeholder as the SDK's `apiKey` and sends the token in the header. The gateway docs describe this in [Gemini](/docs/ai-gateway/gemini):

```ts filename="agent/agent.ts"
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { defineAgent } from "eve";

const google = createGoogleGenerativeAI({
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/gemini/v1beta`,
  apiKey: "unused",
  headers: { Authorization: `Bearer ${process.env.NEON_AI_GATEWAY_TOKEN}` },
});

export default defineAgent({
  model: google("gemini-3-8-flash"),
  modelContextWindowTokens: 1048576,
});
```

Install the package with `npm install @ai-sdk/google@^4` before you run this file. Replace the file with the `neon()` version from [Connect eve to the gateway](#connect-eve-to-the-gateway) when you want to go back to the default routing.

## Usage limits

A long session can reach a usage limit sooner, because eve sends the conversation so far with each model call. The gateway also returns `429` when your prepaid balance drops below $2. Wait for the limit to reset, or add to your [prepaid balance](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

Each block below shows an error from this setup and the fix.

<details>
<summary>Cannot select model "claude-sonnet-5-5" because the AI Gateway model catalog this build read at ... has no context window for it.</summary>

eve doesn't know the context window of a `neon()` model, so the turn stops before the model call. Add the `modelContextWindowTokens` value from [Connect eve to the gateway](#connect-eve-to-the-gateway) to `agent/agent.ts`.

</details>

<details>
<summary>AI Gateway received no credentials.</summary>

eve wraps the gateway's 401 in this message, so the text doesn't show the gateway's own error. The gateway rejected the token in `.env`, which happens when the token was rotated, revoked, or written with a typo. Rotate the credential or write a new one, then restart `eve dev`, because eve reads `.env` only at startup.

</details>

<details>
<summary>Session not found.</summary>

The session belonged to an earlier `eve dev` process, whose sessions don't survive a restart. Create a new session, or use `eve build` and `eve start` for sessions that survive a restart.

</details>

<details>
<summary>Authorization is required for this route.</summary>

The `eve start` server returns this `401` when the request has no username and password. Send the `-u "eve:$EVE_PASSWORD"` flag with each request, and set `EVE_PASSWORD` in your shell from `.env`.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does eve call the embeddings endpoint?">
No. eve doesn't call an embedding model, so this guide doesn't use the embeddings endpoint.
</FaqItem>

<FaqItem question="Why not use the openai() or anthropic() helpers from eve?">
Those helpers accept only a model ID, and they read the provider's own key. They don't accept a base URL, so they can't point at the gateway. Use `neon()`, or a provider package that takes a `baseURL`.
</FaqItem>

<FaqItem question="Does the agent get shell access?">
eve gives every agent default tools, including `bash` and the file tools. According to eve's docs, `bash` runs in the agent's sandbox, and `defaultTools: false` in `agent/agent.ts` turns the optional defaults off. Add only the tools the agent needs, and require approval for tools that change data.
</FaqItem>

</Faq>

## Next steps

- Read the [eve documentation](https://eve.dev/docs) for the full list of agent files, tools, channels, and deployment options.
- Read the gateway endpoint references that this guide uses: [Chat completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), and [Gemini](/docs/ai-gateway/gemini).
- Read the [model catalog](/docs/ai-gateway/overview#available-models) for the model IDs and the [`@neon/ai-sdk-provider` package](https://www.npmjs.com/package/@neon/ai-sdk-provider) for the routing rules.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
