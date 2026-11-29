---
title: Review database migrations on every pull request with Neon Functions
subtitle: Dry-run each pull request's migration against a branch of your production data, have an AI reviewer flag the risky statements, and post the review as a pull request comment.
author: neon-team
enableTableOfContents: true
createdAt: '2026-11-28T00:00:00.000Z'
updatedOn: '2026-11-29T11:46:20.470Z'
---

A migration that runs in milliseconds on a developer's laptop can lock a production table for minutes. The risk depends on how big the table is, so a review only catches it when it can see real data.

This guide builds a migration reviewer that runs on every pull request. A GitHub Actions workflow creates a [Neon branch](/docs/introduction/branching) for the pull request, which is a copy of your production data. A [Neon Function](/docs/compute/functions/overview) on that branch runs the migration in a transaction and rolls it back, looks up the size of each table it touches, and asks a model on the [Neon AI Gateway](/docs/ai-gateway/overview) to review it. The workflow posts the review as a comment on the pull request.

Production is never touched. The dry run's locks and load land on the pull request's branch, and the rollback leaves the branch unchanged, so a re-run on the next push starts from the same data.

## How it works

1. You deploy the reviewer function once, to your project's default branch.
2. When a pull request changes a file in `migrations/`, the workflow creates the branch `preview/pr-<number>` from `main`. The new branch inherits the reviewer function, its secret, and the AI Gateway, and the function's `DATABASE_URL` points at the new branch's data.
3. The workflow sends the changed migration files to the function's URL on that branch.
4. The function runs the migration in a transaction, reads table sizes and indexes, and returns a markdown review.
5. The workflow posts the review as a comment, and updates the same comment on each push.
6. When the pull request closes, the workflow deletes the branch, which also deletes its copy of the function.

## Prerequisites

- A Neon project in a [region that supports Neon Functions](/docs/compute/functions/get-started#prerequisites), with your schema and data on the default branch (`main` in this guide).
- The latest [Neon CLI](/docs/cli), installed and authenticated (`npm install -g neon@latest`).
- Node.js 20 or later.
- A GitHub repository that keeps SQL migrations in a `migrations/` directory, with one file per migration (for example `migrations/0002_add_region.sql`).

## Create the function project

Create a directory for the function, link it to your Neon project's default branch, and install the dependencies:

```bash
mkdir migration-reviewer && cd migration-reviewer
npm init -y && npm pkg set type=module
neon link --branch main
npm install @neon/config @neon/functions @neon/ai-sdk-provider ai@^7 zod pg
npm install --save-dev @types/pg
```

Declare the AI Gateway and the function in `neon.ts`. `REVIEW_API_KEY` is a shared secret that only your workflow knows, so random callers can't run migrations against your branch:

```ts filename="neon.ts"
import { defineConfig } from '@neon/config/v1';

export default defineConfig({
  aiGateway: true,
  functions: {
    reviewer: {
      name: 'Migration reviewer',
      source: './functions/reviewer.ts',
      env: {
        REVIEW_API_KEY: { value: process.env.REVIEW_API_KEY, required: true },
      },
    },
  },
});
```

## Write the reviewer

The handler does three things:

- **Dry run.** It runs the migration in a transaction with a `lock_timeout`, times it, and rolls it back. It uses `DATABASE_URL_UNPOOLED` because the transaction spans several round trips.
- **Table stats tool.** The model calls `tableStats` to get each table's estimated row count, size, and indexes on the pull request's branch, so its findings are based on your real data, not guesses.
- **Review.** It sends the migration, the dry-run result, and the Postgres version to a model through the AI Gateway. `@neon/ai-sdk-provider` reads the gateway credentials that Neon injects, so there's no model API key to manage.

```ts filename="functions/reviewer.ts"
import { neon } from '@neon/ai-sdk-provider';
import { attachDatabasePool } from '@neon/functions';
import { generateText, tool, stepCountIs } from 'ai';
import { z } from 'zod';
import { Pool } from 'pg';

// The direct connection string, because the dry run holds a transaction open.
const pool = new Pool({ connectionString: process.env.DATABASE_URL_UNPOOLED, max: 3 });
attachDatabasePool(pool);

// Run the migration inside a transaction, time it, then roll it back.
async function dryRun(sql: string) {
  const client = await pool.connect();
  const started = Date.now();
  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL lock_timeout = '5s'");
    await client.query("SET LOCAL statement_timeout = '5min'");
    await client.query(sql);
    return { ok: true, ms: Date.now() - started };
  } catch (err) {
    return { ok: false, ms: Date.now() - started, error: (err as Error).message };
  } finally {
    await client.query('ROLLBACK').catch(() => {});
    client.release();
  }
}

const tools = {
  tableStats: tool({
    description: 'Estimated row count, total size, and index definitions for a table.',
    inputSchema: z.object({ table: z.string().describe('Table name, optionally schema-qualified') }),
    execute: async ({ table }) => {
      const stats = await pool.query(
        `SELECT reltuples::bigint AS estimated_rows,
                pg_size_pretty(pg_total_relation_size(oid)) AS total_size
           FROM pg_class WHERE oid = to_regclass($1)`,
        [table]
      );
      if (stats.rows.length === 0) return { error: `Table ${table} doesn't exist yet` };
      const indexes = await pool.query(
        'SELECT pg_get_indexdef(indexrelid) AS definition FROM pg_index WHERE indrelid = to_regclass($1)',
        [table]
      );
      return { ...stats.rows[0], indexes: indexes.rows.map((r) => r.definition) };
    },
  }),
};

