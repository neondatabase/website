---
title: 'Neon CLI command: ask'
subtitle: 'Ask the Neon assistant a question from the terminal'
summary: >-
  The Neon CLI `ask` command sends a question to the Neon assistant and prints
  the answer in your terminal. It answers from Neon's documentation and needs no
  login; use `--output json` for machine-readable output when scripting or
  calling it from an agent.
enableTableOfContents: true
updatedOn: '2026-12-10T22:22:30.654Z'
---

The `ask` command sends a question to the Neon assistant and prints the answer to your terminal: `neon ask "<question>"`. The assistant answers from Neon's documentation, so keep questions scoped to Neon and Lakebase Postgres rather than general chat. No login is required, and it doesn't touch your projects or account. To find docs pages on a topic, use [`neon docs search`](/docs/cli/docs). To send feedback to the Neon team instead, use [`neon feedback`](/docs/cli/feedback).

The answer is natural-language text, not structured data. By default it streams as markdown, use `--output json` to get the answer back as a single `text` field you can parse.

## Usage

<CliUsage command="ask" />

Pass your question as an argument, as in `neon ask "<question>"`. The `--prompt` flag takes the same question, so scripts that already use it keep working. Pass one or the other, not both.

## Options

<CliOptions command="ask" />

`--output json` and `--output yaml` both return the full answer at once as a single `text` field, instead of streaming markdown.

## Examples

Ask a question:

```bash
neon ask "How do schema-only branches work?"
```

Get the answer as JSON so you can process it in a script:

```bash
neon ask "What is a Neon project?" --output json
```
