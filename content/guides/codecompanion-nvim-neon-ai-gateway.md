---
title: Use CodeCompanion.nvim with Neon AI Gateway
subtitle: Connect CodeCompanion.nvim in Neovim to Neon AI Gateway's Anthropic Messages, OpenAI Responses, Gemini, and Chat Completions endpoints, and run Claude, GPT, Gemini, Kimi, and other models with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T13:30:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[CodeCompanion.nvim](https://github.com/olimorris/codecompanion.nvim) is an AI assistant for Neovim. It opens a chat buffer, edits code inline, and runs tools such as file reads, file edits, and shell commands in your project. Each provider is an adapter with its own URL, key, and model list.

[Neon AI Gateway](/docs/ai-gateway/overview) gives each branch of your project an [Anthropic Messages endpoint](/docs/ai-gateway/anthropic-messages), an [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses), a [Gemini endpoint](/docs/ai-gateway/gemini), and a [Chat Completions endpoint](/docs/ai-gateway/chat-completions). This guide sets up one adapter for each endpoint, so each model family goes to the endpoint it works with best.

One Neon credential covers all four endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to store the credential in a token file and point CodeCompanion at the gateway. You'll also check the connection, choose models, edit code inline, and rotate or revoke the credential.

## Demo

The tabs below show CodeCompanion.nvim v20.7.0 in Neovim v0.13.0 through the gateway on Linux.

<Tabs labels={["Session", "Models", "Inline edit", "Approvals"]}>

<TabItem>

**Session** shows the chat running `primes.mjs` with `node` and the output of that run.

