---
title: Use Harbor with Neon AI Gateway
subtitle: Run Harbor agent evaluations with Claude Code and Codex through Neon AI Gateway's Anthropic Messages and OpenAI Responses endpoints, with one Neon credential for the models.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-21T21:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Harbor](https://harborframework.com/) is a framework from the creators of Terminal-Bench for evaluating agents and language models. It runs each task in a Docker sandbox, starts an agent such as Claude Code or Codex inside it, and checks the result with the task's tests.

Harbor doesn't send model requests, but the agent in each sandbox does and needs the gateway address and a credential. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) for Claude models and an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses) for GPT models. Claude Code uses the first endpoint, and Codex uses the second.

One Neon credential covers both endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to pass the credential to Harbor's agent phase, run one task with Claude Code and one with Codex, and check the results in Harbor's viewer. You'll also choose models, add a verifier credential, and run Harbor in scripts and CI.

## Demo

The tabs below show Harbor 0.29.0 running Claude Code through the gateway on Linux.

<Tabs labels={["Run", "Results", "Trajectory"]}>

<TabItem>

**Run** shows the summary that `harbor run` prints after one task. The reward is `1.0`, which means the task's test passed.

![Harbor run summary showing one trial with reward 1.0 for claude-haiku-5-5](https://cdn.neonapi.io/public/guides/harbor-neon-ai-gateway/harbor-neon-ai-gateway-run.png)

</TabItem>

<TabItem>

**Results** shows the job in `harbor view`, with the trial's reward and cost.

![Harbor viewer job page listing one rollout for claude-sonnet-5-5 with reward 1.00](https://cdn.neonapi.io/public/guides/harbor-neon-ai-gateway/harbor-neon-ai-gateway-results.png)

</TabItem>

<TabItem>

**Trajectory** shows the trial's steps. The first step is the instruction, and the next step is the agent writing `primes.mjs` through Claude Code's tools.

![Harbor viewer trajectory for one trial showing the instruction and the file write step](https://cdn.neonapi.io/public/guides/harbor-neon-ai-gateway/harbor-neon-ai-gateway-trajectory.png)

</TabItem>

</Tabs>

## How Harbor uses the gateway

Harbor reads the token from its own environment. You pass it to the agent with `--ae`. Harbor starts a Docker sandbox for the task, and the agent inside it sends each model request with its tools to your branch's gateway host. When the reply is a tool call, the agent runs the tool inside the sandbox and sends the output in the next request. The tests then check the files in the sandbox:

<InlineSvg src="/docs/guides/harbor-neon-ai-gateway/harbor-neon-ai-gateway-flow.svg" title="Harbor on your machine reads a Neon AI Gateway token from your keychain or a token file, which you pass to the agent as an environment variable. Harbor starts a Docker task sandbox where the agent, such as Claude Code or Codex, runs and checks the result with the tests. The agent sends each model request with its tools to your branch's gateway host: Claude models to /anthropic/v1/messages and GPT models to /openai/v1/responses. The gateway streams the reply back to the sandbox." />

## Prerequisites

- Python 3.12 or later and [uv](https://docs.astral.sh/uv/getting-started/installation/). Install Harbor with `uv tool install --upgrade harbor`, then run `harbor --version` to check the installed version. Harbor's [installation docs](https://harborframework.com/docs) list other install methods.
- [Docker](https://docs.docker.com/get-docker/), running. Harbor starts each task in a Docker container.
- [Claude Code](https://code.claude.com/docs/en/setup) and [Codex](https://github.com/openai/codex) don't need to be installed on your machine. Harbor installs each agent in the sandbox.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir harbor-neon && cd harbor-neon
neon link --project-name harbor --region-id aws-us-east-2
```

`neon link` writes a `.neon` file, so the commands that follow know which project and branch to use. New projects have AI Gateway turned on by default. To use an existing project, run `neon link` without flags and choose it.

## Create a credential for Harbor

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `harbor` and save its token in one command, so the token doesn't appear in your terminal or shell history:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
security add-generic-password -U -a "$USER" -s neon-ai-gateway \
  -w "$(neon credentials create --scope ai_gateway:invoke --name harbor -o yaml | awk '/^api_token:/ {print $2}')"
```

The command saves the token in your login keychain as the `neon-ai-gateway` item.

</TabItem>

<TabItem>

```bash filename="Terminal"
(umask 077; neon credentials create --scope ai_gateway:invoke --name harbor -o yaml \
  | awk '/^api_token:/ {print $2}' > ~/.neon-ai-gateway-token)
```

The command saves the token to `~/.neon-ai-gateway-token`, which only your user can read.

</TabItem>

</Tabs>

New projects also have a `Default AI gateway credential`, but a separate credential for Harbor lets you rotate or revoke it without affecting the default or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` to get the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
Project           harbor (silent-hill-74650667)
Branch            main (br-autumn-wind-bok9u3k0)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-autumn-wind-bok9u3k0-api.ai.c-11.us-east-2.aws.neon.tech"
}
```

Each agent uses a different path on that base URL. Claude Code uses `base_url` with `/anthropic` added, and Codex uses `base_url` with `/openai/v1` added. The examples below use the branch from the output above, so replace the host with your own `base_url`.

## Export the token for the agent

Harbor reads the token from its own environment, so export it before you run `harbor`. On macOS, read it from the keychain:

```bash filename="Terminal"
export NEON_AI_GATEWAY_TOKEN="$(security find-generic-password -a "$USER" -s neon-ai-gateway -w)"
```

On Linux and WSL, read it from the token file:

```bash filename="Terminal"
export NEON_AI_GATEWAY_TOKEN="$(cat ~/.neon-ai-gateway-token)"
```

Pass the variable to `--ae` as the template `'ANTHROPIC_API_KEY=${NEON_AI_GATEWAY_TOKEN}'`, with single quotes so the shell leaves it alone. Harbor replaces the template with the token when it starts the agent. Use the template, not the token: a token written into the command, as in `--ae "ANTHROPIC_API_KEY=$NEON_AI_GATEWAY_TOKEN"`, leaves its first four and last three characters in `config.json`. The template doesn't. For more on how Harbor passes variables, see [environment variables](https://harborframework.com/docs/jobs/environment-variables).

## Create a task

Harbor runs tasks from folders. This task asks the agent to write a Node.js script and run it. The test checks that the script prints the first 10 primes.

Create a folder named `hb-primes` with this layout:

```text
hb-primes/
├── environment/
│   └── Dockerfile
├── instruction.md
├── task.toml
└── tests/
    └── test.sh
```

The agent gets the instruction, and the sandbox image comes from the Dockerfile:

```text filename="hb-primes/instruction.md"
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

```dockerfile filename="hb-primes/environment/Dockerfile"
FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends curl git ripgrep procps \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
```

```toml filename="hb-primes/task.toml"
schema_version = "1.1"

[task]
name = "local/hb-primes"
description = "Print the first 10 primes with a Node.js script."

[verifier]
timeout_sec = 120.0

[agent]
timeout_sec = 600.0

[environment]
build_timeout_sec = 900.0
```

The test passes when `primes.mjs` prints the expected numbers. If the run sets a verifier token, the test also needs that token to get a model reply, as in [Add a verifier credential](#add-a-verifier-credential). The test writes `1` or `0` to `/logs/verifier/reward.txt`, and Harbor reads that file as the reward.

```bash filename="hb-primes/tests/test.sh"
#!/bin/bash
# Passes when /app/primes.mjs prints the first 10 primes. When NEON_VERIFIER_TOKEN is set,
# the token also has to get a model reply.
mkdir -p /logs/verifier
ok=1
if ! [ -f /app/primes.mjs ] || [ "$(node /app/primes.mjs | grep -oE '[0-9]+' | tr '\n' ' ' | sed 's/ *$//')" != "2 3 5 7 11 13 17 19 23 29" ]; then
  ok=0
fi
if [ -n "${NEON_VERIFIER_TOKEN:-}" ]; then
  curl -s -m 60 "${NEON_VERIFIER_BASE_URL}/anthropic/v1/messages" \
    -H "x-api-key: ${NEON_VERIFIER_TOKEN}" -H "anthropic-version: 2023-06-01" -H "content-type: application/json" \
    -d '{"model":"claude-haiku-5-5","max_tokens":5,"messages":[{"role":"user","content":"Reply with ok"}]}' | grep -q '"type":"message"' || ok=0
fi
echo "$ok" > /logs/verifier/reward.txt
```

## Run the task with Claude Code

Run the task from the folder that contains `hb-primes`. The `--ae` values set the agent's environment, and `--n-tasks 1` limits the run to one task:

```bash filename="Terminal"
harbor run \
  --path ./hb-primes \
  --agent claude-code \
  --model claude-haiku-5-5 \
  --ae 'ANTHROPIC_API_KEY=${NEON_AI_GATEWAY_TOKEN}' \
  --ae "ANTHROPIC_BASE_URL=https://br-autumn-wind-bok9u3k0-api.ai.c-11.us-east-2.aws.neon.tech/anthropic" \
  --n-tasks 1
```

Claude Code uses `ANTHROPIC_API_KEY` for the token and `ANTHROPIC_BASE_URL` for the endpoint, and you pass the gateway's model ID to `--model` with no provider prefix. When the run finishes, Harbor prints a reward table, and a reward of `1.0` means the test passed.

The `neon credentials list` command shows the credential on the Neon side:

```text
Token ID                                   Name    Principal Type  Scopes             Created At
nak_live_0a1b2c3d4e5f60718293a4b5c6d7e8f9  harbor  user            ai_gateway:invoke  2026-12-21T20:20:11Z
```

## Run the task with Codex

Codex uses the OpenAI Responses endpoint, so it uses `OPENAI_API_KEY` for the token and `OPENAI_BASE_URL` for the endpoint:

```bash filename="Terminal"
harbor run \
  --path ./hb-primes \
  --agent codex \
  --model gpt-5-5 \
  --ae 'OPENAI_API_KEY=${NEON_AI_GATEWAY_TOKEN}' \
  --ae "OPENAI_BASE_URL=https://br-autumn-wind-bok9u3k0-api.ai.c-11.us-east-2.aws.neon.tech/openai/v1" \
  --n-tasks 1
```

## Check the results

Harbor stores each run in a `jobs` folder in the directory where you ran it. Each job has a `result.json` file, and each trial has its own folder with the agent's log, the verifier's output, and the reward. Open the results in Harbor's viewer:

```bash filename="Terminal"
harbor view jobs
```

The viewer serves on port 8080 by default and lists the jobs. Open a job to see its rollouts, and open a rollout to see its steps, tool calls, token counts, and verifier output.

## Choose a model

These model families work with Harbor's agents through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models) and pass it to `--model`:

| Models | Agent       | Endpoint                          |
| ------ | ----------- | --------------------------------- |
| Claude | Claude Code | Anthropic Messages (`/anthropic`) |
| GPT    | Codex       | OpenAI Responses (`/openai/v1`)   |

This guide covers only these families, with Claude Code and Codex. Other agents and model families aren't covered. To add another model, copy its ID from the catalog. Check its context window and output limits in [`models.json`](https://neon.com/models.json).

## Add a verifier credential

The verifier is the part of the task that checks the agent's work, and some verifiers call a model too, for example to grade an answer. Give the verifier its own credential so you can revoke it separately from the agent's credential.

Create a second credential named `harbor-verifier` and save its token to `~/.neon-ai-gateway-verifier-token`. Use the file command from the Linux and WSL tab, with the name and file changed. Then export it and pass it with `--ve`:

```bash filename="Terminal"
export NEON_VERIFIER_TOKEN="$(cat ~/.neon-ai-gateway-verifier-token)"
harbor run \
  --path ./hb-primes \
  --agent claude-code \
  --model claude-haiku-5-5 \
  --ae 'ANTHROPIC_API_KEY=${NEON_AI_GATEWAY_TOKEN}' \
  --ae "ANTHROPIC_BASE_URL=https://br-autumn-wind-bok9u3k0-api.ai.c-11.us-east-2.aws.neon.tech/anthropic" \
  --ve 'NEON_VERIFIER_TOKEN=${NEON_VERIFIER_TOKEN}' \
  --ve "NEON_VERIFIER_BASE_URL=https://br-autumn-wind-bok9u3k0-api.ai.c-11.us-east-2.aws.neon.tech" \
  --n-tasks 1
```

According to Harbor's [environment variables docs](https://harborframework.com/docs/jobs/environment-variables), agent-phase variables from `--ae` don't reach the verifier, and verifier-phase variables from `--ve` don't reach the agent.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `harbor` credential's token ID (`nak_live_...`) in the output of `neon credentials list`:

```bash filename="Terminal"
neon credentials list
```

The list also shows revoked credentials. If more than one is named `harbor`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and save the new token in the same place as before. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails, for example because of a wrong token ID:

<Tabs labels={["macOS", "Linux and WSL"]}>

<TabItem>

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && security add-generic-password -U -a "$USER" -s neon-ai-gateway -w "$TOKEN"
```

</TabItem>

<TabItem>

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && (umask 077; echo "$TOKEN" > ~/.neon-ai-gateway-token)
```

</TabItem>

</Tabs>

After a rotation, the old token stops working, so export the new token in each shell before you run `harbor run` again.

To stop Harbor from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

Requests that use the revoked token fail with `401` from the gateway. To connect again, create a new credential as described in [Create a credential for Harbor](#create-a-credential-for-harbor).

</Steps>

## Run Harbor in scripts and CI

Harbor needs Docker and Python on the runner. Store the token as a secret named `NEON_AI_GATEWAY_TOKEN`, and set it in the job's environment instead of reading a keychain or a token file. The script runs the Claude Code command from [Run the task with Claude Code](#run-the-task-with-claude-code) in a job, with the same `--ae` values:

```bash filename="ci/run-harbor.sh"
#!/bin/sh
set -eu
uv tool install --upgrade harbor
harbor run \
  --path ./hb-primes \
  --agent claude-code \
  --model claude-haiku-5-5 \
  --ae 'ANTHROPIC_API_KEY=${NEON_AI_GATEWAY_TOKEN}' \
  --ae "ANTHROPIC_BASE_URL=https://br-autumn-wind-bok9u3k0-api.ai.c-11.us-east-2.aws.neon.tech/anthropic" \
  --n-tasks 1
```

Use a separate credential for each runner, so you can revoke one runner's token without affecting the others. Keep the `jobs` folder out of your repository, since it contains each trial's logs. Harbor's [job docs](https://harborframework.com/docs/jobs/run-a-job) describe the other options for jobs, including `--n-concurrent` for running several trials at once.

According to Harbor's [docs](https://harborframework.com/docs), `--dataset` runs a benchmark dataset in place of `--path`, and `harbor datasets list` lists the available datasets. This guide only covers the primes task, so check each benchmark task's requirements before you run a full dataset.

## Usage limits

Each agent request includes the system prompt, the tool definitions, and the conversation so far, so a long task can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). A dataset run sends many requests. Start with `--n-tasks 1`, and raise the number after one task passes.

## Troubleshooting

<details>
<summary>API Error: Request rejected (429)</summary>

The gateway returned `429`, which means you reached a [usage limit](/docs/ai-gateway/prepaid-credits#usage-limits). Wait for the minute or the day to reset, or run fewer tasks at a time. The trial's exception is `UnknownApiError`.

</details>

<details>
<summary>invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header.</summary>

Harbor sent a token that's revoked, rotated, or isn't a gateway token. Run `neon credentials list -o yaml` and check that the credential has no `revoked_at` field. Then export the current token from your keychain or token file, and run `harbor run` again.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does Harbor send model requests to Neon AI Gateway?">
No. Each task sandbox runs an agent, and that agent sends the model requests. Harbor starts the sandbox, passes the `--ae` values to the agent, and runs the tests after the agent finishes.
</FaqItem>

<FaqItem question="Does Harbor write my token to its job files?">
The single-quoted template keeps the token out of the job's `config.json`, while a literal token in the command leaves four leading and three trailing characters there. Keep the `jobs` folder private, and don't upload it to a shared location.
</FaqItem>

<FaqItem question="Can I use an agent other than Claude Code or Codex?">
Check the agent's own docs for its base URL and key settings. Then use the gateway endpoint that matches the API the agent speaks.
</FaqItem>

<FaqItem question="Which sandbox environments can Harbor use?">
This guide runs tasks in Docker, and according to Harbor's [docs](https://harborframework.com/docs), Harbor also supports cloud sandbox providers. Any sandbox needs outbound HTTPS access to the gateway host.
</FaqItem>

</Faq>

## Next steps

- To learn about headers, prompt caching, and extended thinking, see the [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages) reference.
- To learn about the OpenAI Responses endpoint that Codex uses, see the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses) reference.
- To read Harbor's own documentation for jobs, tasks, and agents, see the [Harbor docs](https://harborframework.com/docs).
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
