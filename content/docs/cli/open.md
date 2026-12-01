---
title: 'Neon CLI command: open'
subtitle: 'Open the linked project in the Neon Console in your browser'
summary: >-
  The Neon CLI `open` command opens your linked project's dashboard in the Neon
  Console in your default browser. It resolves the project from an explicit
  `--project-id`, the `NEON_PROJECT_ID` environment variable, or your local
  `.neon` context file. Use it to jump from the terminal to the Console without
  looking up the project URL.
enableTableOfContents: true
updatedOn: '2026-11-30T23:26:47.325Z'
---

The `open` command opens the linked project's dashboard in the [Neon Console](https://console.neon.tech) in your default browser. It resolves the project from your local `.neon` [context file](/docs/cli/link), so run [`neon link`](/docs/cli/link) or [`neon set-context`](/docs/cli/set-context) first, or pass `--project-id` or set `NEON_PROJECT_ID` to target a project directly. `--project-id` wins over `NEON_PROJECT_ID`, which wins over the context file. If none of them names a project, the command tells you to run `neon link`.

## Usage

<CliUsage command="open" />

## Options

<CliOptions command="open" />

## Examples

Open the project linked in the current directory's `.neon` context file:

```bash
neon open
```

```text
Opening https://console.neon.tech/app/projects/cold-grass-40154007 in your browser.
```

Open a specific project without relying on the linked context:

```bash
neon open --project-id cold-grass-40154007
```
