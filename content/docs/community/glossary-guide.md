---
title: Glossary guidelines
subtitle: How to write and maintain entries in the Neon glossary
summary: >-
  Rules for adding and editing entries in the Neon glossary: which terms
  belong, heading format, how to write a standalone definition without
  details that go stale, the Core Neon terms section, and aliases for
  renamed terms.
enableTableOfContents: true
updatedOn: '2026-12-08T00:38:15.296Z'
---

The [glossary](/docs/reference/glossary) is a reference that AI agents load often, so each entry has to be correct on its own and cheap to keep correct. These rules apply on top of the [style guide](/docs/community/style-guide).

## What belongs in the glossary

- Include terms that are specific to Neon, and common terms that Neon uses with a specific meaning, such as branch, compute, endpoint, and project.
- Leave out general Postgres, cloud, and computing terms that Neon uses in the usual way, such as Kubernetes, RAM, or CIDR notation. Link to the Postgres docs or another reference from the page that uses the term instead.
- Include only terms the docs use. Remove an entry when its feature is no longer documented.

## Headings

- Use sentence case, as for any heading. Write a [Neon feature name](/docs/community/style-guide#product-name-casing) the way `.claude/neon-terminology.md` capitalizes it: "Root branch", "Scale to Zero", "IP Allow".
- Use the singular noun form: "Read replica", not "Read replicas". Keep the plural for units and for feature names that are plural: "CU-hours", "Protected branches".
- Put an acronym in parentheses after the full name: "Point-in-time restore (PITR)". Add an alias entry under the acronym if readers search for it.
- Keep entries in alphabetical order, ignoring case.
- Renaming a heading changes its anchor. Update the links to the old anchor in the same change.

## Definitions

- Start with the category, then say what sets the term apart: "A copy-on-write clone of your data that ...". Don't open by repeating the term ("A branch is ...").
- Write a definition that makes sense on its own, without "this", "above", or "see below", because agents and search results often show one entry out of context.
- When Neon's meaning differs from the common one, say how in one sentence.
- Keep it to one to three sentences. Don't use code blocks, tables, lists, or images. Put the detail on the linked page.
- Leave out facts that change: limits, prices, plan availability, version numbers, and release status. Link to the page that owns them.
- Link each full entry to the docs page that explains the concept. Link other glossary terms where the definition uses them: `[compute](#compute)`.

## Core Neon terms

The glossary opens with a "Core Neon terms" section, before the alphabetical entries. Some agent fetch tools shorten long pages, so the terms that matter most come first.

- Include the terms from the [Neon object model](/docs/concepts/the-object-model) and each top-level product area, such as branch, compute, Object Storage, and snapshot. Leave out features that most tasks don't depend on, such as Schema Diff or protected branches. They belong only in the alphabetical entries.
- Group the terms under bold labels, not headings, so they don't crowd the page outline: Structure, Backend services, Compute, Connecting, Data recovery, and Tools.
- Give each term one line: the term, linked to its full entry, then a one-sentence definition. For example: "[Branch](#branch): A copy-on-write clone of your data that ...".
- Keep each line consistent with the first sentence of the full entry, and update both in the same change.
- When a new product area launches, add its main term to the matching group.

## Aliases and renamed terms

- Use one entry per concept. For a synonym or an acronym, add a short alias entry that points to the main one: "See [Token](#token)."
- When a term is renamed, keep an alias under the old name so readers who search for it find the new one: "Former name for [Realtime](#realtime)."
- Use "Also see [Term](#anchor)." only when a related entry helps the reader.

<NeedHelp/>
