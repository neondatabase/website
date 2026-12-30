---
title: Test every pull request on its own Neon branch with Autosana
subtitle: Create a Neon branch for each pull request, deploy a preview function on it, and run Autosana flows against that preview from GitHub Actions.
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-24T14:00:00.000Z'
updatedOn: '2026-12-24T20:06:47.678Z'
---

A pull request can change the schema of your database. A preview on the shared dev database can miss a broken migration and can carry rows from another test. With a Neon branch of the Lakebase Postgres database for each pull request, the preview and its data stay together.

In this guide, you'll build a small orders app that runs as a [Neon Function](/docs/compute/functions/overview), and set up a GitHub Actions workflow that:

- Creates a Neon branch for each pull request with [create-branch-action](/docs/guides/branching-github-actions)
- Applies the migrations and seed data to that branch
- Deploys the app as a Neon Function on the branch, so the function gets the branch's `DATABASE_URL`
- Runs Autosana flows against the function URL
- Deletes the branch when the pull request closes, with `delete-branch-action`

<InlineSvg src="/docs/guides/autosana-neon-pull-request-branches/pull-request-flow.svg" title="A pull request that opens, gets a new commit, or closes starts the GitHub Actions workflow preview.yml. When the pull request opens or updates, the workflow creates a Neon branch for it from main, applies the migrations and seed data, and deploys the orders Neon Function on that branch. The Autosana GitHub Action registers the function URL with Autosana, and the next step runs the labeled Autosana flows against it, so the job passes or fails with the flows. When the pull request closes, the workflow runs delete-branch-action, which deletes the branch and the function on it." />

## Prerequisites

