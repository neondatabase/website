---
title: Use Promptfoo with Neon AI Gateway
subtitle: Compare Neon AI Gateway models with Promptfoo through the Anthropic Messages, OpenAI Responses, Chat Completions, and embeddings endpoints, with one Neon credential for grading and CI.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T12:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Promptfoo](https://www.promptfoo.dev/) is an open source command line tool for testing prompts and models. You list the prompts, the models, and the checks in one config file, and Promptfoo runs each prompt against each model and grades the answers. Its OpenAI provider takes an `apiBaseUrl` and an `apiKeyEnvar`. One config can send Chat Completions requests to `/v1`, Responses requests to `/openai/v1`, and embedding requests to `/v1/embeddings`. Its Anthropic provider takes a base URL too, and sends Anthropic Messages requests to `/anthropic`.

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to compare models on one prompt set and grade the answers. You'll also check tool calls, compare embeddings, view results in a browser, and run the suite in CI. Finally, you'll cache results and rotate the credential.

## Demo

The tabs below show Promptfoo 0.128.0 running through the gateway on Linux.

<Tabs labels={["Viewer", "Tool calls", "CI run"]}>

<TabItem>

**Viewer** shows the results page that `promptfoo view` opens. Each column is one model, and each row is one test case with its pass count and grades.

![Promptfoo viewer comparing Neon AI Gateway models on one prompt set](https://cdn.neonapi.io/public/guides/promptfoo-neon-ai-gateway/promptfoo-neon-ai-gateway-viewer.png)

</TabItem>

<TabItem>

**Tool calls** shows one prompt sent to three endpoints. Each model calls the `list_primes` tool with a count of 10, and the assertions pass.

![Promptfoo tool call run through Neon AI Gateway on three endpoints](https://cdn.neonapi.io/public/guides/promptfoo-neon-ai-gateway/promptfoo-neon-ai-gateway-tool-calls.png)

</TabItem>

<TabItem>

**CI run** shows the eval script with only the two gateway variables set. Promptfoo prints the summary and exits with code 0.

![Promptfoo CI script passing through Neon AI Gateway](https://cdn.neonapi.io/public/guides/promptfoo-neon-ai-gateway/promptfoo-neon-ai-gateway-ci.png)

</TabItem>

</Tabs>

## How Promptfoo uses the gateway

Your config file names each model and gives each provider the gateway base URL and the environment variable name for the token. When you run `promptfoo eval`, Promptfoo sends each request to the endpoint for that provider, and the gateway forwards it to the model. Promptfoo reads the answers, runs the assertions, and sends the grading requests to the judge model through the same gateway.

<InlineSvg src="/docs/guides/promptfoo-neon-ai-gateway/promptfoo-neon-ai-gateway-flow.svg" title="A Promptfoo config file on your machine reads the gateway base URL and token from a .env file. Promptfoo sends each model request, grading request, and embedding request to the matching endpoint of your branch. The gateway returns the answers for Promptfoo to grade." />

## Prerequisites

- [Node.js](https://nodejs.org/) 22.22 or later, or 24.15 or later. The [evals recipe](/docs/ai-gateway/recipes/evals) says current Promptfoo releases need one of these versions.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir promptfoo-neon && cd promptfoo-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name promptfoo --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. If you want to use an existing project, run `neon link` without flags and choose it.

## Get the gateway URL

Each branch has its own gateway host. The command below writes only the base URL to a `.env` file, and `chmod` makes that file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`. The config below adds the endpoint path to it, so the base URL has no `/v1` at the end.

## Create a credential for Promptfoo

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. The command below creates a credential named `promptfoo` and appends its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The awk filter writes only that one line, so the token doesn't appear in your terminal:

```bash filename="Terminal"
neon credentials create --scope ai_gateway:invoke --name promptfoo -o yaml \
  | awk '/^api_token:/ {print "NEON_AI_GATEWAY_TOKEN=" $2}' >> .env
```

A separate credential lets you rotate or revoke the token for Promptfoo without affecting the `Default AI gateway credential` that new projects get, or the credentials your apps use.

## Install Promptfoo

Install the CLI from npm:

```bash filename="Terminal"
npm i -g promptfoo@latest
promptfoo --version
```

The second command prints the installed version. Promptfoo loads a `.env` file from the directory where you run it, according to [Promptfoo's command line docs](https://www.promptfoo.dev/docs/usage/command-line/). Run every command from the project directory, so the config files find both gateway variables.

## Add the gateway as a provider

Promptfoo calls each model through a provider. The config below sets a provider for each endpoint family. The Anthropic provider reads `apiBaseUrl` with `/anthropic` at the end, the Responses provider uses `/openai/v1`, and the Chat Completions providers use `/v1`. Each provider reads its token from the variable named in `apiKeyEnvar`:

```yaml filename="promptfooconfig.yaml"
description: Compare Neon AI Gateway models on one prompt set

prompts:
  - 'Show the key steps in two or three sentences, then give the answer: {{question}}'

providers:
  - id: anthropic:messages:claude-sonnet-5-5
    label: claude-sonnet-5-5 (Anthropic Messages)
    config:
      apiBaseUrl: '{{ env.NEON_AI_GATEWAY_BASE_URL }}/anthropic'
      apiKeyEnvar: NEON_AI_GATEWAY_TOKEN
      max_tokens: 1024
  - id: openai:responses:gpt-5-5
    label: gpt-5-5 (Responses)
    config:
      apiBaseUrl: '{{ env.NEON_AI_GATEWAY_BASE_URL }}/openai/v1'
      apiKeyEnvar: NEON_AI_GATEWAY_TOKEN
      temperature: 1
  - id: openai:chat:kimi-k3
    label: kimi-k3 (Chat Completions)
    config:
      apiBaseUrl: '{{ env.NEON_AI_GATEWAY_BASE_URL }}/v1'
      apiKeyEnvar: NEON_AI_GATEWAY_TOKEN
      temperature: 1
  - id: openai:chat:gemini-3-8-flash
    label: gemini-3-8-flash (Chat Completions)
    config:
      apiBaseUrl: '{{ env.NEON_AI_GATEWAY_BASE_URL }}/v1'
      apiKeyEnvar: NEON_AI_GATEWAY_TOKEN
      temperature: 1

defaultTest:
  options:
    provider:
      id: openai:chat:gpt-5-4-mini
      config:
        apiBaseUrl: '{{ env.NEON_AI_GATEWAY_BASE_URL }}/v1'
        apiKeyEnvar: NEON_AI_GATEWAY_TOKEN
        temperature: 1

tests:
  - vars:
      question: 'A customer starts a $120/year annual plan on January 1 and cancels on March 15 in a non-leap year. Policy: refund unused full calendar months only, subtract a $15 processing fee, and issue no refund if the net refund is under $20. How much is the refund?'
    assert:
      - type: icontains
        value: '$75'
      - type: llm-rubric
        value: 'Concludes the refund is $75 by counting 9 unused full months (April through December) at $10/month and subtracting the $15 processing fee.'
  - vars:
      question: 'Schedule four 30-minute meetings (A, B, C, D) in four consecutive slots: 1:00, 1:30, 2:00, and 2:30. Rules: (1) A must be immediately before D, (2) B must be after D, (3) C cannot be first or last, (4) B cannot be immediately after D. Give the unique valid order.'
    assert:
      - type: llm-rubric
        value: 'Gives the exact order A (1:00), D (1:30), C (2:00), B (2:30).'
```

The Anthropic provider leaves out `temperature`. Claude Sonnet 5.5 deprecates that setting, and Promptfoo prints a warning when it's present.

## Check the connection

Promptfoo runs a prompt and checks the answer with assertions. The config below asks each model to call a `list_primes` tool, and a short assertion file checks the arguments the model sent. The tool definition is the same for each endpoint, and only its shape changes to match the endpoint's format:

```yaml filename="tool-calls.yaml"
description: Check that each model calls the primes tool through the gateway

prompts:
  - 'Use the list_primes tool to get the first 10 prime numbers.'

providers:
  - id: anthropic:messages:claude-sonnet-5-5
    label: claude-sonnet-5-5 (Anthropic Messages)
    config:
      apiBaseUrl: '{{ env.NEON_AI_GATEWAY_BASE_URL }}/anthropic'
      apiKeyEnvar: NEON_AI_GATEWAY_TOKEN
      max_tokens: 1024
      tools:
        - name: list_primes
          description: Return the first N prime numbers.
          input_schema:
            type: object
            properties:
              count:
                type: integer
            required: [count]
  - id: openai:responses:gpt-5-5
    label: gpt-5-5 (Responses)
    config:
      apiBaseUrl: '{{ env.NEON_AI_GATEWAY_BASE_URL }}/openai/v1'
      apiKeyEnvar: NEON_AI_GATEWAY_TOKEN
      tools:
        - type: function
          name: list_primes
          description: Return the first N prime numbers.
          parameters:
            type: object
            properties:
              count:
                type: integer
            required: [count]
            additionalProperties: false
  - id: openai:chat:kimi-k3
    label: kimi-k3 (Chat Completions)
    config:
      apiBaseUrl: '{{ env.NEON_AI_GATEWAY_BASE_URL }}/v1'
      apiKeyEnvar: NEON_AI_GATEWAY_TOKEN
      tools:
        - type: function
          function:
            name: list_primes
            description: Return the first N prime numbers.
            parameters:
              type: object
              properties:
                count:
                  type: integer
              required: [count]

defaultTest:
  assert:
    - type: javascript
      value: file://assertions/tool-call.js

tests:
  - vars: {}
```

```javascript filename="assertions/tool-call.js"
// Passes when the model called list_primes with count 10.
// Reads Anthropic tool_use blocks, Responses function_call items, and Chat Completions tool_calls.
module.exports = (output) => {
  let value = output;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return false;
    }
  }
  const items = Array.isArray(value) ? value : [value];
  for (const item of items) {
    if (!item) continue;
    if (item.type === 'tool_use' && item.name === 'list_primes') return item.input?.count === 10;
    if (item.type === 'function_call' && item.name === 'list_primes') return JSON.parse(item.arguments).count === 10;
    if (item.function?.name === 'list_primes') return JSON.parse(item.function.arguments).count === 10;
    for (const call of item.tool_calls || []) {
      if (call.function?.name === 'list_primes') return JSON.parse(call.function.arguments).count === 10;
    }
  }
  return false;
};
```

Run the config with caching turned off, so Promptfoo makes a fresh request to each model:

```bash filename="Terminal"
promptfoo eval -c tool-calls.yaml --no-cache
```

Each model that passes shows a success line in the summary.

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                            | Provider id                  | Endpoint                           |
| ------------------------------------------------- | ---------------------------- | ---------------------------------- |
| Claude                                            | `anthropic:messages:<model>` | Anthropic Messages at `/anthropic` |
| GPT                                               | `openai:responses:<model>`   | Responses at `/openai/v1`          |
| Gemini, Kimi, GLM, Qwen, Grok, Llama, and gpt-oss | `openai:chat:<model>`        | Chat Completions at `/v1`          |

Promptfoo's validator rejects GPT-6 tool calls on Chat Completions unless `reasoning_effort` is `none`, so GPT-6 models go through `openai:responses:<model>`. To add a model, copy its ID from the catalog and add a provider entry that uses the same `apiBaseUrl` as its family. The catalog at [`neon.com/models.json`](https://neon.com/models.json) lists each model's limits and modalities.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `promptfoo` token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one is named `promptfoo`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and write the new token into `.env`. The check before the write keeps the old token if the rotation fails, for example with a wrong token ID:

```bash filename="Terminal"
TOKEN=$(neon credentials rotate <token-id> -o yaml | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && { grep -v '^NEON_AI_GATEWAY_TOKEN=' .env > .env.new; echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env.new; mv .env.new .env; chmod 600 .env; }
```

Promptfoo reads `.env` when a run starts, so run the eval again after you rotate. A run that still uses the old token gets the `401` error shown in [Troubleshooting](#troubleshooting).

To stop Promptfoo from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

To connect again, create a new credential as in [Create a credential for Promptfoo](#create-a-credential-for-promptfoo).

</Steps>

## Compare models on one prompt set

Promptfoo runs each prompt against each provider in the config and puts the answers side by side in the output. The `promptfooconfig.yaml` from the previous step uses two test cases, and the prompt asks each model to show its steps before the answer. Run it:

```bash filename="Terminal"
promptfoo eval -c promptfooconfig.yaml --no-cache
```

The summary lists the pass count for each provider, plus the token usage and the number of requests. Use `promptfoo view` to open the same results in a browser.

## Grade answers with a model judge

The `llm-rubric` assertion sends the answer and a rubric to a judge model, and the judge returns a pass or a fail. The config above sets the judge in `defaultTest`, so all tests use the same judge, and that judge runs through the gateway. This guide uses `gpt-5-4-mini` as the judge.

Plain assertions don't call a model. The `icontains` assertion in the config checks for the exact string `$75`, and the judge only reads the answer. Use a plain assertion when the answer has one correct form, and use `llm-rubric` when the answer can be right in many wordings.

## Check tool calls

The assertion reads the three shapes that the endpoints return a call in. Anthropic returns a `tool_use` block, Responses returns a `function_call` item, and Chat Completions returns a `tool_calls` array. Because the check is in a file, the same assertion runs for each provider.

## Compare embeddings

The `similar` assertion compares the answer with a reference text by embedding both texts and measuring how close they are. The config below sends the embedding requests to `/v1/embeddings` through the `defaultTest` provider:

```yaml filename="similarity.yaml"
description: Check answers against a reference with embedding similarity through the gateway

prompts:
  - 'In one sentence, what does a database connection pool do? {{style}}'

providers:
  - id: anthropic:messages:claude-haiku-5-5
    label: claude-haiku-5-5 (Anthropic Messages)
    config:
      apiBaseUrl: '{{ env.NEON_AI_GATEWAY_BASE_URL }}/anthropic'
      apiKeyEnvar: NEON_AI_GATEWAY_TOKEN
      max_tokens: 1024
  - id: openai:chat:gpt-5-4-mini
    label: gpt-5-4-mini (Chat Completions)
    config:
      apiBaseUrl: '{{ env.NEON_AI_GATEWAY_BASE_URL }}/v1'
      apiKeyEnvar: NEON_AI_GATEWAY_TOKEN

defaultTest:
  options:
    provider:
      embedding:
        id: openai:embedding:qwen3-embedding-0-6b
        config:
          apiBaseUrl: '{{ env.NEON_AI_GATEWAY_BASE_URL }}/v1'
          apiKeyEnvar: NEON_AI_GATEWAY_TOKEN

tests:
  - vars:
      style: 'Keep it plain.'
    assert:
      - type: similar
        value: 'A connection pool keeps a set of open database connections and gives one to each request, so each request does not open a new one.'
        threshold: 0.75
```

Set `threshold` to the score that you want an answer to reach. Embedding similarity matches answers that use other words for the same idea. It doesn't check facts, so pair it with `llm-rubric` or a plain assertion for that.

## View results in the browser

Promptfoo keeps each run in a local database. When you start the viewer, it prints the address to open:

```bash filename="Terminal"
promptfoo view
```

The viewer reads the same runs that `promptfoo eval` writes, so run the eval first. Stop the viewer with `Ctrl+C` when you finish.

## Cache results

Promptfoo caches each response on disk. When you run a config that hasn't changed, Promptfoo reads the cached answers and sends no new requests to the gateway. Caching is on by default, and `--no-cache` turns it off for one run. Set `PROMPTFOO_CACHE_PATH` to move the cache to another folder. Run `promptfoo cache clear` to empty it.

## Run evals in CI

The script below runs the suite with only the two gateway variables in its environment. It doesn't read `.env`, so your CI system can store the token as a secret and pass it to the job:

```bash filename="ci/run-evals.sh"
#!/bin/sh
# Run the Neon AI Gateway eval suite in CI. Reads only the two gateway variables from the environment.
set -eu
: "${NEON_AI_GATEWAY_BASE_URL:?Set NEON_AI_GATEWAY_BASE_URL}"
: "${NEON_AI_GATEWAY_TOKEN:?Set NEON_AI_GATEWAY_TOKEN}"
export PROMPTFOO_DISABLE_TELEMETRY=1
mkdir -p results
promptfoo eval -c promptfooconfig.yaml --no-cache --no-table -o results/ci.json
```

Promptfoo exits with code 0 when all assertions pass. It exits with code 100 when an assertion fails or a request errors, so the CI job fails without any extra logic. The script also turns off telemetry with `PROMPTFOO_DISABLE_TELEMETRY=1`, so the run doesn't send usage data to promptfoo.

## Usage limits

Each eval sends a request for each prompt, provider, and judge call. A large suite with many test cases can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2. Lower the number of parallel requests with `-j` when the gateway returns limit errors. The [rate limits](/docs/ai-gateway/models#rate-limits) section lists the limits per model.

## Troubleshooting

<details>
<summary>`Target returned HTTP 401. Aborting scan - this error will not resolve on retry.`</summary>

The gateway didn't accept the token. Check that `.env` or your CI secret has a `NEON_AI_GATEWAY_TOKEN` line with the current token, and that the credential wasn't revoked. A revoked credential returns this response:

`{"error":{"message":"invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication","recovery_url":"https://neon.com/docs/ai-gateway/authentication"}}`

Promptfoo stops the run on a 401, because a retry sends the same token and gets the same answer.

</details>

<details>
<summary>`GPT-6 Luna Chat Completions function calling requires reasoning_effort: none. Set reasoning_effort to none or use openai:responses:gpt-6-luna.`</summary>

Promptfoo's validator raises this error before it sends the request. Use `openai:responses:<model>` for GPT-6 models, as described in [Choose a model](#choose-a-model).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does Promptfoo send my data to its servers?">
Not in this guide. The commands run Promptfoo on your machine, the CI script sets `PROMPTFOO_DISABLE_TELEMETRY=1`, and no command runs `promptfoo share`.
</FaqItem>

<FaqItem question="Why does the Gemini native provider fail?">
This guide sends Gemini models through `openai:chat:<model>` on `/v1`, because the native Google provider sends its key in an `x-goog-api-key` header that the gateway doesn't accept.
</FaqItem>

<FaqItem question="Can I use red teaming with the gateway?">
This guide doesn't cover red teaming, because Promptfoo's red team plugins need its remote generation service.
</FaqItem>

<FaqItem question="Why does the judge use a different model?">
A judge that grades its own answers tends to pass them. Use a small model from the catalog as the judge, and keep it separate from the models you compare.
</FaqItem>

</Faq>

## Next steps

- [Evals](/docs/ai-gateway/recipes/evals) covers LLM judges with the AI SDK and a Promptfoo config.
- [AI Gateway authentication](/docs/ai-gateway/authentication) explains the token format and scopes.
- [Promptfoo's provider docs](https://www.promptfoo.dev/docs/providers/) describe the other settings for each provider.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
