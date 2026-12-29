---
title: Use the Claude Agent SDK with Neon AI Gateway
subtitle: Connect the Claude Agent SDK for Python and TypeScript to Neon AI Gateway's Anthropic Messages endpoint and run Claude models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T02:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

The [Claude Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview) is Anthropic's library for building agents in Python and TypeScript. Your program calls `query()` with a prompt, and the SDK runs the same agent loop as Claude Code, with its built-in file and shell tools, permissions, sessions, subagents, and hooks.

The SDK starts the Claude Code CLI as a subprocess, and that CLI sends each model request. The CLI reads a base URL and a token from its environment. The SDK passes both values in an `env` option. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) at `<base>/anthropic`, so the SDK sends its requests there.

The SDK speaks only the Anthropic Messages API, so this guide covers Claude models. The SDK authenticates with one Neon credential. The gateway bills its usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to save the credential and the gateway URL in a `.env` file and load them in your program. You'll also run the primes task, add a custom tool, and use permissions, streaming, sessions, subagents, hooks, settings files, and a Lakebase Postgres session store.

## Demo

The tabs below show the Claude Agent SDK for Python 0.2.205 and TypeScript 0.3.358 running through the gateway on Linux.

<Tabs labels={["Python", "TypeScript", "Hooks", "Subagents"]}>

<TabItem>

**Python** shows `primes.py` on Sonnet 5.5. The agent writes `primes.mjs`, runs it with Node.js, and reports the output.