- A [Neon](https://console.neon.tech/signup) project in a region where [Neon Functions are available](/docs/compute/functions/overview)
- The [Neon CLI](/docs/cli/install), signed in
- Node.js 24 or later
- The [GitHub CLI](https://cli.github.com), signed in with `gh auth login`, and a GitHub repository. Create it private if you only want to test this.
- The [Autosana CLI](https://docs.autosana.ai/install-cli), signed in with `autosana login`
- An [Autosana](https://autosana.ai) account. The Autosana GitHub App is optional for this guide.

<Steps>

## Create the app

Clone the example repository, or create the same files:

```bash filename="Terminal"
git clone https://github.com/rishi-raj-jain/autosana-neon-example.git
cd autosana-neon-example
npm ci
neon link
```

This excerpt shows the top of the [Hono](https://hono.dev) app in `functions/orders.mjs`:

```js filename="functions/orders.mjs" collapse={14-21}
import { Hono } from 'hono';
import { attachDatabasePool } from '@neon/functions';
import { Pool } from 'pg';

// The pool is created once at module scope so it is reused across requests.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
});
attachDatabasePool(pool);

const app = new Hono();

const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const formatUsd = (cents) => `$${(cents / 100).toFixed(2)}`;

app.get('/health', (c) =>
  c.json({ ok: true, branch: process.env.NEON_BRANCH ?? null }),
);
```

## Add the schema and seed data

Save the first migration, which creates the `orders` table, as `migrations/001_create_orders.sql`:

```sql filename="migrations/001_create_orders.sql"
CREATE TABLE IF NOT EXISTS orders (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name text NOT NULL,
  item          text NOT NULL,
  amount_cents  integer NOT NULL CHECK (amount_cents >= 0),
  created_at    timestamptz NOT NULL DEFAULT now()
);
```

`scripts/migrate.mjs` skips the files it has already applied:

```js filename="scripts/migrate.mjs" collapse={1-18, 28-45}
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';

// Applies each file in migrations/ once, in filename order.
// Each applied file is recorded in schema_migrations.
const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
});
await client.connect();
try {
  await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`);
  const files = (await readdir('migrations'))
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const file of files) {
    const { rowCount } = await client.query(
      'SELECT 1 FROM schema_migrations WHERE name = $1',
      [file],
    );
    if (rowCount) {
      console.log(`skip ${file}`);
      continue;
    }
    const sql = await readFile(join('migrations', file), 'utf8');
    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query(
        'INSERT INTO schema_migrations (name) VALUES ($1)',
        [file],
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
    console.log(`applied ${file}`);
  }
} finally {
  await client.end();
}
```

`seed/orders.sql` adds three rows with fixed IDs. The workflow runs both scripts on each preview branch, so `main` doesn't need the migrations.

## Write the Autosana flows

The workflow runs all flows in `.autosana/` that carries the `preview-smoke` label:

```yaml filename=".autosana/orders/add-order.flow.yaml"
name: Add an order
description: The new order shows its status after submit.
labels: [preview-smoke]
instructions:
  - Open ${env:BASE_URL}.
  - In the Customer field, type Jordan Kim.
  - In the Item field, type Plant pot.
  - In the Amount (USD) field, type 12.50.
  - In the Status field, choose fulfilled.
  - Click Add order.
  - Verify the page reloads.
  - Verify the orders table has a row for Jordan Kim with the item
    Plant pot, the amount $12.50, and the status fulfilled.
```

```yaml filename=".autosana/orders/list-seeded-orders.flow.yaml"
name: List the seeded orders
description: The orders table shows the three seeded orders.
labels: [preview-smoke]
instructions:
  - Open ${env:BASE_URL}.
  - Verify the orders table has a row for Alex Lopez with the item
    Notebook and the amount $12.00.
  - Verify the table has a row for Sam Rivera with the item Desk lamp
    and the amount $34.00.
  - Verify the table has a row for Priya Nair with the item Water
    bottle and the amount $18.00.
```

## Add the secrets and variables

Create an Autosana API key and save it as the Actions secret `AUTOSANA_KEY`:

```bash filename="Terminal"
autosana keys create --name "Orders preview CI" --print \
  | gh secret set AUTOSANA_KEY --repo <owner>/<repo>
```

Create a Neon API key scoped to the project. The command prints the key, and `gh secret set` asks for it:

```bash filename="Terminal"
neon api-keys create --name autosana-preview --project-id <project-id>
gh secret set NEON_API_KEY --repo <owner>/<repo>
```

Set the project ID as the Actions variable `NEON_PROJECT_ID`. Run `neon projects list --org-id <org-id>` to find it:

```bash filename="Terminal"
gh variable set NEON_PROJECT_ID --body <project-id> --repo <owner>/<repo>
```

## Add the workflow

Save this as `.github/workflows/preview.yml`:

```yaml filename=".github/workflows/preview.yml" collapse={7-14, 25-29, 40-41}
name: Preview on a Neon branch

on:
  pull_request:
    types: [opened, reopened, synchronize, closed]

permissions:
  contents: read
  pull-requests: read
  deployments: read

concurrency:
  group: preview-pr-${{ github.event.number }}
  cancel-in-progress: true

jobs:
  preview:
    if: github.event.action != 'closed'
    runs-on: ubuntu-latest
    timeout-minutes: 30
    env:
      PREVIEW_BRANCH: preview/pr-${{ github.event.number }}
      NEON_PROJECT_ID: ${{ vars.NEON_PROJECT_ID }}
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 24

      - name: Create the Neon branch
        id: branch
        uses: neondatabase/create-branch-action@v6
        with:
          project_id: ${{ vars.NEON_PROJECT_ID }}
          branch_name: ${{ env.PREVIEW_BRANCH }}
          parent_branch: main
          api_key: ${{ secrets.NEON_API_KEY }}

      - name: Install dependencies
        run: npm ci

      - name: Apply migrations and seed data
        env:
          DATABASE_URL: ${{ steps.branch.outputs.db_url }}
        run: |
          npm run migrate
          npm run seed

      - name: Deploy the preview function
        env:
          NEON_API_KEY: ${{ secrets.NEON_API_KEY }}
        run: |
          npm install -g neon
          neon functions deploy orders \
            --src functions/orders.mjs \
            --branch "$PREVIEW_BRANCH" \
            --no-wait

      - name: Read the preview URL
        id: url
        env:
          NEON_API_KEY: ${{ secrets.NEON_API_KEY }}
        run: |
          URL=$(neon functions get orders --branch "$PREVIEW_BRANCH" \
            | awk '$1 == "URL" {print $2}')
          echo "url=$URL" >> "$GITHUB_OUTPUT"

      - name: Wait for the preview function
        run: |
          curl --fail --silent --show-error \
            --retry 30 --retry-delay 10 --retry-all-errors \
            "${{ steps.url.outputs.url }}health"

      - name: Register the preview with Autosana
        uses: autosana/autosana-ci@main
        with:
          api-key: ${{ secrets.AUTOSANA_KEY }}
          platform: web
          app-id: orders-preview
          name: Orders preview
          url: ${{ steps.url.outputs.url }}
          variables: BASE_URL=${{ steps.url.outputs.url }}

      - name: Run the labeled Autosana flows
        env:
          AUTOSANA_API_KEY: ${{ secrets.AUTOSANA_KEY }}
        run: |
          pipx install autosana
          autosana run --cloud \
            --app-id orders-preview \
            --branch "$GITHUB_HEAD_REF" \
            --label preview-smoke \
            --wait

  delete-branch:
    if: github.event.action == 'closed'
    runs-on: ubuntu-latest
    steps:
      - name: Delete the Neon branch
        uses: neondatabase/delete-branch-action@v3
        with:
          project_id: ${{ vars.NEON_PROJECT_ID }}
          branch: preview/pr-${{ github.event.number }}
          api_key: ${{ secrets.NEON_API_KEY }}
```

The CLI runs the labeled flows from the checkout against the build that the Autosana step registered for the pull request's branch, and it works without the Autosana GitHub App.

## Open a pull request

Create a branch and open a pull request that adds a status column. The second migration adds it:

```sql filename="migrations/002_add_order_status.sql"
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending'
  CHECK (status IN ('pending', 'paid', 'fulfilled'));
```

In `functions/orders.mjs`, the form gets a Status field:

```html filename="functions/orders.mjs"
  <label>Status
    <select name="status">
      <option value="pending" selected>pending</option>
      <option value="paid">paid</option>
      <option value="fulfilled">fulfilled</option>
    </select>
  </label>
```

The `POST /orders` handler accepts only the three allowed values:

```js filename="functions/orders.mjs" collapse={3-5, 7-17}
app.post('/orders', async (c) => {
  const form = await c.req.parseBody();
  const customerName = String(form.customer_name ?? '').trim();
  const item = String(form.item ?? '').trim();
  const amountCents = Math.round(Number(form.amount_usd ?? 0) * 100);
  const status = String(form.status ?? 'pending');
  if (
    !customerName ||
    !item ||
    !Number.isFinite(amountCents) ||
    amountCents < 0
  ) {
    return c.text(
      'Customer, item, and a non-negative amount are required.',
      400,
    );
  }
  if (!['pending', 'paid', 'fulfilled'].includes(status)) {
    return c.text('Status must be pending, paid, or fulfilled.', 400);
  }
  await pool.query(
    'INSERT INTO orders (customer_name, item, amount_cents, status) ' +
      'VALUES ($1, $2, $3, $4)',
    [customerName, item, amountCents, status],
  );
  return c.redirect('/', 303);
});
```

The workflow creates `preview/pr-<number>` from `main` on the first push. Later pushes reuse the branch, so the rows the flows add stay on it. Check the migrations on the branch:

```bash filename="Terminal"
neon psql preview/pr-1 -- \
  -c "SELECT name FROM schema_migrations ORDER BY name;"
```

```text filename="Output"
           name
--------------------------
 001_create_orders.sql
 002_add_order_status.sql
(2 rows)
```

Get the function URL:

```bash filename="Terminal"
neon functions get orders --branch preview/pr-1
```

```text filename="Output"
Function
Slug        orders
Name        orders
URL         https://br-soft-tooth-bn23nrhz-orders.compute.c-10.us-east-2.aws.neon.tech/
Created At  2026-12-24T15:20:31.067533Z

Deployment (current, active)
Deployment ID  16
Status         completed
Runtime        nodejs24
Memory         2048 MiB
Created At     2026-12-24T18:09:03.234578Z
```

`/health` reports the branch the function runs on:

```bash filename="Terminal" shouldWrap
curl -s \
  https://<branch-id>-orders.compute.<cell>.us-east-2.aws.neon.tech/health
```

```json filename="Output"
{"ok":true,"branch":"preview/pr-1"}
```

## Read the Autosana results

Each flow prints its result and a link to its run page in the job log:

![GitHub Actions job log for a passing run, with the labeled Autosana step expanded and both flows listed as passed](/docs/guides/autosana-neon-pull-request-branches/actions-job-pass.png)

Each run page shows the video and the steps:

![Autosana run page for the Add an order flow on the preview URL, with the list of steps and a passed summary](/docs/guides/autosana-neon-pull-request-branches/autosana-run-pass.png)

## Test a failing change

Push a commit that breaks the feature. In `functions/orders.mjs`, in the `POST /orders` handler, replace the `const status = ...` line with:

```js filename="functions/orders.mjs"
const status = 'pending';
```

The Add an order flow expects the new row to show `fulfilled`, so the flow fails and the job exits with code 1:

![GitHub Actions job log for the failing run, with the Add an order flow marked failed and its run link](/docs/guides/autosana-neon-pull-request-branches/actions-job-fail.png)

The run page names the issue:

![Autosana run page for the failing Add an order flow, with a critical issue named New order loses status](/docs/guides/autosana-neon-pull-request-branches/autosana-run-fail.png)

Revert the commit and push again to restore the app.

## Close the pull request

Closing the pull request deletes `preview/pr-<number>` and the function on it:

```bash filename="Terminal"
neon functions list --branch preview/pr-1
```

```text filename="Output"
ERROR: Branch preview/pr-1 not found.
Available branches: main
```

</Steps>

## Troubleshooting

A `404` with `Repository not found for this organization` from the Autosana action's `labels` or `flow-keys` input means the Autosana GitHub App isn't connected to the repository. The CLI step in this guide runs without the App.

A `500` on the add-order flow after you edit a migration that already ran on the branch means the branch kept the old schema. For example, the status check still allows an old value, and the handler sends a new one. Delete the branch with `neon branches delete preview/pr-1`, then push again so the workflow creates it and applies the migrations.

## What the GitHub App adds

According to Autosana's docs, the Autosana GitHub App adds three things. It posts a pull request comment with videos and a GitHub check. It runs flows when someone comments `@autosana run e2e tests` on a pull request. It also reads code-managed flows from a `.autosana/` folder in the repository, and the `flow-keys` and `suite-keys` inputs run those flows. See [GitHub Bot](https://docs.autosana.ai/github-integration) and [Code-managed flows](https://docs.autosana.ai/code-managed-flows).

## Next steps

- [Automate branching with GitHub Actions](/docs/guides/branching-github-actions): the Neon actions and their inputs
- [Neon Functions](/docs/compute/functions/overview): deploy, invoke, and manage functions on a branch
- [Autosana GitHub Action](https://docs.autosana.ai/ci-cd-integration): the inputs for web runs
- [Autosana GitHub Bot](https://docs.autosana.ai/github-integration): the pull request comment and check

<NeedHelp/>