const system = `You review Postgres schema migrations before they're merged.
You're connected to a Neon branch that holds a copy of production data.
Call tableStats on every table the migration touches, and base findings only on what it returns.
Flag what's risky at the table's real size: table rewrites, long ACCESS EXCLUSIVE locks,
CREATE INDEX without CONCURRENTLY (it blocks writes), NOT NULL columns added without a default,
new foreign keys without an index on the referencing column, and data loss.
For each finding, give the statement, the risk, and a safer rewrite. Keep it short.
The dry run wraps the whole migration in one transaction, so a statement that can't run in a
transaction block, like CREATE INDEX CONCURRENTLY, makes it fail. That's a limit of the dry run,
not a problem with the migration, so don't report it as a finding.
If nothing is risky, say so in one sentence.
Reply in GitHub-flavored markdown, with no headings above level 4 and no emojis.`;

const handler = {
  async fetch(request: Request) {
    if (request.headers.get('authorization') !== `Bearer ${process.env.REVIEW_API_KEY}`) {
      return new Response('Unauthorized', { status: 401 });
    }
    if (request.method !== 'POST') {
      return new Response('POST { "migration": "<sql>" }', { status: 405 });
    }
    const { migration } = (await request.json()) as { migration: string };

    const { rows } = await pool.query('SHOW server_version');
    const result = await dryRun(migration);
    const dryRunLine = result.ok
      ? `Dry run succeeded in ${result.ms} ms, then rolled back.`
      : `Dry run failed after ${result.ms} ms: \`${result.error}\``;

    const { text } = await generateText({
      model: neon('claude-sonnet-4-6'),
      system,
      prompt: `Postgres version: ${rows[0].server_version}\n\nMigration:\n\`\`\`sql\n${migration}\n\`\`\`\n\n${dryRunLine}`,
      tools,
      stopWhen: stepCountIs(8),
    });

    const body = [
      '### Migration review',
      `Branch \`${process.env.NEON_BRANCH}\`. ${dryRunLine}`,
      text,
    ].join('\n\n');

    return new Response(body, { headers: { 'content-type': 'text/markdown; charset=utf-8' } });
  },
};

