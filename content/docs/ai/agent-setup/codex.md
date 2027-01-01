---
title: Set up Neon in Codex
subtitle: Install the Neon plugin in the Codex CLI or the Codex app
summary: >-
  Install the Neon plugin in OpenAI Codex from the plugin directory (`/plugins`
  in the Codex CLI, or Plugins in the Codex app), or run `npx neon@latest
  plugins --agent codex`. The plugin bundles the Neon MCP Server, shown in
  Codex as the Neon app, and Neon's agent skills. Also covers MCP-only setup in
  .codex/config.toml and skills-only setup.
enableTableOfContents: true
agentPrompt: I use Codex.
redirectFrom:
  - /docs/ai/ai-codex-plugin
updatedOn: '2026-12-21T09:46:11.056Z'
---

The Neon plugin gives [OpenAI Codex](https://developers.openai.com/codex/) Neon's [agent skills](https://developers.openai.com/codex/skills/), so it knows how to build on Neon. It also adds the Neon MCP Server, so Codex can act on your Neon account. In Codex, the MCP Server appears as the **Neon** app.

## Install the plugin

<Tabs labels={["Codex CLI", "Codex app", "Neon CLI"]}>

<TabItem>

In the Codex CLI, run `/plugins`, open **Neon**, and choose **Add to Codex**. To install the Codex CLI first, see [Codex CLI](https://developers.openai.com/codex/cli).

</TabItem>

<TabItem>

In the Codex app, open **Plugins**, search for **Neon**, and choose **Add to Codex**.

</TabItem>

<TabItem>

Install the plugin:

```bash
npx neon@latest plugins --agent codex
```

</TabItem>

</Tabs>

If Codex asks you to connect Neon, follow the prompts. To set up the plugin and link a Neon project in one step, run [`npx neon@latest init`](/docs/cli/init) instead.

## Check that it works

Start a new thread, or type `@` to pick the **Neon** plugin, and ask:

```text
Use Neon to create a new Postgres database for my project and help me connect to it.
```

## Other ways to install

### MCP Server only

```bash
npx add-mcp https://mcp.neon.tech/mcp -a codex
```

This adds a `neon` entry to `.codex/config.toml` (add `-g` to write `~/.codex/config.toml` instead). Restart Codex. If Codex doesn't prompt you to sign in, run `codex mcp login neon` and click **Authorize** in the OAuth window.

Or run [`npx neon@latest mcp --agent codex`](/docs/cli/mcp). For read-only mode and other access controls, see the [Neon MCP Server](/docs/ai/neon-mcp-server) reference.

Codex reads a project's `.codex/config.toml` only for folders you trust in Codex. In an untrusted folder, Codex skips the file, and the Neon MCP Server doesn't load. If you run `npx neon@latest mcp --project --agent codex` in an untrusted folder, the CLI prints a warning that names the folder. To fix it, open Codex in that folder and choose to trust it, or add the folder with `trust_level = "trusted"` to `~/.codex/config.toml`.

### Skills only

```bash
npx neon@latest skills --agent codex
```

For a schema refactoring walkthrough, see [Safe AI-powered schema refactoring with OpenAI Codex and Neon](/guides/openai-codex-neon-mcp). If something isn't working, see [MCP troubleshooting](/docs/ai/neon-mcp-server#troubleshooting).

## Run the Codex CLI on Neon AI Gateway

The Codex CLI can also use [Neon AI Gateway as its model provider](/guides/codex-neon-ai-gateway), with a Neon credential instead of an OpenAI API key or a ChatGPT plan.

<NeedHelp/>
