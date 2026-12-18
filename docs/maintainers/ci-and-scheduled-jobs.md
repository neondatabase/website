# CI checks and scheduled jobs

This page lists the Git hooks, the checks that run on pull requests, and the jobs that run on a schedule. The workflow files in `.github/workflows/` are the source of truth for triggers and paths.

A check that **fails** turns the PR red. Treat a red check as a blocker and fix it before you merge. A check that **warns** or is **advisory** reports a problem without failing the PR.

## Git hooks

The hooks live in `.husky/` and are installed by `npm install` (the `prepare` script). Every hook first checks that `node_modules` exists, so a new Git worktree needs `npm ci --prefer-offline` before its first commit. Set `HUSKY=0` to skip the hooks.

| Hook         | What it runs                                                                                                                                                                       |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pre-commit` | lint-staged on staged files: Prettier and ESLint on code; the `updatedOn` stamp and Prettier on content pages; Prettier on changelog entries; the date line in `public/pricing.md` |
| `commit-msg` | commitlint with conventional commits. See "Commit messages" in `AGENTS.md`.                                                                                                        |
| `pre-push`   | `npm run test:unit:run`, the full Vitest suite. A failing test stops the push.                                                                                                     |

The unit tests don't run in CI on pull requests, only in the pre-push hook and in a weekly job. A PR edited in the GitHub web editor skips them.

## Pull request checks

Each check runs only when the PR changes the paths listed. Names match what GitHub shows on the PR.

| Check                                                           | Runs when the PR changes                                                                                                          | Result                                                        | Run it locally                                           | To fix a failure                                                                                                               |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Check content markdown is Prettier-formatted                    | `content/**/*.md`                                                                                                                 | Fails                                                         | `npm run check:md`                                       | `npm run fix:md`. The pre-commit hook does this for you.                                                                       |
| Warn on stale updatedOn stamps                                  | `content/**/*.md(x)`                                                                                                              | Warns                                                         | `npm run check:updated-on` (exits with an error locally) | `npm run stamp:updated-on -- <files>`, then commit                                                                             |
| Check docs vs @neon/sdk + OpenAPI spec                          | Content, `public/docs/**/*.md`, `content/docs/api-operation-ids.json`, API reference scripts, package files                       | Fails on broken code samples. API coverage gaps are advisory. | `npm run check:docs-api-consistency`                     | Fix the code sample to match the API or SDK                                                                                    |
| Copybook: check prompts                                         | `public/prompts/**`, `src/constants/agent-prompts.mjs`, `copybook/**`, `copybook.config.mjs`, package files                       | Fails. Also posts a report comment on the PR.                 | `npx copybook check --base origin/main`                  | `npx copybook snapshot`, then commit the snapshots                                                                             |
| Check the generated SDK reference against the vendored artifact | Realtime SDK docs and partials, `vendor/realtime/**`, `config/realtime-sdk.json`, Realtime SDK scripts, package files             | Fails                                                         | `npm run check:realtime-sdk-reference`                   | `npm run generate:realtime-sdk-reference`, then commit                                                                         |
| Check skills match upstream                                     | `public/docs/ai/skills/**`, `config/skills.json`, the skills sync and check scripts                                               | Fails                                                         | `npm run check:skills-sync`                              | Change the skill upstream, then `npm run update:skills`. Never edit the copies.                                                |
| Check MCP tool categories are in sync                           | The MCP setup configurator, `content/docs/shared-content/mcp-tools.md`, `content/docs/cli/mcp.md`                                 | Fails                                                         | `npm run check:mcp-categories`                           | Update `mcp-tools.md` and the configurator so the categories match                                                             |
| Verify agent-discovery endpoints                                | `config/agent-endpoints.yaml`, `src/app/.well-known/**`, the model catalog files and scripts, `next.config.js`, and related files | Fails                                                         | `npm run verify:agent-endpoints`                         | Follow the validator message. For skill index drift, run `npm run update:skills`.                                              |
| Dependencies available on Databricks proxy                      | Every PR                                                                                                                          | Fails                                                         | Not available outside the Neon CI environment            | Pin the new dependency to an older version. See [`DEPENDENCY_UPDATES.md`](../../DEPENDENCY_UPDATES.md).                        |
| E2E on Chrome                                                   | `src/**`, `tests/critical-flows/**`, Playwright config, `next.config.js`, package files                                           | Advisory. The test report is uploaded as an artifact.         | `npm run build`, then `npm run test:critical:quick`      | Download the report artifact and read the trace. See [`tests/critical-flows/README.md`](../../tests/critical-flows/README.md). |
| Vercel                                                          | Every PR                                                                                                                          | Fails if the preview deployment fails                         | `npm run build`                                          | Read the Vercel build log linked from the check                                                                                |

## Scheduled jobs

These run on `main` on a schedule (times in UTC), and most can also be started by hand from the Actions tab. When a job finds drift, it opens a GitHub issue, or comments on the open one, instead of failing a PR. Comment on the existing issue rather than opening a duplicate, and close it once the fix lands.

| Job                                    | Schedule                                | What it checks                                                                                   | Where results go                   |
| -------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------- |
| Verify agent-discovery endpoints       | Daily 08:00                             | The live agent discovery endpoints, and whether the public models.dev catalog lags ours          | A tracking issue                   |
| Check skills match upstream            | Daily 08:30                             | `public/docs/ai/skills/` against the upstream skill repos                                        | A drift issue                      |
| Check MCP tool categories are in sync  | Daily 09:00                             | The documented MCP tool categories against the live MCP server                                   | An issue                           |
| Check docs vs @neon/sdk + OpenAPI spec | Mondays 09:15                           | Code samples against the latest SDK and the live API spec, with stricter rules than the PR check | An issue                           |
| Unit Tests                             | Mondays 09:00                           | The full Vitest suite                                                                            | The run result                     |
| E2E on Chrome                          | Mondays 09:00, and every push to `main` | The critical user flows                                                                          | The run result and report artifact |
| Linkinator                             | Mondays 00:00                           | Broken links on neon.com. Advisory.                                                              | The run result                     |

## Jobs that run after a merge

| Job          | Runs when                                                                        | What it does                                        |
| ------------ | -------------------------------------------------------------------------------- | --------------------------------------------------- |
| Docs reindex | A push to `main` changes docs, branching content, or the API reference generator | Sends the changed pages to Neon's docs search index |
| Site reindex | A push to `main` changes guides or changelog entries                             | Sends the changed pages to Neon's site search index |

## Forks

`sync-fork-main.yml` is for forks of this repo, and runs only when a fork turns it on with a repository variable. It then resets the fork's `main` to this repo's `main` every 30 minutes, which discards commits made directly to the fork's `main`. Run against this repo, it would reset `main` to itself.

Some checks need credentials that forks don't have. The dependency check falls back to the public npm registry for PRs from forks, and the Copybook report comment is skipped.
