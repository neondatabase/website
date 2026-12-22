---
title: AI tools for documentation
subtitle: Claude commands available when working on Neon docs
summary: >-
  Claude slash commands in the Neon website repo automate common documentation
  tasks. Includes writing and rewriting pages, quality checks, MDX validation,
  and PR descriptions. Use this reference to choose the right command for each
  task. Commands are stored in .claude/commands/.
enableTableOfContents: true
updatedOn: '2026-12-08T00:38:15.296Z'
---

The Neon website repo includes Claude commands for common documentation tasks. All changes are reviewed by humans via pull requests.

The voice and mechanical rules these commands apply are defined once in the [Style guide](/docs/community/style-guide). The commands enforce that guide; they don't define their own rules.

The commands are the files under `.claude/commands/` in the [website repository](https://github.com/neondatabase/website).

## Writing content

| Command           | Description                                                                                                                               |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `/simple-content` | Single-thread workflow with confirmation at each step. Use for new pages, edits to existing pages, or smaller additions.                  |
| `/review-content` | Review a page for terminology, voice, structure, and MDX compliance. Produces a structured findings report with an option to apply fixes. |
| `/humanize`       | Remove AI writing patterns and apply Neon voice: contractions, active voice, direct address, concise sentences.                           |
| `/improve-intro`  | Rewrite just the first paragraph of a page to match Neon style.                                                                           |
| `/golden-corpus`  | Load exemplary doc files by type for style and structure reference.                                                                       |

## Docs quality

| Command              | Description                                                                                                                       |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `/validate`          | Pre-commit check: frontmatter, stray h1 headings, navigation entry, image paths, `redirectFrom` format, em dashes, then Prettier. |
| `/check-consistency` | Find other pages that say the same thing; surface duplication and drift.                                                          |
| `/redirect-update`   | After moving or renaming a file: add `redirectFrom`, update links and navigation.                                                 |

## Pull requests

| Command      | Description                                                                |
| ------------ | -------------------------------------------------------------------------- |
| `/update-pr` | Draft or update a PR title and description from changed files and commits. |

## Reference and navigation

| Command                  | Description                                                                  |
| ------------------------ | ---------------------------------------------------------------------------- |
| `/navigation-principles` | Reference for `navigation.yaml` structure and how to add pages and sections. |

<NeedHelp/>
