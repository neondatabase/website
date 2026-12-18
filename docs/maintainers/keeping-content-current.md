# Keeping content current

Several parts of the site are generated from sources outside this repo: the Neon API spec, the Neon CLI, the Realtime SDK, the agent skills repos, and the AI Gateway model catalog. Nothing regenerates them on its own. When the source changes, someone runs a refresh command, reviews the diff, and opens a PR.

This page lists each refresh task: when to run it, what it reads, what it writes, and what to commit. For the steps the build runs on every `npm run dev` and `npm run build`, see [Build pipeline](build-pipeline.md).

Run every command from the repo root with dependencies installed (`npm ci`).

## Summary

| What's on the site                                                                | Refresh when                                         | Command                                                                       | Commit                                                                                 |
| --------------------------------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| [CLI reference](#cli-reference) (`/docs/cli/*`)                                   | A new Neon CLI release (`neon` on npm), about weekly | `npm run cli-docs -- refresh`                                                 | `scripts/docs-checks/neonctl/schema.json`                                              |
| [CLI tab on API reference pages](#cli-and-mcp-tabs-on-api-reference-pages)        | Same CLI release, or a new MCP server version        | `node scripts/build-coverage-data.mjs`                                        | `scripts/data/cli-coverage.json`, `mcp-coverage.json`, `mcp-tool-definitions.json`     |
| [API reference](#api-reference) (`/docs/reference/api/*`)                         | The public API spec changes                          | `npm run generate:api-ref`                                                    | `content/docs/api-navigation.yaml`, `content/docs/api-operation-ids.json`              |
| [Realtime SDK reference](#realtime-sdk-reference) (`/docs/realtime/sdks/*`)       | A new Realtime SDK release                           | `npm run update:realtime-sdk`, then `npm run generate:realtime-sdk-reference` | `vendor/realtime/sdk-docs.json`, `content/docs/shared-content/realtime-sdk-*.md`       |
| [Agent skills](#agent-skills) (`/docs/ai/skills/*`)                               | A skill changes in its upstream repo                 | `npm run update:skills`                                                       | `public/docs/ai/skills/`, the discovery indexes, `src/constants/static-md-manifest.js` |
| [AI Gateway model catalog](#ai-gateway-model-catalog) (`/models`, `/models.json`) | A model is added or changed                          | Updated by the build, or `npm run models:import`                              | `src/app/models.json/data.json`                                                        |
| [YouTube embeds](#youtube-video-data)                                             | You add a `YoutubeIframe` to a page                  | `npm run update:youtube-videos`                                               | `src/utils/data/youtube-videos.json`                                                   |
| [Copybook snapshots](#copybook-snapshots)                                         | You change a prompt the site shows                   | `npx copybook snapshot`                                                       | `copybook/snapshots/`                                                                  |

## CLI reference

The CLI reference pages render from `scripts/docs-checks/neonctl/schema.json`, which is parsed from the Neon CLI's source, not from `--help` output. A refresh updates the schema, and the pages pick it up at the next build with no page edits.

```bash
GITHUB_TOKEN=$(gh auth token) npm run cli-docs -- refresh
```

The command downloads the latest CLI release, regenerates `schema.json`, prints the commands and options that were added or removed, and runs the CLI docs tests. Setting `GITHUB_TOKEN` avoids GitHub's anonymous API rate limit.

After a refresh:

- A new top-level command needs a page in `content/docs/cli/`, a `navigation.yaml` entry, and a group mapping. `npm run cli-docs -- scaffold <name> --group <group-id>` creates all three.
- If the parser can't resolve a description, default, or list of choices, patch it in `scripts/docs-checks/neonctl/overrides.json`.
- Refresh the [CLI tab on API reference pages](#cli-and-mcp-tabs-on-api-reference-pages) for the same release.

`npm run dev` and `npm run build` print a warning when `schema.json` is behind the latest CLI on npm. The warning never fails the build. For the full tool reference, see [`scripts/docs-checks/neonctl/README.md`](../../scripts/docs-checks/neonctl/README.md).

## CLI and MCP tabs on API reference pages

Each API reference page has code example tabs. The CLI tab shows the `neon` command that calls the endpoint, and the MCP tab shows the MCP tool. Both come from coverage files that `scripts/build-coverage-data.mjs` builds by reading the CLI and MCP server source.

1. In `scripts/build-coverage-data.mjs`, set `NEONCTL_VERSION` to the CLI release in `schema.json` (for example, `neon@9.13.0`). Set `MCP_VERSION` to the MCP server commit to document.
2. Run the script:

   ```bash
   node scripts/build-coverage-data.mjs
   ```

3. Check the diff of `scripts/data/cli-coverage.json`. The script builds command names from the CLI file name and the action, so it can produce commands that don't exist for nested subcommands. Check each new command against `schema.json`. Pin a wrong or missing one in `CLI_MANUAL` in the same script and run it again.

Keep `NEONCTL_VERSION` on the same release as `schema.json`. When the two drift apart, API reference pages miss CLI tabs for newer commands.

## API reference

The API reference is generated from the public OpenAPI spec. `npm run dev` and `npm run build` regenerate the pages every time, but the navigation and operation ID files are committed, and the build only warns when they're out of date.

```bash
npm run generate:api-ref
npm run check:api-ref-generated
```

Commit `content/docs/api-navigation.yaml` and `content/docs/api-operation-ids.json`. To change what a page says, edit the overlay pages in `content/api-docs/` or the generator config, not the generated output. `npm run audit:api-ref` reports spec problems, and `npm run audit:field-groups` reports request body fields that need a section in the field group config.

For the full generator reference, see [`scripts/generate-api-ref.md`](../../scripts/generate-api-ref.md) and [`scripts/field-group-config.md`](../../scripts/field-group-config.md).

## Realtime SDK reference

The Realtime SDK reference is rendered from a TypeDoc artifact built from the SDK source. It takes two steps:

```bash
npm run update:realtime-sdk               # needs a local neon-pkgs checkout (NEON_PKGS_PATH, default ../neon-pkgs)
npm run generate:realtime-sdk-reference
```

Commit the vendored JSON and the regenerated partials together, and name the SDK branch and commit in the PR description. A PR check fails if the partials don't match the artifact. For details, see [`scripts/generate-realtime-sdk-reference.md`](../../scripts/generate-realtime-sdk-reference.md).

## Agent skills

The skills under `public/docs/ai/skills/` are copies of skills that live in their own repos. `config/skills.json` lists each skill and its source. Never edit the copies here: change the skill upstream, then sync.

```bash
GITHUB_TOKEN=$(gh auth token) npm run update:skills
```

This syncs the skills, regenerates the discovery indexes under `public/.well-known/` and `public/docs/.well-known/`, rebuilds the `public/.well-known/agent-skills/<skill>.tar.gz` archive for each skill with files beyond `SKILL.md`, and regenerates the static markdown manifest. Commit all of them together. A PR check and a daily job compare the copies with upstream.

## AI Gateway model catalog

The model catalog at `/models` and `/models.json` reads `src/app/models.json/data.json`. Production builds refresh this file from the Neon AI Gateway when maintainer credentials are set. Without them, the build uses the committed file.

- Model capabilities that the gateway doesn't supply live in `src/app/models/capabilities.json`.
- `npm run models:import` fills fields the gateway doesn't supply, such as release dates, from the public models.dev catalog. It changes only the models you name.
- `npm run check:models-sync` compares the published catalog with models.dev. A daily job runs it and reports differences in an issue.

## YouTube video data

`src/utils/data/youtube-videos.json` holds metadata for every YouTube video embedded in content. After you add a `YoutubeIframe`, run:

```bash
npm run update:youtube-videos
```

Commit the updated JSON. Don't edit it by hand.

## Copybook snapshots

The code snippets, commands, and agent prompts the site shows are tracked with Copybook (`copybook.config.mjs`). After you change one, update the snapshots:

```bash
npx copybook status --json
npx copybook snapshot
npx copybook check
```

Commit the snapshots with the change. A PR check fails if a snapshot is out of date. For details, see `AGENTS.md` and [`.agents/skills/copybook/SKILL.md`](../../.agents/skills/copybook/SKILL.md).

## Updates that come from outside this repo

Some changes arrive as PRs or issues from automation instead of a command you run:

- **Dependabot** opens weekly PRs for npm packages and GitHub Actions. See [`DEPENDENCY_UPDATES.md`](../../DEPENDENCY_UPDATES.md).
- **Scheduled checks** open or comment on a GitHub issue when they find drift: agent skills, MCP tool categories, docs code samples against the API and SDK, agent discovery endpoints, and the model catalog. See [CI checks and scheduled jobs](ci-and-scheduled-jobs.md).
- **Docs team automation** maintained outside this repo can open PRs for recurring updates, such as syncing the roadmap page with the changelog. Review those PRs like any other.
