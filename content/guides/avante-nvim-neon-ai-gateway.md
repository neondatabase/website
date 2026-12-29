---
title: Use avante.nvim with Neon AI Gateway
subtitle: Connect avante.nvim in Neovim to Neon AI Gateway's Anthropic Messages, OpenAI Responses, and Chat Completions endpoints, and run Claude, GPT, Kimi, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T13:25:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[avante.nvim](https://github.com/yetone/avante.nvim) brings an AI assistant into Neovim. It opens a chat sidebar, reads the files you point it to, and runs tools such as file reads, file edits, and shell commands in your project. Each provider in its config has its own URL, key, and model.

To use avante.nvim with Neon AI Gateway, add one provider for each endpoint you want, and point each provider at your branch's gateway URL. [Neon AI Gateway](/docs/ai-gateway/overview) gives each branch an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), and a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). One Neon credential covers all three. The gateway bills usage to your [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup.

This guide shows how to keep the credential in a token file and read it with a `cmd:` value. You'll also run the sidebar agent with tools, give it project instructions, switch providers and models, edit a selection, and rotate or revoke the credential.

## Demo

The tabs below show avante.nvim (main, cb3b84f) in Neovim v0.13.0 through the gateway on Linux.

<Tabs labels={["Session", "Inline edit"]}>

<TabItem>

**Session** shows the sidebar running `node primes.mjs` for a short prompt and the output that the reply reports.

![avante.nvim sidebar with Claude Sonnet 5.5 running primes.mjs with node and reporting the first 10 primes](https://cdn.neonapi.io/public/guides/avante-nvim-neon-ai-gateway/avante-nvim-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Inline edit** shows the diff that `:AvanteEdit` made to a function in `greet.mjs`. The change adds a default value to the name parameter and a comment above the function.

![Git diff of greet.mjs after AvanteEdit, showing a comment added above the greet function and a default value for name](https://cdn.neonapi.io/public/guides/avante-nvim-neon-ai-gateway/avante-nvim-neon-ai-gateway-diff.png)

</TabItem>

</Tabs>

## How avante.nvim uses the gateway

This guide sets the key to a `cmd:` value, which runs `cat` on your token file, so the config holds no token. When you send a message, avante.nvim sends the model request with its tool definitions to the endpoint of the provider. When the model asks for a tool, avante.nvim runs it in Neovim and sends the output in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/avante-nvim-neon-ai-gateway/avante-nvim-neon-ai-gateway-flow.svg" title="Flow diagram of avante.nvim sending requests through Neon AI Gateway to the Anthropic Messages, OpenAI Responses, and Chat Completions endpoints" />

## Prerequisites

- [Neovim](https://neovim.io/) v0.13.0, the version this guide uses.
- [Git](https://git-scm.com/) and [lazy.nvim](https://github.com/folke/lazy.nvim), which installs avante.nvim and its dependencies the first time Neovim starts.
- `make` and a Rust toolchain with `cargo`. The source build compiles avante.nvim's Rust code, which takes a while the first time.
- [Node.js](https://nodejs.org/) 22 or later, if you want to run the example script that the guide asks avante.nvim to write.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits).
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`.

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview). Link a new folder to it:

```bash filename="Terminal"
neon login
mkdir avante-neon && cd avante-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name avante-nvim-neon-ai-gateway --region-id aws-us-east-2
```

`neon link` writes a `.neon` file so the next commands know the project and branch. It also writes `.env.local` with the database connection strings. AI Gateway is on by default for new projects.

## Create a credential for avante.nvim

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It works on one branch and the branches created from it. Create a credential named `avante-nvim` and save its token to a file, so the token stays out of your terminal and shell history:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name avante-nvim -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
touch ~/.neon-ai-gateway-token && chmod 600 ~/.neon-ai-gateway-token
echo "$TOKEN" > ~/.neon-ai-gateway-token
unset CREDENTIAL TOKEN
```

The `chmod 600` runs before the token goes in, so only your user can read the file. avante.nvim reads the file when it needs the key, so you don't paste the token into a config. A config file can end up in a dotfiles repository, and a token in it would give anyone who reads it access to your balance.

Keep this credential separate from the `Default AI gateway credential` that new projects get. A separate credential lets you rotate or revoke avante.nvim's access without touching other tools.

## Get the gateway URL

Run `neon status` in the project folder to see the branch:

```bash filename="Terminal"
neon status
```

Then look up the branch's gateway URL with `neon api`, using the project ID and branch ID from the output:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-example-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Each provider needs the endpoint path after this base URL: the Anthropic provider uses `/anthropic`, the OpenAI provider uses `/openai/v1`, and the Chat Completions provider uses `/v1`.

## Install avante.nvim with lazy.nvim and the source build

Create `~/.config/nvim/init.lua`. It bootstraps lazy.nvim and loads the plugin specs from `lua/plugins`:

```lua filename="~/.config/nvim/init.lua"
vim.g.mapleader = " "
vim.opt.laststatus = 3

local lazypath = vim.fn.stdpath("data") .. "/lazy/lazy.nvim"
if not (vim.uv or vim.loop).fs_stat(lazypath) then
  vim.fn.system({
    "git",
    "clone",
    "--filter=blob:none",
    "--branch=stable",
    "https://github.com/folke/lazy.nvim.git",
    lazypath,
  })
end
vim.opt.rtp:prepend(lazypath)

require("lazy").setup("plugins")
```

Create `~/.config/nvim/lua/plugins/avante.lua` with the plugin spec. The `build` field runs `make`, which builds avante.nvim from its source. On Windows, follow the build steps in the [avante.nvim README](https://github.com/yetone/avante.nvim) instead.

```lua filename="~/.config/nvim/lua/plugins/avante.lua"
local base = "https://br-example-api.ai.c-10.us-east-2.aws.neon.tech"
local token_cmd = "cmd:cat ~/.neon-ai-gateway-token"

return {
  {
    "yetone/avante.nvim",
    build = "make",
    event = "VeryLazy",
    version = false,
    ---@module 'avante'
    ---@type avante.Config
    opts = {
      instructions_file = "avante.md",
      mode = "agentic",
      provider = "claude",
      providers = {
        claude = {
          endpoint = base .. "/anthropic",
          model = "claude-sonnet-5-5",
          api_key_name = token_cmd,
          extra_request_body = {
            max_tokens = 20480,
            thinking = { type = "between_tools" },
          },
        },
        claude_haiku = {
          __inherited_from = "claude",
          model = "claude-haiku-5-5",
          extra_request_body = {
            max_tokens = 20480,
            thinking = { type = "disabled" },
          },
        },
        openai = {
          endpoint = base .. "/openai/v1",
          model = "gpt-5-5",
          support_previous_response_id = false,
          api_key_name = token_cmd,
        },
        openai_codex = {
          __inherited_from = "openai",
          model = "gpt-5-3-codex",
          support_previous_response_id = false,
        },
        neon_chat = {
          __inherited_from = "openai",
          endpoint = base .. "/v1",
          model = "kimi-k3",
          use_response_api = false,
          api_key_name = token_cmd,
        },
      },
      behaviour = {
        auto_apply_diff_after_generation = false,
      },
      windows = {
        width = 50,
      },
      selector = {
        provider = "mini_pick",
      },
    },
    dependencies = {
      "MunifTanjim/nui.nvim",
      { "ColinKennedy/mega.cmdparse", dependencies = { "ColinKennedy/mega.logging" } },
      {
        "nvim-mini/mini.pick",
        config = function() require("mini.pick").setup() end,
      },
      "nvim-tree/nvim-web-devicons",
      {
        "MeanderingProgrammer/render-markdown.nvim",
        opts = {
          file_types = { "markdown", "Avante" },
        },
        ft = { "markdown", "Avante" },
      },
    },
  },
}
```

Start Neovim once and let lazy.nvim install the plugins and run the build. Quit with `:qa` when the install finishes.

## Add the gateway providers

Each provider in the config points at one endpoint, and each one sets its own thinking mode. avante.nvim lets you pick a provider at runtime, so you can move between endpoints without restarting Neovim.

The `claude` provider uses the Anthropic Messages endpoint with Claude Sonnet 5.5. It sets `thinking` to `between_tools`, which turns on thinking between tool calls. The `claude_haiku` provider inherits that setup but sets thinking to `disabled`, which is the setting this guide uses for Haiku.

The `openai` provider uses the Responses endpoint with GPT-5.5. Set `support_previous_response_id = false`. Without it, avante.nvim sends `previous_response_id` in each request, and the gateway rejects it with a `400`. The `openai_codex` provider inherits this setting for GPT-5.3 Codex.

The `neon_chat` provider uses the Chat Completions endpoint, with `use_response_api = false`. Kimi K3 is the default model there. You can switch it to Gemini, GLM, Qwen, Grok, Llama, gpt-oss, or Claude Opus 5.5 from the model picker, as described in [Switch providers and models](#switch-providers-and-models).

The `cmd:` value keeps the token out of Neovim's environment. A shell that the agent runs can still read the token file, so keep the file readable only by your user.

Open Neovim, then run `:AvanteSwitchProvider` to list the providers from the config.

## Run the sidebar agent with tools

Open a project folder in Neovim, then open the sidebar with `:AvanteChat`. The sidebar uses the provider in the config. In `agentic` mode, the model can read files, write files, and run commands. Send the first task from the input panel with `<C-s>`:

```text shouldWrap
Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

The model writes the file, runs it with `node primes.mjs`, and reports the output. Node prints the array of primes like this:

```text
[
   2,  3,  5,  7, 11,
  13, 17, 19, 23, 29
]
```

The reply repeats that output, which shows the model ran the script through a tool call and read the result.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_...                               Default AI gateway credential      user            ai_gateway:invoke            2026-12-28T15:29:01Z
nak_live_...                               Default object storage credential  user            storage:read, storage:write  2026-12-28T15:29:01Z
nak_live_...                               avante-nvim                        user            ai_gateway:invoke            2026-12-28T16:20:50Z
```

## Give the agent project instructions with avante.md

avante.nvim reads the file named in `instructions_file` and sends it with each request. This config uses `avante.md`, so put instructions for the whole project in that file. This example adds a short project note:

```markdown filename="avante.md"
# Project notes for avante

- Use ES modules (`.mjs` files) and two-space indentation.
- Print results with `console.log`.
- The project codename is Lantern.
```

Ask the agent about the codename without a tool call. A reply that names Lantern shows that the file reached the model. Keep the file short, because avante.nvim sends it with each request.

## Switch providers and models

Use `:AvanteSwitchProvider` to change the provider for the open sidebar. Use `:AvanteModels --all` to pick a model from the models of all providers in one list.

Run `:AvanteModels --all` and pick `claude-opus-5-5`. The picker selects it on the `neon_chat` provider, which is the only provider in this guide that runs Opus 5.5. To pick a different model, such as `gemini-3-8-flash` or `gpt-oss-120b`, run `:AvanteModels --all` again.

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                                    | Provider                 | Endpoint           |
| --------------------------------------------------------- | ------------------------ | ------------------ |
| Claude                                                    | `claude`, `claude_haiku` | Anthropic Messages |
| GPT                                                       | `openai`, `openai_codex` | OpenAI Responses   |
| Claude, Kimi, Gemini, GLM, Qwen, Grok, Llama, and gpt-oss | `neon_chat`              | Chat Completions   |

Within the Claude family, only Sonnet and Haiku work on the Messages endpoint, so route Opus through `neon_chat`. To add a Claude model that works on the Messages endpoint, copy a provider block and change `model` and `thinking`. Output limits and reasoning options for each model appear in [`https://neon.com/models.json`](https://neon.com/models.json), under `limit` and `reasoning`.

## Edit a selection with AvanteEdit

Select lines in visual mode, then run `:AvanteEdit` with the instruction. avante.nvim sends the selection and the instruction to the model, then applies the change to the buffer. This example asks for a default value and a comment on `greet.mjs`:

```text shouldWrap
:AvanteEdit Add a default value of "world" to the name parameter and a comment above the function that says what it returns.
```

Save the buffer with `:w`, then compare the change with `git diff greet.mjs`. The diff shows each line the edit removed or added. Check it before you commit, because a model edit can change lines you didn't select.

This guide uses `:AvanteEdit` for edits and leaves the sidebar's apply actions out.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `avante-nvim` credential's token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one has the name `avante-nvim`, use the one without a `revoked_at` field. Then rotate it and save the new token to the same file. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && echo "$TOKEN" > ~/.neon-ai-gateway-token
unset CREDENTIAL TOKEN
```

The CLI warns that a replica may accept the previous secret for a short time. Wait a moment before you test the new token. A new Neovim session reads the rotated file, so its requests use the new token.

To stop avante.nvim from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

After a revoke, the sidebar shows the gateway's error:

```text
Error: ProviderResponseError: status 401 Unauthorized:
{"type":"error","error":{"type":"authentication_error","message":"invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication","recovery_url":"https://neon.com/docs/ai-gateway/authentication"}}
```

To connect again, create a new credential as in [Create a credential for avante.nvim](#create-a-credential-for-avantenvim), save it to `~/.neon-ai-gateway-token`, and send the message again.

</Steps>

## Usage limits

Each request from avante.nvim includes the system prompt, the tool definitions, and the chat so far. A long chat can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). When a request gets a `429`, avante.nvim shows the error in the sidebar. Send the message again after the limit resets.

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Error: ProviderResponseError: status 401 Unauthorized:</summary>

The credential is revoked or the token file holds an old token. Create a new credential, save it to `~/.neon-ai-gateway-token`, and send the message again. The error text is shown in [Rotate and revoke the credential](#rotate-and-revoke-the-credential).

</details>

<details>
<summary>ai gateway upstream model rejected the request: "thinking.type.between_tools" is not supported for this model</summary>

Use the `neon_chat` provider with `claude-opus-5-5`, as in [Switch providers and models](#switch-providers-and-models). Switching to `adaptive` on the Messages endpoint returns a `400` about `block_binding`.

</details>

<details>
<summary>The gateway does not support the previous_response_id parameter for OpenAI Responses API.</summary>

Add `support_previous_response_id = false` to the `openai` provider, as shown in [Add the gateway providers](#add-the-gateway-providers).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Why does the config read the token from a file instead of an environment variable?">
An environment variable reaches the child processes that Neovim starts, including the shells that avante.nvim runs for tools, so the token would reach those shells too.
</FaqItem>

<FaqItem question="Why does each endpoint need its own provider?">
The Messages, Responses, and Chat Completions endpoints take different request bodies and different thinking settings. A provider sets the endpoint and the options that match it, so each model gets a body that it accepts.
</FaqItem>

<FaqItem question="Which model should I use for the sidebar agent?">
Claude Sonnet 5.5 on the `claude` provider works for the agent with tools. Pick the model you want with `:AvanteModels --all`, or switch providers with `:AvanteSwitchProvider`.
</FaqItem>

</Faq>

<NeedHelp/>

## Next steps

- Read [AI Gateway authentication](/docs/ai-gateway/authentication) for how credentials and branches work together.
- Read the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), and [Chat Completions](/docs/ai-gateway/chat-completions) endpoint references for the request formats that these providers use.
- Check the [model catalog](/docs/ai-gateway/overview#available-models) for current model IDs before you add a provider.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.