![CodeCompanion running primes.mjs with node through Neon AI Gateway](https://cdn.neonapi.io/public/guides/codecompanion-nvim-neon-ai-gateway/codecompanion-nvim-neon-ai-gateway-session.png)

</TabItem>

<TabItem>

**Models** shows the adapter picker with the Neon adapters, then the model picker for Neon Claude.

![CodeCompanion adapter picker listing neon_claude, neon_chat, neon_gemini, and neon_gpt, followed by a model picker listing Claude Sonnet 5.5, Haiku 5.5, and Opus 5.5](https://cdn.neonapi.io/public/guides/codecompanion-nvim-neon-ai-gateway/codecompanion-nvim-neon-ai-gateway-picker.png)

</TabItem>

<TabItem>

**Inline edit** shows a `:CodeCompanion` request on `primes.mjs`. The green line is the proposed comment, and `ga` accepts the hunk.

![CodeCompanion inline edit diff adding a comment above the first line of primes.mjs](https://cdn.neonapi.io/public/guides/codecompanion-nvim-neon-ai-gateway/codecompanion-nvim-neon-ai-gateway-inline.png)

</TabItem>

<TabItem>

**Approvals** shows the proposed changes to `primes.mjs` in a floating window. Press `g2` to accept them before the file is written.

![CodeCompanion approval window showing proposed changes to primes.mjs with the options View, Always accept, Accept, Reject, and Cancel](https://cdn.neonapi.io/public/guides/codecompanion-nvim-neon-ai-gateway/codecompanion-nvim-neon-ai-gateway-approve.png)

</TabItem>

</Tabs>

## How CodeCompanion uses the gateway

CodeCompanion reads the key of each adapter when it needs one. This guide sets the key to a `cmd:` value, which runs `cat` on your token file, so the config doesn't hold the token. CodeCompanion then sends each model request with its tool definitions to the endpoint of the adapter that the model uses. When the model asks for a tool, such as a file edit or a shell command, CodeCompanion asks you to approve it, runs it in Neovim, and sends the output in the next request. The gateway only receives model requests:

<InlineSvg src="/docs/guides/codecompanion-nvim-neon-ai-gateway/codecompanion-nvim-neon-ai-gateway-flow.svg" title="CodeCompanion in Neovim reads a Neon AI Gateway token from a cmd value in init.lua when it needs one. The token comes from a token file that only your user can read. CodeCompanion sends each model request with its tools to your branch's gateway host: Claude models to /anthropic/v1/messages, GPT models to /openai/v1/responses, Gemini models to /gemini/v1beta, and the other models to /v1/chat/completions. The gateway streams the reply back. When the reply is a tool call, CodeCompanion asks for approval, runs the tool in Neovim, and sends the output in the next request." />

## Prerequisites

- [Neovim](https://neovim.io/) 0.13.0 or later, with [Git](https://git-scm.com/) on your path. [lazy.nvim](https://github.com/folke/lazy.nvim) clones lazy.nvim and the plugins the first time Neovim starts.
- [Node.js](https://nodejs.org/) 22 or later, if you want to run the example script that the guide asks CodeCompanion to write.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir codecompanion-neon && cd codecompanion-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name codecompanion-nvim-neon-ai-gateway --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project and branch to use. AI Gateway is enabled by default on new projects. If you want to use an existing project, run `neon link` without flags and choose it.

## Create a credential for CodeCompanion

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and the branches created from it, as described in [AI Gateway authentication](/docs/ai-gateway/authentication). Create one named `codecompanion` and save its token to a file, so the token doesn't appear in your terminal or shell history:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name codecompanion -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
touch ~/.neon-ai-gateway-token && chmod 600 ~/.neon-ai-gateway-token
echo "$TOKEN" > ~/.neon-ai-gateway-token
unset CREDENTIAL TOKEN
```

The file is readable only by your user. CodeCompanion reads it when it needs the key, so you don't paste the token into `init.lua`. A config file can be shared or committed, and a token in it would give anyone who reads the file access to your balance.

A separate credential for CodeCompanion lets you rotate or revoke it without affecting the `Default AI gateway credential` that new projects get, or your app credentials.

## Get the gateway URL

Each branch has its own gateway host. Run `neon status` in the project folder to see the project and branch:

```bash filename="Terminal"
neon status
```

```text
Project           codecompanion-nvim-neon-ai-gateway (hidden-shadow-55384801)
Region            aws-us-east-2
Postgres Version  18
Organization      org-little-queen-96793811
Branch            main (br-old-flower-bn1xmj0w)
Default           yes
```

Then look up the branch's gateway URL with `neon api`, using the project ID and branch ID from the output:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id>/ai_gateway
```

```json
{
  "enabled": true,
  "base_url": "https://br-old-flower-bn1xmj0w-api.ai.c-10.us-east-2.aws.neon.tech"
}
```

Each adapter needs its own URL, so add the endpoint path to `base_url` for each one:

| Adapter       | URL in `init.lua`                                            | CodeCompanion sends requests to |
| ------------- | ------------------------------------------------------------ | ------------------------------- |
| `neon_claude` | `base_url` + `/anthropic/v1/messages`                        | `/anthropic/v1/messages`        |
| `neon_gpt`    | `base_url` + `/openai/v1/responses`                          | `/openai/v1/responses`          |
| `neon_gemini` | `base_url` + `/gemini/v1beta/models/`                        | `/gemini/v1beta/models/`        |
| `neon_chat`   | `base_url`, with `/v1/chat/completions` added by the adapter | `/v1/chat/completions`          |

## Configure CodeCompanion.nvim

Create `~/.config/nvim/init.lua` with the content below. It loads CodeCompanion with lazy.nvim, defines four adapters on the gateway, and sets the default adapter for chats and inline edits:

```lua filename="~/.config/nvim/init.lua"
-- ~/.config/nvim/init.lua
local lazypath = vim.fn.stdpath("data") .. "/lazy/lazy.nvim"
if not vim.uv.fs_stat(lazypath) then
  vim.fn.system({ "git", "clone", "--filter=blob:none", "--branch=stable", "https://github.com/folke/lazy.nvim.git", lazypath })
end
vim.opt.rtp:prepend(lazypath)

local gateway = "https://br-old-flower-bn1xmj0w-api.ai.c-10.us-east-2.aws.neon.tech"
local token = "cmd:cat ~/.neon-ai-gateway-token"

require("lazy").setup({
  {
    "olimorris/codecompanion.nvim",
    version = "^20.0.0",
    dependencies = { "nvim-lua/plenary.nvim" },
    opts = {
      adapters = {
        acp = { opts = { show_presets = false } },
        http = {
          opts = { show_presets = false },
          neon_claude = function()
            return require("codecompanion.adapters").extend("anthropic", {
              formatted_name = "Neon Claude",
              url = gateway .. "/anthropic/v1/messages",
              env = { api_key = token },
              schema = {
                model = {
                  default = "claude-sonnet-5-5",
                  choices = {
                    ["claude-sonnet-5-5"] = {},
                    ["claude-haiku-5-5"] = {},
                    ["claude-opus-5-5"] = {},
                  },
                },
              },
            })
          end,
          neon_gpt = function()
            return require("codecompanion.adapters").extend("openai", {
              formatted_name = "Neon GPT",
              url = gateway .. "/openai/v1/responses",
              env = { api_key = token },
              schema = { model = { default = "gpt-5-5" } },
            })
          end,
          neon_gemini = function()
            return require("codecompanion.adapters").extend("gemini_legacy", {
              formatted_name = "Neon Gemini",
              url = gateway .. "/gemini/v1beta/models/${model}${stream}",
              env = { api_key = token },
              headers = { Authorization = "Bearer ${api_key}" },
              schema = { model = { default = "gemini-3-8-flash" } },
            })
          end,
          neon_chat = function()
            return require("codecompanion.adapters").extend("openai_compatible", {
              formatted_name = "Neon Chat",
              env = { url = gateway, api_key = token },
              schema = { model = { default = "kimi-k3" } },
            })
          end,
        },
      },
      display = {
        chat = {
          icons = {
            sync_all = "[sync] ",
            sync_diff = "[diff] ",
            chat_fold = "[fold] ",
            tool_pending = "[pending] ",
            tool_in_progress = "[running] ",
            tool_failure = "[failed] ",
            tool_success = "[done] ",
          },
        },
      },
      interactions = {
        chat = { adapter = "neon_claude" },
        inline = { adapter = "neon_claude" },
      },
      prompt_library = {
        ["Sieve workflow"] = {
          interaction = "chat",
          description = "Explain the sieve, write it, then shorten the explanation",
          opts = {
            alias = "sieve",
            adapter = { name = "neon_chat", model = "kimi-k3" },
            is_workflow = true,
          },
          prompts = {
            { { role = "user", content = "Explain in three sentences how the Sieve of Eratosthenes finds prime numbers." } },
            { { role = "user", content = "Write a JavaScript function that returns the first N primes with the sieve. Put it in a code block.", opts = { auto_submit = true, adapter = { name = "neon_claude", model = "claude-haiku-5-5" } } } },
            { { role = "user", content = "Shorten your explanation of the sieve to one sentence.", opts = { auto_submit = true } } },
          },
        },
      },
    },
  },
})
```

Each adapter extends a built-in one, and the URL decides where its requests go. `neon_claude` uses the Anthropic adapter, `neon_gpt` uses the OpenAI adapter on Responses, `neon_gemini` uses the Gemini adapter, and `neon_chat` uses the OpenAI-compatible adapter on Chat Completions. The `neon_gemini` adapter sends `Authorization: Bearer` because the gateway rejects the `x-goog-api-key` header.

The built-in Anthropic adapter fetches its model list from `api.anthropic.com` and sends the key in an `x-api-key` header. Without a pinned `choices` list, the gateway token goes to Anthropic's API, a third party, each time the adapter loads. Pinning the three Claude model names stops that fetch. This is how the CodeCompanion client behaves, not the gateway. The `acp` and `http` `show_presets` settings hide the built-in adapters, so the picker lists only the Neon adapters.

The `display` block replaces the default icons with plain text. The default icons are glyphs that some terminal fonts don't draw. The `prompt_library` entry defines the three-stage workflow that you run in [Run a three-stage workflow](#run-a-three-stage-workflow).

Start Neovim once and let lazy.nvim install the plugins, then quit with `:qa`.

## Check the connection

Open Neovim in a project folder, then open a chat with `:CodeCompanionChat`. Press `i` to type and `<C-s>` to send. Give the chat a task that uses the agent tool group, `@{agent}`, which lets the model write files and run commands:

```text shouldWrap
@{agent} Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output.
```

CodeCompanion shows the proposed file in a window and waits. Press `g2` to accept it. It then asks for approval before it runs `node primes.mjs`, and `g2` accepts that too. The model reports the output, which is the first 10 primes:

```text
2, 3, 5, 7, 11, 13, 17, 19, 23, 29
```

Each file write and each shell command waits for your choice. `g1` is the option labeled Always accept.

To see the credential on the Neon side, run `neon credentials list`:

```text
Token ID                                   Name                               Principal Type  Scopes                       Created At
nak_live_...                               Default AI gateway credential      user            ai_gateway:invoke            2026-12-28T15:29:01Z
nak_live_...                               Default object storage credential  user            storage:read, storage:write  2026-12-28T15:29:01Z
nak_live_...                               codecompanion                      user            ai_gateway:invoke            2026-12-28T16:20:50Z
```

## Choose a model

Press `ga` in a chat to open the adapter picker. It lists the four Neon adapters. Choose `neon_claude`, and a second picker lists its models. The first model in each list is the default for that adapter.

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                             | Adapter       | Endpoint               |
| ---------------------------------- | ------------- | ---------------------- |
| Claude                             | `neon_claude` | Anthropic Messages     |
| GPT                                | `neon_gpt`    | OpenAI Responses       |
| Gemini                             | `neon_gemini` | Gemini generateContent |
| Kimi, GLM, Qwen, Grok, and gpt-oss | `neon_chat`   | Chat Completions       |

The `neon_claude` adapter lists Claude Sonnet 5.5, Haiku 5.5, and Opus 5.5 because those are the names pinned in `choices`. To add another Claude model, add an entry to `choices` with its model ID from the catalog. Output limits and reasoning options for each model appear in [`https://neon.com/models.json`](https://neon.com/models.json), under `limit` and `reasoning`.

To use a model from another family, press `ga` and choose its adapter.

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `codecompanion` credential's token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one has the name `codecompanion`, use the one without a `revoked_at` field. Then rotate it and save the new token to the same file. The `[ -n "$TOKEN" ]` check keeps your saved token if the rotation fails:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
[ -n "$TOKEN" ] && echo "$TOKEN" > ~/.neon-ai-gateway-token
unset CREDENTIAL TOKEN
```

CodeCompanion keeps the token it read for the open session. The next request in an open chat sends the old token, and the gateway answers with this error:

```text
Error 401: {"type":"error","error":{"type":"authentication_error","message":"invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication","recovery_url":"https://neon.com/docs/ai-gateway/authentication"}}
```

CodeCompanion then clears the cached token. Send the message again, and the request reads the new token from the file and succeeds. The message that failed stays in the chat, so the second send repeats it.

To stop CodeCompanion from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked credential returns the same `401` error on the next request. To connect again, create a new credential as in [Create a credential for CodeCompanion](#create-a-credential-for-codecompanion).

</Steps>

## Edit code inline

Open the file you want to change, then run `:CodeCompanion` with the instruction. CodeCompanion shows the change as a diff in the buffer, with the proposed line marked as added. `ga` accepts the hunk under the cursor, and the buffer shows the change. Run `:w` to write the file to disk.

```text shouldWrap
:CodeCompanion Add a comment on the first line that says what the file prints. Keep the code otherwise unchanged.
```

Inline edits use the `inline` interaction from the config, which is `neon_claude` here. Running `ga` on a hunk accepts only that hunk, so review each one before you write the buffer.

## Add project rules with AGENTS.md

CodeCompanion reads an `AGENTS.md` file from the project folder and sends it with each new chat. Put instructions there that apply to the whole project. This example adds one instruction:

```markdown filename="AGENTS.md"
# AGENTS.md

Start every reply with the word PRIMEBOT and a colon.
```

A chat in that folder starts its replies with `PRIMEBOT:`, which shows that CodeCompanion sent the file with the message. Keep the file short, because CodeCompanion sends all of it with each chat.

## Reference a buffer

`` `#{buffer}` `` adds a reference to the buffer you were last in, which is the file path and buffer number. It doesn't add the file's text. Add `` `@{agent}` `` to the message, so the model can call its read tool and read the file:

```text shouldWrap
@{agent} #{buffer} In one sentence, what does this file print?
```

Without the agent tool group, the model sees only the path and answers that it can't tell what the file prints.

## Store notes in memory

`` `@{memory}` `` gives the model a tool that writes notes to a `memories` folder in the directory where Neovim started. Use it to keep facts about the project between chats:

```text shouldWrap
@{memory} Store a note in memory that this project prints primes with two spaces of indentation.
```

The model reports the file it created, such as `memories/project-prime-output-indentation.md`.

## Run a three-stage workflow

The `Sieve workflow` entry in the config is a prompt library workflow. It has three messages, and each message can switch the adapter and model. The first message runs on Kimi K3 through `neon_chat`, and the second runs on Claude Haiku 5.5 through `neon_claude`. Start it from a Neovim command line:

```text shouldWrap
:lua require("codecompanion").prompt("sieve")
```

The first answer explains the sieve in three sentences. The second writes a JavaScript function that returns the first N primes, and the third shortens the explanation to one sentence. Each stage waits for the previous one to finish, so the chat reads like one conversation across two providers.

## Run CodeCompanion in scripts and CI

The chat runs in Neovim, so a CI job can run the same agent loop headless. The job needs the plugins in `~/.local/share/nvim/lazy`, which lazy.nvim installs on your first start, and it needs a token in an environment variable. This CI config reads the variable by name. The `api_key` value is the name of an environment variable, and CodeCompanion sends that variable's value.

```lua filename="ci/init.lua"
-- ci/init.lua
-- Loads the plugins that lazy.nvim installed in the CI image, without a plugin manager.
local data = vim.fn.stdpath("data") .. "/lazy"
vim.opt.rtp:append(data .. "/codecompanion.nvim")
vim.opt.rtp:append(data .. "/plenary.nvim")

local gateway = "https://br-old-flower-bn1xmj0w-api.ai.c-10.us-east-2.aws.neon.tech"

require("codecompanion").setup({
  adapters = {
    http = {
      neon_claude = function()
        return require("codecompanion.adapters").extend("anthropic", {
          formatted_name = "Neon Claude",
          url = gateway .. "/anthropic/v1/messages",
          env = { api_key = "NEON_AI_GATEWAY_TOKEN" },
          schema = {
            model = {
              default = "claude-sonnet-5-5",
              choices = {
                ["claude-sonnet-5-5"] = { opts = { has_vision = true } },
              },
            },
          },
        })
      end,
    },
  },
  interactions = {
    chat = { adapter = "neon_claude" },
  },
})
```

The script sends the primes prompt, waits for the agent loop to end, and exits with `0` when each request succeeded. It exits with `1` when a request fails:

```lua filename="ci/run-primes.lua"
-- ci/run-primes.lua
-- Sends one prompt to the gateway, waits for the agent loop to finish, and exits with
-- 0 on success or 1 when a request fails.
local prompt = "@{agent} Create primes.mjs that prints the first 10 prime numbers, run it with node, and tell me the output."
local done, failed = false, false

local chat = require("codecompanion").chat({ approval_mode = "yolo" })

vim.api.nvim_create_autocmd("User", {
  pattern = "CodeCompanionRequestFinished",
  callback = function(ev)
    if ev.data and ev.data.bufnr == chat.bufnr and ev.data.status ~= "success" then
      failed = true
    end
  end,
})
vim.api.nvim_create_autocmd("User", {
  pattern = "CodeCompanionChatDone",
  callback = function(ev)
    if ev.data and ev.data.bufnr == chat.bufnr then
      done = true
    end
  end,
})

chat:add_buf_message({ role = "user", content = prompt })
chat:submit()
vim.wait(300000, function() return done or failed end, 200)
vim.wait(500, function() return false end, 100)

if done and not failed then
  vim.cmd("qa!")
else
  vim.cmd("cquit 1")
end
```

Run it from a folder that holds `ci/`, with the token in the environment. The `approval_mode = "yolo"` setting in the script accepts each tool call without asking, so run it only on a CI runner that you trust with the project:

```bash filename="Terminal"
NEON_AI_GATEWAY_TOKEN="$NEON_AI_GATEWAY_TOKEN" nvim --headless -u ci/init.lua "+luafile ci/run-primes.lua"
echo $?
```

The script exits with `0` when the token works and with `1` when it doesn't. The `echo` line prints that exit code. Store the token as a CI secret, and use a separate credential for each runner, as in [Create a credential for CodeCompanion](#create-a-credential-for-codecompanion).

## Usage limits

Each request from CodeCompanion includes the system prompt, the tool definitions, and the chat so far, so a long chat can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). When a request gets a `429`, CodeCompanion shows the error in the chat. Send the message again once the limit resets.

The gateway also returns `429` when your prepaid balance drops below $2. To add credits, see [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Troubleshooting

<details>
<summary>Error 401 with authentication_error after a rotation or revoke</summary>

The open chat still has the old token, or the credential was revoked. Send the message again after a rotation, since CodeCompanion reads the file again after the failed request. After a revoke, create a new credential and save it to `~/.neon-ai-gateway-token`, as in [Create a credential for CodeCompanion](#create-a-credential-for-codecompanion).

</details>

<details>
<summary>Error 401 in a CI run with no token set</summary>

The variable named in `api_key` isn't set. CodeCompanion then sends the variable name, `NEON_AI_GATEWAY_TOKEN`, as the key. The script exits with `1`, and the gateway returns the same `authentication_error` as an invalid token. Export the variable before you run the script.

</details>

<details>
<summary>The model says it can't see the file contents</summary>

`#{buffer}` sends only the path. Add `@{agent}` to the message, as in [Reference a buffer](#reference-a-buffer), so the model can read the file.

</details>

<details>
<summary>The chat icons show as boxes</summary>

The terminal font doesn't include the glyphs that the default icons use. Keep the `display` block in `init.lua`, which replaces them with plain text.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Why does the config read the token from a file instead of storing it?">
The `cmd:` value keeps the token out of `init.lua`. CodeCompanion runs the command once per working directory and reuses its output. It clears that output after a `401` or `403`, which is why a rotated token is picked up after one failed request.
</FaqItem>

<FaqItem question="Why are the Claude models listed by name in the config?">
The list stops the built-in Anthropic adapter from fetching its models, as described in the config section. It also lets the picker show only the three Claude models that work through the gateway.
</FaqItem>

<FaqItem question="Which model should I use for chats and inline edits?">
The default for both is Claude Sonnet 5.5 in `interactions`. Change `interactions.chat.adapter` or `interactions.inline.adapter` to use another adapter, or press `ga` in a chat to pick another adapter and model.
</FaqItem>

</Faq>

<NeedHelp/>

## Next steps

- Read [AI Gateway authentication](/docs/ai-gateway/authentication) for how credentials and branches work together.
- Read the [Anthropic Messages](/docs/ai-gateway/anthropic-messages), [OpenAI Responses](/docs/ai-gateway/openai-responses), [Gemini](/docs/ai-gateway/gemini), and [Chat Completions](/docs/ai-gateway/chat-completions) endpoint references for the request formats that these adapters use.
- Check the [model catalog](/docs/ai-gateway/overview#available-models) for the current model IDs before you add an entry to `choices`.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.