export default handler;
```

The model is `claude-sonnet-4-6`. You can swap in any model from the [AI Gateway catalog](/docs/ai-gateway/models) without changing anything else.

## Deploy to the default branch

Generate a secret, keep a copy for GitHub, and deploy:

```bash
export REVIEW_API_KEY=$(openssl rand -hex 32)
echo "$REVIEW_API_KEY"
neon deploy
```

`neon deploy` enables the AI Gateway on the branch, deploys the function, and prints its URL. You deploy to `main` once. Each pull request's branch gets its own copy when the workflow creates it.

Because a branch copies the function when it's created, a later deploy to `main` doesn't update pull request branches that already exist. They keep the version they started with until the pull request closes. A branch created after the deploy gets the new version.

## Configure the GitHub repository

In your repository's **Settings** > **Secrets and variables** > **Actions**, add:

- Secret `NEON_API_KEY`: a [Neon API key](/docs/manage/api-keys). The workflow uses it to create and delete branches and to look up the function's URL.
- Secret `REVIEW_API_KEY`: the value you generated in the previous step.
- Variable `NEON_PROJECT_ID`: your Neon project ID, from **Settings** in the Neon Console.

If you've installed the [Neon GitHub integration](/docs/guides/neon-github-integration), it already created `NEON_API_KEY` and `NEON_PROJECT_ID` for you.

## Add the workflow

```yaml filename=".github/workflows/review-migrations.yml"
name: Review migrations

on:
  pull_request:
    types: [opened, reopened, synchronize, closed]
    paths: ['migrations/**']

permissions:
  contents: read
  pull-requests: write

jobs:
  review:
    if: github.event.action != 'closed'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0

      - name: Collect changed migrations
        id: collect
        run: |
          git diff --name-only --diff-filter=AM "origin/${{ github.base_ref }}...HEAD" -- 'migrations/*.sql' \
            | sort | xargs cat > migration.sql
          if [ -s migration.sql ]; then echo "found=true" >> "$GITHUB_OUTPUT"; fi

      - name: Create Neon branch
        if: steps.collect.outputs.found == 'true'
        id: branch
        uses: neondatabase/create-branch-action@v6
        with:
          project_id: ${{ vars.NEON_PROJECT_ID }}
          branch_name: preview/pr-${{ github.event.number }}
          parent_branch: main
          api_key: ${{ secrets.NEON_API_KEY }}

      - name: Review on the pull request's branch
        if: steps.collect.outputs.found == 'true'
        env:
          NEON_API_KEY: ${{ secrets.NEON_API_KEY }}
          REVIEW_API_KEY: ${{ secrets.REVIEW_API_KEY }}
          PROJECT_ID: ${{ vars.NEON_PROJECT_ID }}
          BRANCH_ID: ${{ steps.branch.outputs.branch_id }}
        run: |
          url=$(curl -sf "https://console.neon.tech/api/v2/projects/$PROJECT_ID/branches/$BRANCH_ID/functions/reviewer" \
            -H "Authorization: Bearer $NEON_API_KEY" | jq -r .function.invocation_url)
          jq -Rs '{migration: .}' migration.sql \
            | curl -sf --max-time 600 -X POST "$url" \
                -H "authorization: Bearer $REVIEW_API_KEY" \
                -H 'content-type: application/json' \
                --data-binary @- > review.md

      - name: Comment on the pull request
        if: steps.collect.outputs.found == 'true'
        env:
          GH_TOKEN: ${{ github.token }}
        run: gh pr comment ${{ github.event.number }} --body-file review.md --edit-last --create-if-none

  cleanup:
    if: github.event.action == 'closed'
    runs-on: ubuntu-latest
    steps:
      - name: Delete Neon branch
        uses: neondatabase/delete-branch-action@v3
        with:
          project_id: ${{ vars.NEON_PROJECT_ID }}
          branch: preview/pr-${{ github.event.number }}
          api_key: ${{ secrets.NEON_API_KEY }}
