---
title: Run coding agents in GitHub Actions on Jog with Neon AI Gateway
subtitle: Run Claude Code, Codex, and OpenCode in workflows on Jog runners with one revocable Neon AI Gateway credential stored as a GitHub Actions secret.
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-28T00:00:00.000Z'
updatedOn: '2026-12-28T13:54:16.900Z'
---

To run Claude Code, Codex, and OpenCode in GitHub Actions on Jog with Neon AI Gateway, store one gateway credential as a repository secret. Then point each agent at the gateway. [Jog](https://usejog.com) runs GitHub Actions jobs on a fresh Ubuntu 24.04 machine for each job, and a job moves to Jog by changing its `runs-on` line to `jog`. Each agent speaks a different API format, so point each one at the gateway endpoint that matches it. The same credential reaches Claude, GPT, and open-weight models, so the workflow needs no Anthropic, OpenAI, or Google keys.

This guide shows how to create the credential and add a workflow that runs all three agents on a pull request or on demand. You'll also see how to rotate or revoke the credential, which endpoint each agent uses, and how to change the model.

## Demo

The tabs below show the three review comments the workflow posted on one pull request. Each agent ran in its own job on a Jog runner, read the pull request's diff, and posted its review through the gateway:

<Tabs labels={["Claude Code", "Codex", "OpenCode"]}>

<TabItem>

**Claude Code** reviewed the diff on `claude-sonnet-5-5`, through the gateway's Anthropic Messages endpoint.

![Claude Code review comment on a pull request, posted from a Jog runner through Neon AI Gateway](/docs/guides/jog-coding-agents-neon-ai-gateway-claude-review.png)

</TabItem>

<TabItem>

**Codex** reviewed the same diff on `gpt-5-5`, through the OpenAI Responses endpoint.

![Codex review comment on a pull request, posted from a Jog runner through Neon AI Gateway](/docs/guides/jog-coding-agents-neon-ai-gateway-codex-review.png)

</TabItem>

<TabItem>

**OpenCode** reviewed it on `neon/kimi-k3`, through the Chat Completions endpoint.

![OpenCode review comment on a pull request, posted from a Jog runner through Neon AI Gateway](/docs/guides/jog-coding-agents-neon-ai-gateway-opencode-review.png)

</TabItem>

</Tabs>

## How the workflow uses the gateway

A GitHub Actions job starts a fresh machine, installs one agent, and runs it with a prompt. The agent reads the gateway token from the job's environment and sends each model request to the gateway, which forwards it to the provider that serves the model. The job holds no provider keys.

<InlineSvg src="/docs/guides/jog-coding-agents-neon-ai-gateway-flow.svg" title="A pull request's diff goes to three agent jobs on a Jog runner, which read the gateway token from a GitHub Actions secret. The agents send their requests to Neon AI Gateway with that one credential, the gateway routes them to Claude, GPT, and Kimi models, and each agent posts its review on the pull request." />

The three agents use three endpoints under the same branch host: Claude Code calls the Anthropic Messages endpoint, Codex calls the OpenAI Responses endpoint, and OpenCode calls Chat Completions. One token works on all three endpoints, so the workflow needs only one secret.

## Prerequisites

- A private GitHub repository that you can edit. Jog runs jobs in private repositories. Public repositories follow [Jog's public repository rules](https://usejog.com/docs/runners/#public-repositories), which refuse fork pull requests.
- A [Jog](https://usejog.com/account) account with the Jog GitHub App installed on that repository. Jog's [setup steps](https://usejog.com/docs/runners/#before-the-first-job) cover the GitHub App and the runner group.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway access](/docs/ai-gateway/models#model-access).
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`, and the [GitHub CLI](https://cli.github.com), logged in with access to the repository.

<Steps>

## Create a Neon project

Start by logging in to the Neon CLI. Then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview), and link the folder for your repository to it. Run both commands from your local clone:

```bash filename="Terminal"
neon login
neon link --project-name jog-coding-agents --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the commands that follow know which project and branch to use. It also writes a `.env.local` file and adds both files to `.gitignore`. If your account is part of more than one organization, add `--org-id` to choose the one that owns the project. AI Gateway is enabled by default on new projects.

## Create a credential for the workflow

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and every branch created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for the details. This command creates one named `jog-agents` and pipes its token into a GitHub Actions secret named `NEON_AI_GATEWAY_TOKEN`, so the token never shows up in your terminal. Run it from the repository's folder, where `gh` knows which repository to use:

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name jog-agents -o yaml \
  | awk '/^api_token:/ {print $2}' | gh secret set NEON_AI_GATEWAY_TOKEN
```

GitHub Actions then passes that secret to each job as an environment variable. The credential can't reach Object Storage or Neon Functions, and it has no connection to the credentials your apps use, so you can rotate or revoke it without affecting them.

## Get the gateway URL

Every branch gets its own gateway host. Run `neon status` to see the project ID and branch ID, shown in parentheses:

```bash filename="Terminal"
neon status
```

```text
→ Inspecting branch main (br-tiny-flower-bngz9bkc)
Status
Project           jog-coding-agents (dark-morning-25478035)
```

Then look up the branch's gateway URL with `neon api`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-tiny-flower-bngz9bkc-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Now save `base_url` as a repository variable named `NEON_AI_GATEWAY_BASE_URL`. The workflow reads it from there, so the workflow file stays unchanged:

```bash filename="Terminal"
gh variable set NEON_AI_GATEWAY_BASE_URL --body "https://br-tiny-flower-bngz9bkc-api.ai.c-10.us-east-2.aws.neon.tech"
```

## Add the workflow file

The workflow has one job for each agent, and the matrix sets the agent and its model for each job. Each job runs on a Jog runner because `runs-on` is `jog`. The `pull_request` trigger starts a review when a pull request opens or gets new commits. The `workflow_dispatch` trigger starts a run on demand, and it asks you for a prompt.

Save the following as `.github/workflows/agent-review.yml`:

```yaml filename=".github/workflows/agent-review.yml"
name: Review with a coding agent

on:
  pull_request:
  workflow_dispatch:
    inputs:
      prompt:
        description: What the agent should do
        required: true
        type: string

permissions:
  contents: read
  pull-requests: write

jobs:
  agent:
    runs-on: jog
    defaults:
      run:
        shell: bash -eo pipefail {0}
    strategy:
      fail-fast: false
      matrix:
        include:
          - agent: claude
            model: claude-sonnet-5-5
          - agent: codex
            model: gpt-5-5
          - agent: opencode
            model: neon/kimi-k3
    env:
      NEON_AI_GATEWAY_BASE_URL: ${{ vars.NEON_AI_GATEWAY_BASE_URL }}
      NEON_AI_GATEWAY_TOKEN: ${{ secrets.NEON_AI_GATEWAY_TOKEN }}
      GH_TOKEN: ${{ github.token }}
      MODEL: ${{ matrix.model }}
      PROMPT: >-
        ${{ inputs.prompt || 'Read pr.diff and review the change.
        List the bugs and risks, each with its file name.
        Keep the reply under 150 words.' }}
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 0

      - name: Save the pull request diff
        if: github.event_name == 'pull_request'
        run: git diff "origin/${{ github.base_ref }}...HEAD" > pr.diff

      - name: Install Claude Code
        if: matrix.agent == 'claude'
        run: npm i -g @anthropic-ai/claude-code && claude --version

      - name: Run Claude Code
        if: matrix.agent == 'claude'
        run: |
          export ANTHROPIC_BASE_URL="$NEON_AI_GATEWAY_BASE_URL/anthropic"
          export ANTHROPIC_AUTH_TOKEN="$NEON_AI_GATEWAY_TOKEN"
          claude -p "$PROMPT" --model "$MODEL" --allowedTools 'Read,Bash(git diff:*)' | tee reply.md

      - name: Install Codex
        if: matrix.agent == 'codex'
        run: npm i -g @openai/codex && codex --version

      - name: Configure Codex
        if: matrix.agent == 'codex'
        run: |
          mkdir -p ~/.codex
          cat > ~/.codex/config.toml <<CONFIG
          model = "$MODEL"
          model_provider = "neon"

          [model_providers.neon]
          name = "Neon AI Gateway"
          base_url = "$NEON_AI_GATEWAY_BASE_URL/openai/v1"
          wire_api = "responses"
          env_key = "NEON_AI_GATEWAY_TOKEN"
          CONFIG

      - name: Run Codex
        if: matrix.agent == 'codex'
        run: codex exec --skip-git-repo-check --sandbox workspace-write "$PROMPT" | tee reply.md

      - name: Install OpenCode
        if: matrix.agent == 'opencode'
        run: npm i -g @opencode/cli && opencode --version

      - name: Run OpenCode
        if: matrix.agent == 'opencode'
        run: opencode run -m "$MODEL" "$PROMPT" < /dev/null | tee reply.md

      - name: Post the review on the pull request
        if: github.event_name == 'pull_request'
        run: |
          echo "**Review by ${{ matrix.agent }}** (\`$MODEL\`)" > comment.md
          echo >> comment.md
          cat reply.md >> comment.md
          gh pr comment "${{ github.event.pull_request.number }}" --body-file comment.md

      - name: Show the reply in the run summary
        if: github.event_name == 'workflow_dispatch'
        run: cat reply.md >> "$GITHUB_STEP_SUMMARY"
```

The three agents run the same way. Each install step installs the CLI with npm, and because Jog caches public npm downloads, the install needs no cache step. Each run step sends the prompt to the agent and writes the reply to `reply.md`. Claude Code picks up the gateway's Anthropic endpoint from `ANTHROPIC_BASE_URL` and the token from `ANTHROPIC_AUTH_TOKEN`. Codex reads both from the `neon` provider in `~/.codex/config.toml`, which takes the token from `NEON_AI_GATEWAY_TOKEN`. OpenCode's built-in `neon` provider reads `NEON_AI_GATEWAY_BASE_URL` and `NEON_AI_GATEWAY_TOKEN` from the environment, so it needs no config file.

<InlineSvg src="/docs/guides/jog-coding-agents-neon-ai-gateway-endpoints.svg" title="Claude Code reads ANTHROPIC_BASE_URL and calls /anthropic/v1/messages for Claude models. Codex reads the neon provider in ~/.codex/config.toml and calls /openai/v1/responses for GPT models. OpenCode's neon provider calls /v1/chat/completions for Kimi models. All three paths are on the same Neon AI Gateway host." />

The `defaults` block changes the shell that runs each step. With `pipefail`, a step fails when the agent fails, even though `tee` writes the reply. Without it, a rejected request would still show a green job.

Commit the file and push it to the default branch:

```bash filename="Terminal"
git add .github/workflows/agent-review.yml
git commit -m "ci: add coding agent review workflow"
git push origin HEAD:main
```

## Start a run on demand

With the workflow in place, start a run with a prompt. The prompt is the text the agents receive as their task:

```bash filename="Terminal"
gh workflow run agent-review.yml -f prompt="Reply with only the word: pong"
```

Then follow the run with `gh run watch`, which asks you to pick the run and shows each job's steps as they finish:

```bash filename="Terminal"
gh run watch
```

Each matrix job runs on its own Jog runner, and in its **Set up job** step the runner name starts with `jog-`. The reply from each job shows up on the run's summary page on GitHub. With this prompt, each agent replies with `pong`.

## Review a pull request

The `pull_request` trigger reviews a pull request against its base branch whenever the pull request opens or gets new commits. To see it work, make a change on a branch and open a pull request:

```bash filename="Terminal"
git switch -c add-average
git add -A
git commit -m "feat: add an average helper"
git push -u origin add-average
gh pr create --title "Add an average helper" --body "Adds an average helper."
```

Each job saves the branch's diff to `pr.diff` and asks its agent to review that file. Each job then posts its own comment on the pull request, so one pull request gets one comment per agent. The comment starts with the agent and its model, and the agent's review comes after that. A comment from Codex looks like this:

```text
**Review by codex** (`gpt-5-5`)

- `average.js`: Loop uses `i <= numbers.length`, so it reads `numbers[numbers.length]` as `undefined`. Adding `undefined` makes `total` become `NaN`, so every non-empty input returns `NaN`.
```

The reply depends on what the diff contains, so your review will look different from this sample.

## Rotate the credential

Rotating replaces the token and keeps the token ID, so the workflow needs only a new secret value. List the branch's credentials to find the token ID of `jog-agents`:

```bash filename="Terminal"
neon credentials list
```

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_a36e4a77b01d48f5956e46363cbbc3be  Default AI gateway credential      user            ai_gateway:invoke            2026-12-28T09:37:32Z
nak_live_bd58020f3ea14e65a9cbd18055483351  Default object storage credential  user            storage:read, storage:write  2026-12-28T09:37:32Z
nak_live_2ff927055dda43e1aa14c1f07ef10c36  jog-agents                         user            ai_gateway:invoke            2026-12-28T09:37:49Z
```

Then rotate it and pipe the new token into the same secret, with your token ID in place of `<token-id>`:

```bash filename="Terminal"
neon credentials rotate <token-id> -o yaml \
  | awk '/^api_token:/ {print $2}' | gh secret set NEON_AI_GATEWAY_TOKEN
```

The next run reads the new secret, and the workflow file doesn't change.

## Revoke the credential

Revoking stops the token from working. Revoke it by its token ID, then delete the secret, so the repository holds no token:

```bash filename="Terminal"
neon credentials revoke <token-id>
gh secret delete NEON_AI_GATEWAY_TOKEN
```

The first command confirms the revocation:

```text
Credential nak_live_2ff927055dda43e1aa14c1f07ef10c36 revoked
```

Each agent fails on its next request after a revocation. The error text for each agent is in [Troubleshooting](#troubleshooting).

</Steps>

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models | Endpoint                          | Example model in this guide |
| ------ | --------------------------------- | --------------------------- |
| Claude | Anthropic Messages (`/anthropic`) | `claude-sonnet-5-5`         |
| GPT    | OpenAI Responses (`/openai/v1`)   | `gpt-5-5`                   |
| Kimi   | Chat Completions (`/v1`)          | `neon/kimi-k3`              |

To try another model, change the `model` value for that matrix entry. Pick a model from the family that the agent's endpoint serves, as the table shows.

## Usage limits

Each run sends model requests through the gateway, so a run that sends many requests can reach the gateway's usage limits. When a limit applies, the gateway returns `429`, and the agent stops with that error. The [troubleshooting page](/docs/ai-gateway/troubleshooting) covers the gateway's errors.

## Troubleshooting

Each block below shows the text an agent prints when the gateway rejects the token. Check the secret first, since a missing or revoked token produces these errors.

<details>
<summary>Codex: `ERROR: unexpected status 401 Unauthorized`</summary>

```text
ERROR: unexpected status 401 Unauthorized: invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

The token in the secret is missing, revoked, or from another credential. Store a current token with `gh secret set`, or rotate the credential as described above.

</details>

<details>
<summary>OpenCode: `Error: invalid or missing credential`</summary>

```text
Error: invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

OpenCode reads the token from `NEON_AI_GATEWAY_TOKEN`. The same fix applies: store a current token in the secret.

</details>

<details>
<summary>Claude Code: `Not logged in · Please run /login`</summary>

```text
Not logged in · Please run /login
```

Claude Code prints this message when the gateway rejects its token. It doesn't name the gateway, so check the secret and the gateway URL in the workflow file.

</details>

<details>
<summary>The job stays queued</summary>

Jog's [account page](https://usejog.com/account) shows why a job is waiting. Check the page before you change the workflow.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Can I run this workflow on a public repository?">
Jog refuses fork pull requests and some event triggers in public repositories, so a run on a public repository can be refused. Read [Jog's public repository rules](https://usejog.com/docs/runners/#public-repositories) before you use this workflow there.
</FaqItem>

<FaqItem question="Why does each agent use a different endpoint?">
The gateway serves each API format on its own path under one branch host. The workflow points each agent at the path that its format needs, so no agent needs a provider key.
</FaqItem>

<FaqItem question="Should each agent have its own credential?">
This workflow uses one credential for all three agents, which keeps one secret to rotate. To cut off one agent without the others, create a separate credential for that agent and store it under a different secret name.
</FaqItem>

<FaqItem question="Does a failed agent fail the job?">
Yes. The `defaults` block sets `pipefail`, so the step fails when the agent exits with an error. Without it, the step would pass because `tee` succeeds.
</FaqItem>

</Faq>

## Next steps

- Read the [authentication reference](/docs/ai-gateway/authentication) for the token format, scopes, and expiry settings.
- Read the endpoint references for [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions).
- Read [Jog's runner reference](https://usejog.com/docs/runners) for the runner labels, the cache, and the software on each runner.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp />
