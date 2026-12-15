# Troubleshooting

Common failures when you work in this repo, and how to fix them.

## A commit or push stops with "no node_modules"

The Git hooks need `node_modules`. A new Git worktree doesn't have it. Run `npm ci --prefer-offline` in the worktree, then commit again. To skip the hooks for one commit, set `HUSKY=0`.

## A commit is rejected by commitlint

The `commit-msg` hook runs commitlint. Check that the message starts with a conventional type (`docs:`, `fix:`, `feat:`, `chore:`), that any scope is one of the allowed scopes in `.commitlintrc.json`, and that body lines are 100 characters or fewer.

## A push is rejected by the pre-push hook

The hook runs the full unit test suite. Run `npm run test:unit:run` to see the failure. If you changed a file in `content/docs/shared-content/`, the Markdown conversion snapshots may need updating: run `npx vitest run src/scripts/process-md-for-llms.test.js -u` and commit the updated snapshots.

## "Check content markdown is Prettier-formatted" fails

The commit skipped the pre-commit hook, for example a GitHub web edit or `HUSKY=0`. Run `npm run fix:md` and commit the result.

## "Warn on stale updatedOn stamps" warns on my PR

A changed page kept its old `updatedOn`, usually after a GitHub web edit. Run `npm run stamp:updated-on -- <files>` and commit.

## "Dependencies available on Databricks proxy" fails

The PR adds or bumps a package version released in the last week, which CI can't install yet. Pin an older version of the package the check names, run `npm install`, and commit the lockfile. See [`DEPENDENCY_UPDATES.md`](../../DEPENDENCY_UPDATES.md).

## "Check skills match upstream" fails

Someone edited a file under `public/docs/ai/skills/`. Revert the edit, make the change in the skill's upstream repo, and run `npm run update:skills`. See [Keeping content current](keeping-content-current.md#agent-skills).

## "Check the generated SDK reference against the vendored artifact" fails

The Realtime SDK partials don't match `vendor/realtime/sdk-docs.json`. Run `npm run generate:realtime-sdk-reference` and commit. Don't edit the partials by hand.

## "Copybook: check prompts" fails

A prompt changed without a new snapshot. Run `npx copybook snapshot` and commit the snapshots with the change.

## The build warns that `api-operation-ids.json` is stale

The committed API navigation files lag the API spec (`[api-ref] WARNING`). Run `npm run generate:api-ref` and commit `content/docs/api-navigation.yaml` and `content/docs/api-operation-ids.json`.

## The dev server warns that the CLI reference is behind

A new Neon CLI release is out. See [CLI reference](keeping-content-current.md#cli-reference) for the refresh steps. The warning never fails the build.

## A page with TechCards fails to render

A `TechCards` card names an icon that doesn't exist. Icon names come from the file names in `public/images/technology-logos/`. Use an existing name or add the SVG files. See the [Component icon guide](https://neon.com/docs/community/component-icon-guide).

## A redirect doesn't work

Check that each `redirectFrom` path starts with `/` and doesn't end with one. A source with a trailing slash never matches.