![Claude Agent SDK for Python running primes.py through Neon AI Gateway](https://cdn.neonapi.io/public/guides/claude-agent-sdk-neon-ai-gateway/claude-agent-sdk-neon-ai-gateway-python-primes.png)

</TabItem>

<TabItem>

**TypeScript** shows `primes.mjs` on the same model, run with the TypeScript package.

![Claude Agent SDK for TypeScript running primes.mjs through Neon AI Gateway](https://cdn.neonapi.io/public/guides/claude-agent-sdk-neon-ai-gateway/claude-agent-sdk-neon-ai-gateway-typescript-primes.png)

</TabItem>

<TabItem>

**Hooks** shows a `PreToolUse` hook printing each Bash command before the tool runs.

![Claude Agent SDK hook printing each Bash command before it runs](https://cdn.neonapi.io/public/guides/claude-agent-sdk-neon-ai-gateway/claude-agent-sdk-neon-ai-gateway-hooks.png)

</TabItem>

<TabItem>

**Subagents** shows the main agent calling the `prime-checker` subagent, which runs on Haiku 5.5 and reports back.

![Claude Agent SDK calling a prime-checker subagent through Neon AI Gateway](https://cdn.neonapi.io/public/guides/claude-agent-sdk-neon-ai-gateway/claude-agent-sdk-neon-ai-gateway-subagents.png)

</TabItem>

</Tabs>

## How the Claude Agent SDK uses the gateway

Your program passes the gateway's base URL and the token to the SDK in the `env` option. The SDK starts the bundled Claude Code CLI with those variables. The CLI sends each model request, with its tool definitions, to `/anthropic/v1/messages` on your branch's gateway host, and the gateway streams the reply back. When the model calls a built-in tool, the CLI runs it on your machine. When it calls a custom tool, your program runs the function and sends the result back.

<InlineSvg src="/docs/guides/claude-agent-sdk-neon-ai-gateway/claude-agent-sdk-neon-ai-gateway-flow.svg" title="Your Python or TypeScript program starts the Claude Agent SDK with the gateway base URL and token in its env option. The SDK runs the Claude Code CLI, which sends each model request with its tools to /anthropic/v1/messages on your branch's gateway host. The gateway streams the reply back, and a tool call runs in the CLI or in your program." />

## Prerequisites

- Python 3.13 or later with [uv](https://docs.astral.sh/uv/), or Node.js 22 or later with npm. The Python package bundles the Claude Code CLI, and the TypeScript package installs its CLI as an optional dependency, so you don't install Claude Code separately.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits).
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`.

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir claude-agent-sdk-neon && cd claude-agent-sdk-neon
neon link --project-name claude-agent-sdk --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Get the gateway URL

Run `neon env pull` to write the base URL for your branch's gateway host to `.env`, then limit the file to your user:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The CLI adds `/v1/messages` to the base URL it gets, so the code below sets `ANTHROPIC_BASE_URL` to `<base>/anthropic` without `/v1`. To look up the URL for a branch yourself, run `neon api /projects/<project-id>/branches/<branch-id>/ai_gateway`.

## Create a credential for the Agent SDK

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. Create one named `claude-agent-sdk` and append its token to `.env`:

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name claude-agent-sdk -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

The token goes straight from the CLI into the file, so it doesn't appear in your terminal or shell history. A separate credential for the SDK lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

To check which variables the file holds without printing the values, run `cut -d= -f1 .env`:

```bash filename="Terminal"
cut -d= -f1 .env
```

```text
NEON_AI_GATEWAY_BASE_URL
NEON_AI_GATEWAY_TOKEN
```

## Install the Agent SDK

Install the package in the project folder. For Python, create the project with uv and add the SDK, `python-dotenv` to load `.env`, and `psycopg` for the Postgres session store:

```bash filename="Terminal"
uv init --bare --python 3.13
uv add claude-agent-sdk python-dotenv "psycopg[binary]"
```

For TypeScript, install the SDK, `zod` for the custom tool input schema, and `pg` for the Postgres session store:

```bash filename="Terminal"
npm init -y
npm install @anthropic-ai/claude-agent-sdk zod pg
```

Node.js 22 reads `.env` with `--env-file`, so the TypeScript examples need no extra loader.

## Connect the SDK to the gateway

Both languages need one small module that builds the `env` option from the two variables. All the examples below import it, so the base URL and token are set in one place. The token stays in the environment, out of the code:

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="gateway.py"
import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")

def gateway_env() -> dict[str, str]:
    base = os.environ["NEON_AI_GATEWAY_BASE_URL"]
    token = os.environ["NEON_AI_GATEWAY_TOKEN"]
    return {
        "ANTHROPIC_BASE_URL": f"{base}/anthropic",
        "ANTHROPIC_AUTH_TOKEN": token,
    }

def work_dir() -> str:
    path = Path(__file__).parent / "work"
    path.mkdir(exist_ok=True)
    return str(path)
```

```javascript filename="gateway.mjs"
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';

export function gatewayEnv() {
  const base = process.env.NEON_AI_GATEWAY_BASE_URL;
  const token = process.env.NEON_AI_GATEWAY_TOKEN;
  return {
    ...process.env,
    ANTHROPIC_BASE_URL: `${base}/anthropic`,
    ANTHROPIC_AUTH_TOKEN: token,
  };
}

export function workDir() {
  const dir = join(dirname(fileURLToPath(import.meta.url)), 'work');
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function printText(message) {
  if (message.type !== 'assistant') return;
  for (const block of message.message.content) {
    if (block.type === 'text') console.log(block.text);
  }
}
```

</CodeTabs>

The [Python reference](https://code.claude.com/docs/en/agent-sdk/python) says the Python `env` option merges its values on top of the inherited environment. The [TypeScript reference](https://code.claude.com/docs/en/agent-sdk/typescript) says the TypeScript `env` option replaces the whole environment. That's why `gatewayEnv()` starts from `process.env` and adds the two Anthropic variables.

## Check the connection

The primes task is the first end-to-end check. The agent writes `primes.mjs` with the Write tool, runs it with the Bash tool, and reports the output. `allowed_tools` approves those two tools so the run doesn't pause for a prompt. It doesn't limit the agent to them.

<Admonition type="warning">
The agent can run shell commands and edit files as the user who starts the script. Run it only with prompts you trust, and use the permission options in the next section to limit what it can do.
</Admonition>

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="primes.py"
import asyncio

from claude_agent_sdk import AssistantMessage, ClaudeAgentOptions, ResultMessage, TextBlock, query

from gateway import gateway_env, work_dir

PROMPT = "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."

async def main() -> None:
    options = ClaudeAgentOptions(
        model="claude-sonnet-5-5",
        env=gateway_env(),
        cwd=work_dir(),
        allowed_tools=["Write", "Bash"],
        max_turns=6,
    )
    async for message in query(prompt=PROMPT, options=options):
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if isinstance(block, TextBlock):
                    print(block.text)
        elif isinstance(message, ResultMessage):
            print(f"Finished with {message.subtype}")

asyncio.run(main())
```

```javascript filename="primes.mjs"
import { query } from '@anthropic-ai/claude-agent-sdk';

import { gatewayEnv, printText, workDir } from './gateway.mjs';

const prompt = 'Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.';

for await (const message of query({
  prompt,
  options: {
    model: 'claude-sonnet-5-5',
    env: gatewayEnv(),
    cwd: workDir(),
    allowedTools: ['Write', 'Bash'],
    maxTurns: 6,
  },
})) {
  printText(message);
  if (message.type === 'result') console.log(`Finished with ${message.subtype}`);
}
```

</CodeTabs>

Run the script from the project folder. The Python script reads `.env` through `gateway.py`, and the TypeScript script gets the variables from `--env-file`:

```bash filename="Terminal"
uv run python primes.py
node --env-file=.env primes.mjs
```

The agent answers with the first 10 primes, from 2 to 29. The script then prints `Finished with success`, which is the `subtype` of the `ResultMessage` that the SDK sends when the run ends. According to the SDK reference, the other subtypes name the reasons a run stops early.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name              Principal Type  Scopes             Created At
nak_live_...                               claude-agent-sdk  user            ai_gateway:invoke  2026-12-28T10:02:41Z
```

## Choose a model

Pass the model ID in the `model` option. These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models | API                | Endpoint           |
| ------ | ------------------ | ------------------ |
| Claude | Anthropic Messages | `<base>/anthropic` |

The examples use `claude-sonnet-5-5`. The same code works with `claude-haiku-5-5`, `claude-opus-5-5`, and `claude-fable-5-2`. To use another Claude model, copy its ID from the catalog. Take the context window and output limits for that model from [neon.com/models.json](https://neon.com/models.json), not from the catalog page.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `claude-agent-sdk` token ID (`nak_live_...`) in the output of `neon credentials list`, then rotate it and write the new token into `.env`:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && grep -v '^NEON_AI_GATEWAY_TOKEN=' .env > .env.new \
  && echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env.new && mv .env.new .env && chmod 600 .env
```

The `[ -n "$TOKEN" ]` check keeps the saved token if the rotation fails, for example because of a wrong token ID. The old token stops working as soon as you rotate, so copy the new token into each place that reads `.env`, and start each script again.

To stop the agent from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After a revoke, the next model request fails with the error shown in the [troubleshooting](#troubleshooting) section. To connect again, create a new credential as described in [Create a credential for the Agent SDK](#create-a-credential-for-the-agent-sdk).

</Steps>

## Give the agent a tool

A custom tool is a Python or TypeScript function that your program runs when the model calls it. The SDK wraps it in an in-process MCP server, so the function runs inside your program and needs no separate process. The example below adds a `primes_up_to` tool and asks the agent to use it instead of writing code:

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="custom_tool.py"
import asyncio

from claude_agent_sdk import (
    AssistantMessage, ClaudeAgentOptions, ResultMessage, TextBlock, create_sdk_mcp_server, query, tool,
)

from gateway import gateway_env, work_dir

@tool("primes_up_to", "Return every prime number up to a limit", {"limit": int})
async def primes_up_to(args):
    limit = args["limit"]
    primes = [n for n in range(2, limit + 1) if all(n % d for d in range(2, int(n**0.5) + 1))]
    return {"content": [{"type": "text", "text": ", ".join(map(str, primes))}]}

primes_server = create_sdk_mcp_server(name="primes", version="1.0.0", tools=[primes_up_to])

async def main() -> None:
    options = ClaudeAgentOptions(
        model="claude-sonnet-5-5",
        env=gateway_env(),
        cwd=work_dir(),
        mcp_servers={"primes": primes_server},
        allowed_tools=["mcp__primes__primes_up_to"],
        max_turns=4,
    )
    prompt = "Use the primes_up_to tool to list the primes up to 30, then tell me the list."
    async for message in query(prompt=prompt, options=options):
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if isinstance(block, TextBlock):
                    print(block.text)
        elif isinstance(message, ResultMessage):
            print(f"Finished with {message.subtype}")

asyncio.run(main())
```

```javascript filename="custom-tool.mjs"
import { query, tool, createSdkMcpServer } from '@anthropic-ai/claude-agent-sdk';
import { z } from 'zod';

import { gatewayEnv, printText, workDir } from './gateway.mjs';

const primesUpTo = tool(
  'primes_up_to',
  'Return every prime number up to a limit',
  { limit: z.number().int() },
  async ({ limit }) => {
    const primes = [];
    for (let n = 2; n <= limit; n++) {
      if (primes.every((p) => n % p !== 0)) primes.push(n);
    }
    return { content: [{ type: 'text', text: primes.join(', ') }] };
  },
  { annotations: { readOnlyHint: true } },
);

const primesServer = createSdkMcpServer({ name: 'primes', version: '1.0.0', tools: [primesUpTo] });

for await (const message of query({
  prompt: 'Use the primes_up_to tool to list the primes up to 30, then tell me the list.',
  options: {
    model: 'claude-sonnet-5-5',
    env: gatewayEnv(),
    cwd: workDir(),
    mcpServers: { primes: primesServer },
    allowedTools: ['mcp__primes__primes_up_to'],
    maxTurns: 4,
  },
})) {
  printText(message);
  if (message.type === 'result') console.log(`Finished with ${message.subtype}`);
}
```

</CodeTabs>

The tool name the model sees is `mcp__primes__primes_up_to`, which combines the server name and the tool name. That full name goes in `allowed_tools`. Python's `@tool` decorator takes the name, a description, and an input schema. TypeScript's `tool()` function takes the same three values, with a Zod schema, and an optional `annotations` object that describes the tool. `readOnlyHint` tells the SDK that the tool doesn't change anything.

## Approve tool calls with a callback

The `permission_mode` option sets the default approval behavior. According to the [permissions reference](https://code.claude.com/docs/en/agent-sdk/permissions), the modes are `default`, `acceptEdits`, `plan`, `dontAsk`, `bypassPermissions`, and `auto`. In `default` mode, a tool call that isn't in `allowed_tools` goes to your `can_use_tool` callback, which returns an allow or a deny result. The callback below denies Bash commands that contain `rm`.

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="permissions.py"
import asyncio

from claude_agent_sdk import (
    AssistantMessage, ClaudeAgentOptions, PermissionResultAllow, PermissionResultDeny, ResultMessage,
    TextBlock, ToolPermissionContext, query,
)

from gateway import gateway_env, work_dir

async def can_use_tool(tool_name: str, tool_input: dict, context: ToolPermissionContext):
    command = tool_input.get("command", "")
    if tool_name == "Bash" and " rm " in f" {command} ":
        return PermissionResultDeny(message="Deleting files is not allowed in this run.")
    return PermissionResultAllow(updated_input=tool_input)

async def main() -> None:
    options = ClaudeAgentOptions(
        model="claude-sonnet-5-5",
        env=gateway_env(),
        cwd=work_dir(),
        permission_mode="default",
        can_use_tool=can_use_tool,
        max_turns=6,
    )
    prompt = "Create notes.txt with one line of text, then delete it with rm and tell me what happened."
    async for message in query(prompt=prompt, options=options):
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if isinstance(block, TextBlock):
                    print(block.text)
        elif isinstance(message, ResultMessage):
            print(f"Finished with {message.subtype}")

asyncio.run(main())
```

```javascript filename="permissions.mjs"
import { query } from '@anthropic-ai/claude-agent-sdk';

import { gatewayEnv, printText, workDir } from './gateway.mjs';

async function canUseTool(toolName, input) {
  const command = input.command ?? '';
  if (toolName === 'Bash' && ` ${command} `.includes(' rm ')) {
    return { behavior: 'deny', message: 'Deleting files is not allowed in this run.' };
  }
  return { behavior: 'allow', updatedInput: input };
}

const prompt = 'Create notes.txt with one line of text, then delete it with rm and tell me what happened.';

async function* oneMessage() {
  yield { type: 'user', message: { role: 'user', content: prompt }, parent_tool_use_id: null, session_id: 'default' };
}

for await (const message of query({
  prompt: oneMessage(),
  options: {
    model: 'claude-sonnet-5-5',
    env: gatewayEnv(),
    cwd: workDir(),
    permissionMode: 'default',
    canUseTool,
    maxTurns: 6,
  },
})) {
  printText(message);
  if (message.type === 'result') console.log(`Finished with ${message.subtype}`);
}
```

</CodeTabs>

The callback runs only when the permission flow reaches a prompt. A tool listed in `allowed_tools` skips it, so leave a tool out of that list if you want the callback to decide. The TypeScript example passes the prompt through an async generator, which is the streaming input form.

When the callback denies a call, the agent sees the message from the deny result. The reply then explains what it couldn't do.

## Stream the reply

Set `include_partial_messages` to get the reply as it arrives. The SDK then sends `StreamEvent` messages that carry the raw Anthropic streaming events, and the text arrives in `content_block_delta` events:

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="stream.py"
import asyncio

from claude_agent_sdk import ClaudeAgentOptions, ResultMessage, StreamEvent, query

from gateway import gateway_env, work_dir

async def main() -> None:
    options = ClaudeAgentOptions(
        model="claude-sonnet-5-5",
        env=gateway_env(),
        cwd=work_dir(),
        include_partial_messages=True,
        max_turns=1,
    )
    prompt = "Explain in three sentences why the sky is blue."
    async for message in query(prompt=prompt, options=options):
        if isinstance(message, StreamEvent):
            event = message.event
            if event.get("type") == "content_block_delta" and event["delta"].get("type") == "text_delta":
                print(event["delta"]["text"], end="", flush=True)
        elif isinstance(message, ResultMessage):
            print()
            print(f"Finished with {message.subtype}")

asyncio.run(main())
```

```javascript filename="stream.mjs"
import { query } from '@anthropic-ai/claude-agent-sdk';

import { gatewayEnv, workDir } from './gateway.mjs';

for await (const message of query({
  prompt: 'Explain in three sentences why the sky is blue.',
  options: {
    model: 'claude-sonnet-5-5',
    env: gatewayEnv(),
    cwd: workDir(),
    includePartialMessages: true,
    maxTurns: 1,
  },
})) {
  if (message.type === 'stream_event') {
    const event = message.event;
    if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
      process.stdout.write(event.delta.text);
    }
  } else if (message.type === 'result') {
    console.log(`\nFinished with ${message.subtype}`);
  }
}
```

</CodeTabs>

Use streaming when the reader should see the text while it's still being written. Without the option, each reply arrives as complete messages.

## Resume a session

A session keeps the conversation history, so a follow-up question can refer to earlier turns. The Python `ClaudeSDKClient` keeps one session open across several `client.query()` calls. The TypeScript example stores the session ID from the result message and passes it to `resume` on the next call, which is the same mechanism the Python example uses across separate queries:

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="sessions.py"
import asyncio

from claude_agent_sdk import (
    AssistantMessage, ClaudeAgentOptions, ClaudeSDKClient, ResultMessage, SystemMessage, TextBlock, query,
)

from gateway import gateway_env, work_dir

def options(**extra) -> ClaudeAgentOptions:
    return ClaudeAgentOptions(
        model="claude-sonnet-5-5",
        env=gateway_env(),
        cwd=work_dir(),
        allowed_tools=["Read", "Write", "Edit", "Bash"],
        max_turns=6,
        **extra,
    )

def print_text(message) -> None:
    if isinstance(message, AssistantMessage):
        for block in message.content:
            if isinstance(block, TextBlock):
                print(block.text)

async def main() -> None:
    async with ClaudeSDKClient(options=options()) as client:
        await client.query("Create primes.mjs that prints the first 10 prime numbers and run it with node.")
        async for message in client.receive_response():
            print_text(message)

        await client.query("Change primes.mjs to print the first 20 primes and run it again.")
        async for message in client.receive_response():
            print_text(message)

    session_id = None
    async for message in query(prompt="Remember the word 'harbor' and reply with OK.", options=options()):
        if isinstance(message, SystemMessage) and message.subtype == "init":
            session_id = message.data.get("session_id")
    print(f"Session ID: {session_id}")

    async for message in query(
        prompt="What word did I ask you to remember?",
        options=options(resume=session_id),
    ):
        print_text(message)

asyncio.run(main())
```

```javascript filename="sessions.mjs"
import { query } from '@anthropic-ai/claude-agent-sdk';

import { gatewayEnv, printText, workDir } from './gateway.mjs';

const baseOptions = {
  model: 'claude-sonnet-5-5',
  env: gatewayEnv(),
  cwd: workDir(),
  allowedTools: ['Read', 'Write', 'Edit', 'Bash'],
  maxTurns: 6,
};

async function ask(prompt, extra = {}) {
  let sessionId;
  for await (const message of query({ prompt, options: { ...baseOptions, ...extra } })) {
    printText(message);
    if (message.type === 'result') sessionId = message.session_id;
  }
  return sessionId;
}

const sessionId = await ask("Create primes.mjs that prints the first 10 prime numbers and run it with node.");
console.log(`Session ID: ${sessionId}`);
await ask('Change primes.mjs to print the first 20 primes and run it again.', { resume: sessionId });
```

</CodeTabs>

The Python example saves the session ID from the `init` system message and resumes it in a second query, which then recalls the word from the first turn. The SDK keeps session transcripts as JSONL files under `~/.claude/projects/`, in a folder named after the working directory. Set `CLAUDE_CONFIG_DIR` in the `env` option to use another config directory.

## Run subagents

A subagent is a second agent that the main agent starts for a focused part of the task. Define it with a description, a system prompt, the tools it can use, and a model. The main agent calls it through the `Agent` tool, and the subagent's own model requests go to the gateway as well:

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="subagents.py"
import asyncio

from claude_agent_sdk import (
    AgentDefinition, AssistantMessage, ClaudeAgentOptions, ResultMessage, TextBlock, ToolUseBlock, query,
)

from gateway import gateway_env, work_dir

prime_checker = AgentDefinition(
    description="Checks whether numbers are prime by running a short Node.js command.",
    prompt="You check primality. Run one node command that tests each number, then report yes or no for each.",
    tools=["Bash"],
    model="claude-haiku-5-5",
)

async def main() -> None:
    options = ClaudeAgentOptions(
        model="claude-sonnet-5-5",
        env=gateway_env(),
        cwd=work_dir(),
        agents={"prime-checker": prime_checker},
        allowed_tools=["Agent", "Bash"],
        max_turns=8,
    )
    prompt = "Use the prime-checker agent to check whether 91, 97, and 101 are prime, then report the result."
    async for message in query(prompt=prompt, options=options):
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if isinstance(block, ToolUseBlock):
                    print(f"Tool call: {block.name} {block.input.get('subagent_type', '')}".rstrip())
                elif isinstance(block, TextBlock):
                    print(block.text)
        elif isinstance(message, ResultMessage):
            print(f"Finished with {message.subtype}")

asyncio.run(main())
```

```javascript filename="subagents.mjs"
import { query } from '@anthropic-ai/claude-agent-sdk';

import { gatewayEnv, printText, workDir } from './gateway.mjs';

for await (const message of query({
  prompt: 'Use the prime-checker agent to check whether 91, 97, and 101 are prime, then report the result.',
  options: {
    model: 'claude-sonnet-5-5',
    env: gatewayEnv(),
    cwd: workDir(),
    agents: {
      'prime-checker': {
        description: 'Checks whether numbers are prime by running a short Node.js command.',
        prompt: 'You check primality. Run one node command that tests each number, then report yes or no for each.',
        tools: ['Bash'],
        model: 'claude-haiku-5-5',
      },
    },
    allowedTools: ['Agent', 'Bash'],
    maxTurns: 8,
  },
})) {
  if (message.type === 'assistant') {
    for (const block of message.message.content) {
      if (block.type === 'tool_use') {
        console.log(`Tool call: ${block.name} ${block.input.subagent_type ?? ''}`.trimEnd());
      }
    }
  }
  printText(message);
  if (message.type === 'result') console.log(`Finished with ${message.subtype}`);
}
```

</CodeTabs>

The example gives the subagent `claude-haiku-5-5`, so its requests use a different model from the main agent. Add `Agent` to `allowed_tools`, as the example does, so the main agent can start the subagent.

## Run hooks on tool calls

A hook is a function that the SDK calls at a point in the agent loop. The `PreToolUse` event runs before a tool call, and the matcher picks which tools it applies to. The example below logs each Bash command and lets it run:

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="hooks.py"
import asyncio

from claude_agent_sdk import AssistantMessage, ClaudeAgentOptions, HookMatcher, ResultMessage, TextBlock, query

from gateway import gateway_env, work_dir

async def log_bash(input_data, tool_use_id, context):
    print(f"[hook] PreToolUse Bash: {input_data['tool_input']['command']}")
    return {}

async def main() -> None:
    options = ClaudeAgentOptions(
        model="claude-sonnet-5-5",
        env=gateway_env(),
        cwd=work_dir(),
        allowed_tools=["Write", "Bash"],
        hooks={"PreToolUse": [HookMatcher(matcher="Bash", hooks=[log_bash])]},
        max_turns=6,
    )
    prompt = "Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
    async for message in query(prompt=prompt, options=options):
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if isinstance(block, TextBlock):
                    print(block.text)
        elif isinstance(message, ResultMessage):
            print(f"Finished with {message.subtype}")

asyncio.run(main())
```

```javascript filename="hooks.mjs"
import { query } from '@anthropic-ai/claude-agent-sdk';

import { gatewayEnv, printText, workDir } from './gateway.mjs';

async function logBash(input) {
  console.log(`[hook] PreToolUse Bash: ${input.tool_input.command}`);
  return {};
}

for await (const message of query({
  prompt: 'Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.',
  options: {
    model: 'claude-sonnet-5-5',
    env: gatewayEnv(),
    cwd: workDir(),
    allowedTools: ['Write', 'Bash'],
    hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [logBash] }] },
    maxTurns: 6,
  },
})) {
  printText(message);
  if (message.type === 'result') console.log(`Finished with ${message.subtype}`);
}
```

</CodeTabs>

A hook can also return a `permissionDecision` of `deny` with a reason. The SDK then skips the tool call, and the agent gets the reason back. The [hooks reference](https://code.claude.com/docs/en/agent-sdk/hooks) lists the other events, such as `PostToolUse` and `SubagentStop`.

## Load settings files

The SDK reads settings files from the Claude Code locations, which are the user, project, and local settings. The `setting_sources` option in Python and `settingSources` in TypeScript choose which of them load. The example below puts an environment variable in a project settings file. With the project source loaded, the Bash tool sees the variable. With an empty list, it doesn't.

Create the file in the `work` folder, which the examples use as their working directory:

```json filename="work/.claude/settings.json"
{
  "env": {
    "CAS_TEAM": "docs"
  }
}
```

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="settings.py"
import asyncio

from claude_agent_sdk import AssistantMessage, ClaudeAgentOptions, ResultMessage, TextBlock, query

from gateway import gateway_env, work_dir

PROMPT = 'Run this command and tell me its output: echo "team=${CAS_TEAM:-unset}"'

async def ask(label: str, setting_sources: list[str]) -> None:
    options = ClaudeAgentOptions(
        model="claude-sonnet-5-5",
        env=gateway_env(),
        cwd=work_dir(),
        setting_sources=setting_sources,
        allowed_tools=["Bash"],
        max_turns=3,
    )
    print(f"--- {label}: setting_sources={setting_sources}")
    async for message in query(prompt=PROMPT, options=options):
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if isinstance(block, TextBlock):
                    print(block.text)
        elif isinstance(message, ResultMessage):
            print(f"Finished with {message.subtype}")

async def main() -> None:
    await ask("project settings loaded", ["project"])
    await ask("settings disabled", [])

asyncio.run(main())
```

```javascript filename="settings.mjs"
import { query } from '@anthropic-ai/claude-agent-sdk';

import { gatewayEnv, printText, workDir } from './gateway.mjs';

const prompt = 'Run this command and tell me its output: echo "team=${CAS_TEAM:-unset}"';

async function ask(label, settingSources) {
  console.log(`--- ${label}: settingSources=${JSON.stringify(settingSources)}`);
  for await (const message of query({
    prompt,
    options: {
      model: 'claude-sonnet-5-5',
      env: gatewayEnv(),
      cwd: workDir(),
      settingSources,
      allowedTools: ['Bash'],
      maxTurns: 3,
    },
  })) {
    printText(message);
    if (message.type === 'result') console.log(`Finished with ${message.subtype}`);
  }
}

await ask('project settings loaded', ['project']);
await ask('settings disabled', []);
```

</CodeTabs>

Leave the option out to load all three sources, which is the default. That default also loads a project's `.claude/settings.json` hooks, so a hook in a cloned repository runs too. Pass an empty list when you run code from a folder you don't trust. Set it to an empty list to ignore all settings files, including `~/.claude/settings.json` on your machine. Keep the gateway variables in the `env` option, so the example reads them from one place.

## Store sessions in Postgres on Neon

By default, the SDK keeps each session's transcript on local disk. A session store adapter copies each transcript entry to your own storage while the session runs. When a session resumes on a machine without the local file, the SDK loads the transcript from that storage. The adapter below keeps the entries in a Postgres table on the same Neon project. Add the connection string to `.env`:

```bash filename="Terminal"
neon env pull --env DATABASE_URL --file .env
```

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="pg_session_store.py"
import os
from typing import Any

import psycopg
from psycopg.types.json import Jsonb

SETUP_SQL = """
create table if not exists cas_session_entries (
  id bigserial primary key,
  project_key text not null,
  session_id text not null,
  subpath text not null default '',
  uuid text,
  entry jsonb not null,
  created_at timestamptz not null default now()
);
create unique index if not exists cas_session_entries_uuid
  on cas_session_entries (project_key, session_id, subpath, uuid) where uuid is not null;
create index if not exists cas_session_entries_lookup
  on cas_session_entries (project_key, session_id, subpath, id);
"""

class PostgresSessionStore:
    def __init__(self, conn: psycopg.AsyncConnection) -> None:
        self.conn = conn

    @classmethod
    async def connect(cls) -> "PostgresSessionStore":
        conn = await psycopg.AsyncConnection.connect(os.environ["DATABASE_URL"], autocommit=False)
        async with conn.cursor() as cur:
            await cur.execute(SETUP_SQL)
        await conn.commit()
        return cls(conn)

    async def append(self, key: dict[str, Any], entries: list[dict[str, Any]]) -> None:
        async with self.conn.cursor() as cur:
            for entry in entries:
                await cur.execute(
                    "insert into cas_session_entries (project_key, session_id, subpath, uuid, entry) "
                    "values (%s, %s, %s, %s, %s) on conflict do nothing",
                    (key["project_key"], key["session_id"], key.get("subpath", ""), entry.get("uuid"), Jsonb(entry)),
                )
        await self.conn.commit()

    async def load(self, key: dict[str, Any]) -> list[dict[str, Any]] | None:
        async with self.conn.cursor() as cur:
            await cur.execute(
                "select entry from cas_session_entries "
                "where project_key = %s and session_id = %s and subpath = %s order by id",
                (key["project_key"], key["session_id"], key.get("subpath", "")),
            )
            rows = await cur.fetchall()
        return [row[0] for row in rows] or None

    async def list_sessions(self, project_key: str) -> list[dict[str, Any]]:
        async with self.conn.cursor() as cur:
            await cur.execute(
                "select session_id, (extract(epoch from max(created_at)) * 1000)::bigint "
                "from cas_session_entries where project_key = %s and subpath = '' group by session_id",
                (project_key,),
            )
            rows = await cur.fetchall()
        return [{"session_id": sid, "mtime": int(mtime)} for sid, mtime in rows]

    async def delete(self, key: dict[str, Any]) -> None:
        async with self.conn.cursor() as cur:
            await cur.execute(
                "delete from cas_session_entries where project_key = %s and session_id = %s and subpath = %s",
                (key["project_key"], key["session_id"], key.get("subpath", "")),
            )
        await self.conn.commit()
```

```javascript filename="pg-session-store.mjs"
import pg from 'pg';

const SETUP_SQL = `
create table if not exists cas_session_entries (
  id bigserial primary key,
  project_key text not null,
  session_id text not null,
  subpath text not null default '',
  uuid text,
  entry jsonb not null,
  created_at timestamptz not null default now()
);
create unique index if not exists cas_session_entries_uuid
  on cas_session_entries (project_key, session_id, subpath, uuid) where uuid is not null;
create index if not exists cas_session_entries_lookup
  on cas_session_entries (project_key, session_id, subpath, id);
`;

export async function createPgSessionStore() {
  const url = new URL(process.env.DATABASE_URL);
  url.searchParams.set('sslmode', 'verify-full');
  const client = new pg.Client({ connectionString: url.toString() });
  await client.connect();
  await client.query(SETUP_SQL);

  return {
    async append(key, entries) {
      for (const entry of entries) {
        await client.query(
          `insert into cas_session_entries (project_key, session_id, subpath, uuid, entry)
           values ($1, $2, $3, $4, $5) on conflict do nothing`,
          [key.projectKey, key.sessionId, key.subpath ?? '', entry.uuid ?? null, JSON.stringify(entry)],
        );
      }
    },
    async load(key) {
      const { rows } = await client.query(
        `select entry from cas_session_entries
         where project_key = $1 and session_id = $2 and subpath = $3 order by id`,
        [key.projectKey, key.sessionId, key.subpath ?? ''],
      );
      return rows.length ? rows.map((row) => row.entry) : null;
    },
    async listSessions(projectKey) {
      const { rows } = await client.query(
        `select session_id, (extract(epoch from max(created_at)) * 1000)::bigint as mtime
         from cas_session_entries where project_key = $1 and subpath = '' group by session_id`,
        [projectKey],
      );
      return rows.map((row) => ({ sessionId: row.session_id, mtime: Number(row.mtime) }));
    },
    async delete(key) {
      await client.query(
        `delete from cas_session_entries where project_key = $1 and session_id = $2 and subpath = $3`,
        [key.projectKey, key.sessionId, key.subpath ?? ''],
      );
    },
    close: () => client.end(),
  };
}
```

</CodeTabs>

The store creates its table the first time it connects. Each entry keeps its `uuid` in a column with a unique index, so a retried write doesn't store the same entry twice. The session example below runs the first turn with one config directory and resumes it with a second, empty one. The second run has no local transcript, so it reads the session from the database:

<CodeTabs labels={["Python", "TypeScript"]}>

```python filename="session_store.py"
import asyncio
import os
import tempfile

from claude_agent_sdk import ClaudeAgentOptions, ResultMessage, TextBlock, AssistantMessage, query

from gateway import gateway_env, work_dir
from pg_session_store import PostgresSessionStore

def options(store, config_dir: str, **extra) -> ClaudeAgentOptions:
    env = gateway_env() | {"CLAUDE_CONFIG_DIR": config_dir}
    return ClaudeAgentOptions(
        model="claude-sonnet-5-5",
        env=env,
        cwd=work_dir(),
        session_store=store,
        allowed_tools=["Read"],
        max_turns=3,
        **extra,
    )

async def main() -> None:
    store = await PostgresSessionStore.connect()
    first_config = tempfile.mkdtemp(prefix="cas-config-a-")
    session_id = None
    async for message in query(prompt="Remember the word 'lantern' and reply with OK.", options=options(store, first_config)):
        if isinstance(message, ResultMessage):
            session_id = message.session_id
    print(f"Saved session {session_id}")

    second_config = tempfile.mkdtemp(prefix="cas-config-b-")
    async for message in query(
        prompt="What word did I ask you to remember?",
        options=options(store, second_config, resume=session_id),
    ):
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if isinstance(block, TextBlock):
                    print(block.text)
    await store.conn.close()

asyncio.run(main())
```

```javascript filename="session-store.mjs"
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { query } from '@anthropic-ai/claude-agent-sdk';

import { createPgSessionStore } from './pg-session-store.mjs';
import { gatewayEnv, printText, workDir } from './gateway.mjs';

function options(store, configDir, extra = {}) {
  return {
    model: 'claude-sonnet-5-5',
    env: { ...gatewayEnv(), CLAUDE_CONFIG_DIR: configDir },
    cwd: workDir(),
    sessionStore: store,
    allowedTools: ['Read'],
    maxTurns: 3,
    ...extra,
  };
}

const store = await createPgSessionStore();
let sessionId;
for await (const message of query({
  prompt: "Remember the word 'lantern' and reply with OK.",
  options: options(store, mkdtempSync(join(tmpdir(), 'cas-config-a-'))),
})) {
  if (message.type === 'result') sessionId = message.session_id;
}
console.log(`Saved session ${sessionId}`);

for await (const message of query({
  prompt: 'What word did I ask you to remember?',
  options: options(store, mkdtempSync(join(tmpdir(), 'cas-config-b-')), { resume: sessionId }),
})) {
  printText(message);
}
await store.close();
```

</CodeTabs>

Run the store example with `uv run python session_store.py` or `node --env-file=.env session-store.mjs`. The reply names the word from the first turn. The SDK's reference says the store owns retention, so delete the rows for a session in your own cleanup job when it should expire.

## Run the SDK in scripts and CI

The examples read the gateway variables from the environment, and `python-dotenv` doesn't overwrite a variable that's already set. A CI job can therefore set `NEON_AI_GATEWAY_BASE_URL` and `NEON_AI_GATEWAY_TOKEN` as secrets and skip `.env` altogether. Create a separate credential for each runner, store its token as a secret, and run one of the scripts:

```bash filename="ci/run-primes.sh"
#!/bin/sh
set -eu
uv run python primes.py
```

Set `max_turns` to stop a run that loops. According to the [Agent SDK reference](https://code.claude.com/docs/en/agent-sdk/overview), `max_budget_usd` in Python and `maxBudgetUsd` in TypeScript stop a run once it reaches a spend limit you choose.

## Usage limits

Each request includes the system prompt, the tool definitions, and the conversation so far. A long session with Opus or Fable can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). A subagent adds requests of its own, so a task with several subagents uses more of the limit than a single agent does. When a limit applies, the gateway returns a `429`, and the run can fail. Start it again once the minute resets.

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>`Claude Code returned an error result: API Error: 400 model "gpt-5-5" is not available on the anthropic_messages endpoint (exit code: 1)`</summary>

The SDK sends requests only to the Anthropic Messages endpoint, which serves Claude models. Switch the `model` option to a Claude model from the list in [Choose a model](#choose-a-model).

</details>

<details>
<summary>KeyError: 'NEON_AI_GATEWAY_BASE_URL'</summary>

The program can't find the gateway URL in its environment. For Python, check that `.env` sits next to `gateway.py` and has the `NEON_AI_GATEWAY_BASE_URL` line. For TypeScript, start the script with `node --env-file=.env`, from the folder that holds `.env`.

</details>

<details>
<summary>`Claude Code returned an error result: Not logged in · Please run /login (exit code: 1)`</summary>

The gateway rejected the token because its credential was revoked. The CLI reports that failure as a login problem, so running `/login` doesn't fix it. Create a new credential with the steps in [Create a credential for the Agent SDK](#create-a-credential-for-the-agent-sdk), and write its token to `.env`.

</details>

<details>
<summary>`Claude Code returned an error result: There's an issue with the selected model (claude-sonnet-5-5). It may not exist or you may not have access to it. (exit code: 1)`</summary>

The base URL ends in `/v1`. Remove `/v1` so the base URL ends in `/anthropic`. With `/v1` in the base URL, the SDK requests `/anthropic/v1/v1/messages`, and the gateway answers that path with a `404`. The SDK reports the failure as a model error.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need an Anthropic API key or a Claude subscription to use the SDK with Neon AI Gateway?">
No. The SDK sends the Neon token as `ANTHROPIC_AUTH_TOKEN`, and the gateway bills the requests to your prepaid balance. The Agent SDK overview also says Anthropic doesn't allow third-party developers to offer claude.ai login unless it's approved, so use the token path in this guide.
</FaqItem>

<FaqItem question="Can the SDK use GPT models through the gateway?">
No. The SDK speaks the Anthropic Messages API, and the gateway serves GPT models on the Chat Completions and Responses endpoints. Passing a GPT model ID returns the 400 error in the troubleshooting section.
</FaqItem>

<FaqItem question="Does the SDK read my Claude Code settings file?">
By default, yes. Set `setting_sources` in Python or `settingSources` in TypeScript to choose which settings files load, as the [Load settings files](#load-settings-files) section shows.
</FaqItem>

<FaqItem question="What happens to the code the SDK sends to the gateway?">
The SDK sends your prompts and the contents of the files the agent reads as part of each request. For information on what Databricks and Anthropic might store, see [AI Gateway data retention](/docs/ai-gateway/data-retention).
</FaqItem>

</Faq>

## Next steps

- Read the [Claude Agent SDK reference](https://code.claude.com/docs/en/agent-sdk/overview) for the full list of options, message types, and hook events.
- Read the [Anthropic Messages endpoint reference](/docs/ai-gateway/anthropic-messages) for the request format and supported models.
- See the [Claude Code guide](/guides/claude-code-neon-ai-gateway) for the Claude Code CLI and its settings files.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
