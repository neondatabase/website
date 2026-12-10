# Build pipeline

`npm run dev` and `npm run build` run a chain of generators and checks before and after Next.js. `package.json` is the source of truth for the order. This page explains what each step does.

Some steps use the network (the API spec, GitHub, the npm registry). They're written to keep going offline, using cached or committed data, unless noted.

## Before the dev server: `predev`

`npm run dev` runs these steps, then `next dev`:

| Step                                                  | What it does                                                                                                                           |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `node scripts/generate-api-ref.mjs`                   | Generates the API reference from the public OpenAPI spec (cached for 7 days). Warns if the committed navigation files are out of date. |
| `node src/scripts/update-github-stars.js`             | Fetches the GitHub star count shown on the site. Keeps the last value for 24 hours.                                                    |
| `node src/scripts/generate-docs-icons-config.js`      | Builds the TechCards icon map from the files in `public/images/technology-logos/`.                                                     |
| `node src/scripts/generate-static-md-manifest.js`     | Lists the static `.md` files under `public/` for the request proxy (`src/proxy.js`).                                                   |
| `npm run check:content-data`                          | Validates the YAML in `content/data/`. Fails on an error.                                                                              |
| `npm run check:pricing-sync`                          | Warns when the pricing page, `content/docs/introduction/plans.md`, and `public/pricing.md` disagree. Never fails.                      |
| `node scripts/docs-checks/neonctl/check-staleness.js` | Warns when the CLI reference is behind the latest Neon CLI on npm. Never fails.                                                        |
| `npm run generate:ai-gateway-model-markdown`          | Generates the Markdown version of the AI Gateway model pages.                                                                          |
| `npm run generate:backend-platform-page-markdown`     | Generates the Markdown version of the product pages (Functions, AI Gateway, Object Storage, Auth, and Lakebase).                       |
| `npm run generate:case-studies-markdown`              | Generates the Markdown version of the case studies page, and checks that quotes match their source posts.                              |

## Before a production build: `prebuild`

`npm run build` runs the same first seven steps as `predev`, then `node scripts/update-models-from-ai-gateway.mjs`. That step refreshes the model catalog (`src/app/models.json/data.json`) from the Neon AI Gateway when maintainer credentials are set. Without them, it keeps the committed file.

## After a production build: `postbuild`

| Step                                                                                                                      | What it does                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `node src/scripts/copy-md-content.js`                                                                                     | Converts every content page to plain Markdown under `public/md/`, for agents and LLMs. See [`src/scripts/LLMS_PROCESSOR_GUIDE.md`](../../src/scripts/LLMS_PROCESSOR_GUIDE.md). |
| `npm run generate:ai-gateway-model-markdown`, `generate:backend-platform-page-markdown`, `generate:case-studies-markdown` | The same Markdown generators as `predev`.                                                                                                                                      |
| `node src/scripts/generate-llms-index.js`                                                                                 | Writes `public/docs/llms.txt`, the index of docs pages as Markdown URLs.                                                                                                       |
| `node src/scripts/generate-llms-full.js`                                                                                  | Writes `public/docs/llms-full.txt`, every included docs page in one file.                                                                                                      |
| `next-sitemap` (two configs)                                                                                              | Writes the sitemaps and `robots.txt`.                                                                                                                                          |

## Generated files

Generated files fall into two groups. Never edit either by hand: change the source and rerun the command.

**Committed.** These are in git, and you commit them after you regenerate:

| File                                                                                                | Source                                                             | Regenerate with                                               |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------- |
| `content/docs/api-navigation.yaml`, `content/docs/api-operation-ids.json`                           | Public OpenAPI spec                                                | `npm run generate:api-ref`                                    |
| `scripts/docs-checks/neonctl/schema.json`                                                           | Neon CLI source                                                    | `npm run cli-docs -- refresh`                                 |
| `scripts/data/cli-coverage.json`, `mcp-coverage.json`, `mcp-tool-definitions.json`                  | Neon CLI and MCP server source                                     | `node scripts/build-coverage-data.mjs`                        |
| `vendor/realtime/sdk-docs.json`                                                                     | Realtime SDK source                                                | `npm run update:realtime-sdk`                                 |
| `content/docs/shared-content/realtime-sdk-*.md`                                                     | `vendor/realtime/sdk-docs.json`                                    | `npm run generate:realtime-sdk-reference`                     |
| `public/docs/ai/skills/`, discovery indexes in `public/.well-known/` and `public/docs/.well-known/` | Upstream skill repos (`config/skills.json`)                        | `npm run update:skills`                                       |
| `src/constants/static-md-manifest.js`                                                               | Static `.md` files under `public/`                                 | `npm run generate:static-md-manifest`                         |
| `src/config/docs-icons-config.js`                                                                   | Files in `public/images/technology-logos/`                         | Runs in `predev` and `prebuild`                               |
| `src/utils/data/youtube-videos.json`                                                                | YouTube embeds in `content/`                                       | `npm run update:youtube-videos`                               |
| `copybook/snapshots/`                                                                               | Prompts in `src/constants/agent-prompts.mjs` and `public/prompts/` | `npx copybook snapshot`                                       |
| `updatedOn` in page frontmatter                                                                     | The commit                                                         | The pre-commit hook, or `npm run stamp:updated-on -- <files>` |

**Gitignored.** These are rebuilt on every dev or build run and never committed: `src/data/api-ref/`, `public/md/`, `public/docs/llms.txt`, `public/docs/llms-full.txt`, the sitemaps, `public/robots.txt`, and `src/utils/data/github-stars.generated.json`.

The model catalog (`src/app/models.json/data.json`) is committed but also refreshed by production builds. See [Keeping content current](keeping-content-current.md#ai-gateway-model-catalog).

## Manual tools

These scripts aren't wired into an npm script, hook, or workflow. Run them by hand when you need them:

| Script                                             | Use it to                                                                                                                            |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `node scripts/validate-images.js`                  | Check that every image referenced in Markdown exists. `--fix` suggests corrections.                                                  |
| `node scripts/validate-case-studies.js`            | Check the case study, category, and use case YAML in `content/data/`. `--id <id>` checks one case study.                             |
| `node scripts/test-markdown-urls.js <base-url>`    | Check that a running site (local or live) serves Markdown versions of pages correctly.                                               |
| `node scripts/watch-content.mjs`                   | Reload open browser tabs when you edit docs, blog, or guide content in local development.                                            |
| `node src/scripts/compare-md-conversion.js <file>` | Compare one content file's MDX with its generated Markdown.                                                                          |
| `node scripts/check-agent-endpoints.js [base-url]` | Probe a running site's agent discovery endpoints the way an agent would. The CI check uses `npm run verify:agent-endpoints` instead. |