```

A few details:

- The `paths` filter runs the workflow only for pull requests that change migrations. The `collect` step skips the review when the only changes are deleted files.
- Changed migrations are concatenated in filename order, so numbered files run in the order your migration tool would run them.
- On a push to an open pull request, the create-branch action returns the existing branch, and the comment is updated in place instead of adding a new one.
- The function URL comes from the Neon API (`.function.invocation_url`), so the workflow doesn't need to know your project's compute hostname.

## Open a pull request

Add a migration and open a pull request:

```sql filename="migrations/0002_orders_region.sql"
ALTER TABLE orders ADD COLUMN region text NOT NULL DEFAULT 'us';
ALTER TABLE orders ALTER COLUMN total TYPE numeric(12,4);
CREATE INDEX orders_customer_id_idx ON orders (customer_id);
```

On an `orders` table with 2 million rows, the comment starts like this (shortened):

```md
### Migration review

Branch `preview/pr-2`. Dry run succeeded in 3666 ms, then rolled back.

**2 M rows / 173 MB.** Here are the findings.

#### Finding 1: `ALTER COLUMN … TYPE` causes a full table rewrite

**Risk:** Changing the type of `total` rewrites every row in the table. On a 173 MB / 2 M-row
table this will hold an `ACCESS EXCLUSIVE` lock for a significant amount of time ...

#### Finding 2: `CREATE INDEX` without `CONCURRENTLY` blocks writes

**Safer rewrite:** Use `CONCURRENTLY` so the build happens without blocking writes ...

| Statement                                   | Risk level                                                  |
| ------------------------------------------- | ----------------------------------------------------------- |
| `ALTER COLUMN total TYPE numeric(12,4)`     | **High**: full table rewrite + long `ACCESS EXCLUSIVE` lock |
| `CREATE INDEX … ON orders (customer_id)`    | **High**: blocks writes during index build                  |
| `ADD COLUMN region … NOT NULL DEFAULT 'us'` | Low: safe on Postgres 11+                                   |
```

The review found the table rewrite and the blocking index build, two problems that only matter at production size. It also cleared the `ADD COLUMN`, which is fast on current Postgres versions.

Changing a `numeric` column's scale, as this migration does, rewrites the table. Raising only the precision, for example from `numeric(10,2)` to `numeric(12,2)`, doesn't. That's the kind of detail a model can get wrong, which is why the comment also reports the measured dry-run time.

## Limitations

- **The review is advice.** Treat it like a review from a colleague. The dry-run timing is measured, but the findings come from a model and can be wrong.
- **The dry run is a single transaction.** Statements that can't run in a transaction block, such as `CREATE INDEX CONCURRENTLY`, make the dry run fail, and statements after them aren't timed. The system prompt tells the model to treat that failure as a limit of the dry run.
- **The timing comes from the branch, not production.** The branch has production's data but not its traffic, so lock contention in production can make a migration slower than the dry run.
- **Each open pull request has an active compute.** Branch computes count toward your [concurrently active compute limit](/docs/manage/computes#concurrently-active-compute-limit) while they run. They [scale to zero](/docs/introduction/scale-to-zero) when idle, and the cleanup job deletes them when the pull request closes. To clean up branches that a skipped workflow run leaves behind, set a [branch expiration](/docs/guides/branch-expiration).

## Next steps

- Post a schema diff next to the review with the [schema diff action](/docs/guides/branching-github-actions#available-actions).
- Run the reviewer on a schedule against `main` with a [Function Trigger](/docs/compute/functions/triggers/schedule) to catch drift.
- Stream the review as it's generated, as shown in [AI agents on Neon Functions](/docs/compute/functions/agents).

## Resources

- [Neon Functions](/docs/compute/functions/overview)
- [Neon Functions authentication](/docs/compute/functions/authentication)
- [Neon Functions environment variables](/docs/compute/functions/environment-variables)
- [Automate branching with GitHub Actions](/docs/guides/branching-github-actions)
- [Neon AI Gateway](/docs/ai-gateway/overview)

<NeedHelp/>
