---
title: Build a software factory
subtitle: Build the ledger, orchestrator, and per-request branches on Neon, then plug in your own sandbox
summary: >-
  Step-by-step tutorial for building a software factory on Neon: a Lakebase
  Postgres ledger and claim queue, an orchestrator tick on Neon Functions that
  runs on every write, a plan agent on AI Gateway, a branch of production per
  request with checkpoints and restores, a one-time sandbox session handoff,
  schema diffs, snapshots, and cleanup. Includes an agent prompt that builds the
  starting version for you. The sandbox, chat tool, and code host plug in
  through small interfaces.
enableTableOfContents: true
updatedOn: '2026-12-04T16:42:08.276Z'
---

In this tutorial, you build a software factory that turns requests into pull requests. The factory's ledger, orchestrator, intake endpoint, and plan agent run on Neon, and every request gets its own branch of production. Your sandbox, chat tool, and code host plug in through small interfaces, so you can use the ones your team already has.

For how the parts fit together, what they cost, and the guardrails, read [Software factories on Neon](/docs/ai/software-factory) first. To run a factory once it's built, see [Operate a software factory](/docs/ai/software-factory-operate).

## Build it with your coding agent

The prompt below has your coding agent build the starting version of the factory from this page: the ledger, the orchestrator functions, the Neon API helpers, and stub interfaces for your own tools. It asks for your app's project ID and stops if production isn't protected.

<AgentPrompt title="Build a software factory with your agent" src="/prompts/software-factory-prompt.md" buttonText="Copy prompt" />

The rest of this page builds the same thing step by step.

## Start small

You don't need every part on day one. Start with three pieces:

1. The `work_items` and `events` tables, and a tick that claims requests.
2. A branch of production with an expiration for every request.
3. A preview deployment on the request's branch for every review.

Then add checkpoints and restores, schema diffs, snapshots, the token budget, and the dashboard as the queue grows. Each step below says which of these it adds.

## Before you start

You need:

- A Neon account on a paid plan, so production can be a [protected branch](/docs/guides/protected-branches).
- [Prepaid AI Gateway credits](/docs/ai-gateway/prepaid-credits).
- The [Neon CLI](/docs/cli) and Node.js 22 or later.
- A region that supports AI Gateway and Realtime: `aws-us-east-1`, `aws-us-east-2`, `aws-eu-central-1`, or `aws-ap-southeast-1`.

The code is TypeScript. The orchestrator uses `pg` for Postgres and plain `fetch` for the [Neon API](/docs/reference/api), with no SDK. You set up the factory with the [Neon CLI](/docs/cli), and the orchestrator's code calls the API.

<Steps>

## Create the two projects

The factory uses two projects. The orchestrator project holds the factory's own state and functions. The app project holds production and every request's branch.

```bash filename="Terminal"
neon projects create --name factory --region-id aws-us-east-1
neon projects create --name my-app --region-id aws-us-east-1
```

In the app project, rename the default branch to `production` and [protect it](/docs/guides/protected-branches). Branches of a protected branch get their own Postgres passwords, so a request's connection string doesn't work on production. Protecting production later doesn't change the passwords of branches that already exist.

```bash filename="Terminal"
neon branches rename main production --project-id <app-project-id>
```

```bash shouldWrap filename="Terminal"
curl -X PATCH "https://console.neon.tech/api/v2/projects/<app-project-id>/branches/<production-branch-id>" \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"branch": {"protected": true}}'
```

Create a `planner` role on production with SQL, and grant it only the tables a plan needs. Roles created in the Console or API belong to `neon_superuser` and can read every table, so create this one with SQL:

```sql
CREATE ROLE planner WITH LOGIN PASSWORD 'AbC123dEf';
GRANT USAGE ON SCHEMA public TO planner;
GRANT SELECT ON projects TO planner;
```

Then create a [project-scoped API key](/docs/manage/api-keys#create-project-scoped-organization-api-keys) for the app project. The orchestrator uses it to create, restore, and delete branches. It can't touch other projects, but it can change anything inside the app project, which is why production is protected.

```bash filename="Terminal"
neon api-keys create --name factory-orchestrator --project-id <app-project-id>
```

Checkpoint restores need the app project's [history window](/docs/postgres/backup-restore/history-window) to cover your longest build attempt. History is billed on production, so don't make it longer than that.

## Create the ledger

The ledger is the factory's source of truth. Each request is a row in `work_items`, and every decision about it is a row in `events`. Run this on the orchestrator project's default branch, for example with `psql` and the connection string from `neon connection-string --project-id <orchestrator-project-id>`:

```sql filename="db/001_ledger.sql"
CREATE TABLE work_items (
  id            text PRIMARY KEY,
  request       text NOT NULL,
  source        text NOT NULL,                   -- where the request came from
  thread_ref    text NOT NULL,                   -- what the notifier needs to reply in the same thread
  stage         text NOT NULL DEFAULT 'intake',  -- intake, plan, build, verify, ship, measure, done, stopped
  branch_id     text,                            -- the request's branch in the app project
  credential_id text,                            -- the request's AI Gateway credential
  pr_url        text,
  checkpoint_at timestamptz,                     -- the last point it's safe to roll back to
  restores      int NOT NULL DEFAULT 0,          -- names the side branches restores leave behind
  attempts      int NOT NULL DEFAULT 0,          -- attempts at the current stage
  session       int NOT NULL DEFAULT 0,          -- increments on every agent dispatch
  waiting_on    text,                            -- plan_approval, review, confirm, or null
  claimed_until timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE events (
  id        bigserial PRIMARY KEY,
  work_item text NOT NULL REFERENCES work_items(id),
  kind      text NOT NULL,
  body      jsonb NOT NULL DEFAULT '{}',
  at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE controls (key text PRIMARY KEY, value jsonb NOT NULL);
INSERT INTO controls VALUES ('paused', 'false');

-- Keep events append-only for every role, including the owner that functions connect as.
CREATE FUNCTION events_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'events is append-only';
END $$;
CREATE TRIGGER events_append_only BEFORE UPDATE OR DELETE ON events
  FOR EACH ROW EXECUTE FUNCTION events_append_only();
```

`attempts` resets to 0 whenever a request moves to a new stage, so it can't name an agent session. `session` only goes up, and the sandbox's session token is tied to it.

## Claim work safely

Several ticks can run at once, and Neon can deliver the same scheduled tick more than once. The claim runs in one transaction. A transaction-scoped advisory lock makes ticks take turns, so the concurrency cap holds, and `FOR UPDATE SKIP LOCKED` stops two ticks from taking the same request. The lease in `claimed_until` frees a request whose worker died.

```ts filename="src/db.ts"
import { Pool } from 'pg';
import { attachDatabasePool } from '@neon/functions';

export const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
attachDatabasePool(pool);

const MAX_ACTIVE = Number(process.env.MAX_ACTIVE ?? 3);
const MAX_ATTEMPTS = Number(process.env.MAX_ATTEMPTS ?? 3);

export async function claimNext() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const lock = await client.query('SELECT pg_try_advisory_xact_lock(4242) AS ok');
    const active = await client.query('SELECT count(*)::int AS n FROM work_items WHERE claimed_until > now()');
    if (!lock.rows[0].ok || active.rows[0].n >= MAX_ACTIVE) {
      await client.query('ROLLBACK'); // another tick holds the lock, or the factory is at its cap
      return null;
    }

    // Requests that used up their attempts stop for a person to look at.
    await client.query(
      `UPDATE work_items SET stage = 'stopped', claimed_until = NULL, updated_at = now()
       WHERE stage NOT IN ('done', 'stopped') AND waiting_on IS NULL AND attempts >= $1
         AND (claimed_until IS NULL OR claimed_until < now())`,
      [MAX_ATTEMPTS],
    );

    const { rows } = await client.query(
      `UPDATE work_items
       SET claimed_until = now() + interval '30 minutes', attempts = attempts + 1, updated_at = now()
       WHERE id = (
         SELECT id FROM work_items
         WHERE stage NOT IN ('done', 'stopped')
           AND waiting_on IS NULL
           AND attempts < $1
           AND (claimed_until IS NULL OR claimed_until < now())
         ORDER BY updated_at
         FOR UPDATE SKIP LOCKED
         LIMIT 1
       )
       RETURNING *`,
      [MAX_ATTEMPTS],
    );
    if (rows[0]) {
      await client.query(`INSERT INTO events (work_item, kind, body) VALUES ($1, 'claimed', $2)`, [
        rows[0].id,
        { stage: rows[0].stage, attempt: rows[0].attempts },
      ]);
    }
    await client.query('COMMIT');
    return rows[0] ?? null;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
```

A request that's waiting on a person has `waiting_on` set, so it isn't claimed and doesn't use up its attempts. When a request moves to its next stage, the orchestrator resets `attempts` to 0 and clears `claimed_until`.

## Write the Neon API helpers

Everything the orchestrator does to the app project goes through the [Neon API](/docs/reference/api) with the project-scoped key. Branch creates, restores, and deletes finish asynchronously, so each helper waits for the operations the API returns before an agent connects.

```ts filename="src/neon-api.ts" collapse={5-25}
const API = 'https://console.neon.tech/api/v2';
const project = process.env.APP_PROJECT_ID;
const production = process.env.APP_PRODUCTION_BRANCH_ID;

async function api(method: string, path: string, body?: unknown) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.NEON_API_KEY}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  // Errors end up in events, so keep response bodies out of them.
  if (!res.ok) throw new Error(`Neon API ${method} ${path.split('?')[0]}: ${res.status}`);
  return res.status === 204 ? undefined : res.json();
}

async function waitForOperations(ops: { id: string }[] = []) {
  for (const op of ops) {
    for (let i = 0; i < 60; i++) {
      const { operation } = await api('GET', `/projects/${project}/operations/${op.id}`);
      if (operation.status === 'finished') break;
      if (['failed', 'error', 'cancelled'].includes(operation.status)) throw new Error(`operation ${op.id} ${operation.status}`);
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}

export const expiresAt = (days = 7) => new Date(Date.now() + days * 864e5).toISOString().replace(/\.\d+Z$/, 'Z');

// A copy of production for one request, with an expiration and a small compute that can scale up for a backfill.
export async function createWorkBranch(itemId: string) {
  const res = await api('POST', `/projects/${project}/branches`, {
    branch: { name: `work/${itemId}`, parent_id: production, expires_at: expiresAt() },
    endpoints: [{ type: 'read_write', autoscaling_limit_min_cu: 0.25, autoscaling_limit_max_cu: 2 }],
  });
  await waitForOperations(res.operations);
  return res.branch.id as string;
}

export async function connectionString(branchId: string, pooled = true) {
  const q = new URLSearchParams({ branch_id: branchId, database_name: 'neondb', role_name: 'neondb_owner', pooled: String(pooled) });
  return (await api('GET', `/projects/${project}/connection_uri?${q}`)).uri as string;
}

// An AI Gateway credential for the request's branch. The token is only returned here, once.
export async function createGatewayCredential(branchId: string, name: string, expires: string) {
  const cred = await api('POST', `/projects/${project}/branches/${branchId}/credentials`, {
    scopes: ['ai_gateway:invoke'],
    principal_type: 'user',
    name,
    expires_at: expires,
  });
  const gw = await api('GET', `/projects/${project}/branches/${branchId}/ai_gateway`);
  return { credentialId: cred.token_id, token: cred.api_token, baseUrl: gw.base_url };
}

export async function revokeGatewayCredential(branchId: string, credentialId: string) {
  await api('DELETE', `/projects/${project}/branches/${branchId}/credentials/${credentialId}`);
}

// Restore the branch to its checkpoint and keep the failed state on a side branch.
export async function restoreToCheckpoint(branchId: string, checkpointAt: string, preserveAs: string) {
  const res = await api('POST', `/projects/${project}/branches/${branchId}/restore`, {
    source_branch_id: branchId,
    source_timestamp: checkpointAt,
    preserve_under_name: preserveAs,
  });
  await waitForOperations(res.operations);
}

export async function schemaDiff(branchId: string): Promise<string> {
  const q = new URLSearchParams({ base_branch_id: production!, db_name: 'neondb' });
  return (await api('GET', `/projects/${project}/branches/${branchId}/compare_schema?${q}`)).diff ?? '';
}

export async function snapshotProduction(name: string) {
  const q = new URLSearchParams({ name, expires_at: expiresAt(14) });
  return (await api('POST', `/projects/${project}/branches/${production}/snapshot?${q}`)).snapshot?.id;
}

// Side branches are parents of the request branch: delete the request branch first, then them, newest first.
export async function deleteWorkBranches(branchId: string, sideBranchNames: string[]) {
  const { branches } = await api('GET', `/projects/${project}/branches`);
  const byName = new Map(branches.map((b: any) => [b.name, b.id]));
  for (const id of [branchId, ...[...sideBranchNames].reverse().map((n) => byName.get(n))]) {
    if (!id) continue;
    const res = await api('DELETE', `/projects/${project}/branches/${id}`);
    await waitForOperations(res?.operations);
  }
}
```

Each helper has a CLI equivalent you can use to run the same step by hand. The CLI can't set an expiration on an AI Gateway credential, so the orchestrator creates credentials through the API.

| Step                    | API                                                                   | CLI                                                                                              |
| ----------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Create a request branch | `POST /projects/{id}/branches` with `branch.expires_at`               | `neon branches create --name work/req-42 --parent production --expires-at <time> --no-secrets`   |
| Get a connection string | `GET /projects/{id}/connection_uri`                                   | `neon connection-string work/req-42`                                                             |
| Restore to a checkpoint | `POST /projects/{id}/branches/{branch}/restore`                       | `neon branches restore work/req-42 "^self@<time>" --preserve-under-name req-42-before-restore-1` |
| Diff the schema         | `GET /projects/{id}/branches/{branch}/compare_schema`                 | `neon branches schema-diff production work/req-42 --database neondb`                             |
| Snapshot production     | `POST /projects/{id}/branches/{production}/snapshot`                  | `neon snapshots create --branch production --name before-req-42 --expires-at <time>`             |
| Create a credential     | `POST /projects/{id}/branches/{branch}/credentials` with `expires_at` | `neon credentials create --scope ai_gateway:invoke --branch work/req-42` (no expiration)         |
| Delete a branch         | `DELETE /projects/{id}/branches/{branch}`                             | `neon branches delete work/req-42`                                                               |

Add `--project-id <app-project-id>` to each CLI command. A side branch is the parent of the request's branch, so it can't have an expiration and can't be deleted first. A restore also resets the request branch's expiration, measured from the restore time.

## Run the tick

The tick claims requests until it hits the cap or the queue is empty, and runs each request's next step. A step that throws leaves its claim in place: the lease expires, and the next tick tries again.

The excerpts below use a few one-query helpers:

| Helper                              | What it does                                                                                   |
| ----------------------------------- | ---------------------------------------------------------------------------------------------- |
| `logEvent(id, kind, body)`          | Inserts a row into `events`                                                                    |
| `getItem(id)`, `update(id, fields)` | Reads or updates a row in `work_items`                                                         |
| `advance(id, stage, fields)`        | Moves a request to `stage`, resets `attempts` to 0, and clears `claimed_until`                 |
| `isPaused()`, `assertNotPaused()`   | Reads the `paused` row in `controls`. `assertNotPaused()` throws if the kill switch is on      |
| `tokensUsed(id)`                    | Sums `usage.input_tokens` and `usage.output_tokens` across the request's `events`              |
| `sessionToken(id, session)`         | Signs `<id>.<session>` with HMAC-SHA256 and `FACTORY_SECRET`. `verifySessionToken()` checks it |
| `putArtifact(key, body)`            | Writes a plan, transcript, or schema diff to the `artifacts` bucket, shown below               |

```ts filename="src/orchestrator.ts"
export async function tick() {
  if (await isPaused()) return;
  for (let i = 0; i < 3; i++) {
    const item = await claimNext();
    if (!item) break;
    try {
      // Enforce the token budget before any step that starts an agent.
      if (['plan', 'build'].includes(item.stage) && (await tokensUsed(item.id)) >= MAX_TOKENS_PER_REQUEST) {
        await logEvent(item.id, 'over_budget', {});
        await close(item, 'stopped');
        continue;
      }
      await step(item); // intake, plan, build, verify, ship, or measure
    } catch (err) {
      await logEvent(item.id, 'step_failed', { stage: item.stage, error: String(err) });
    }
  }
}
```

`tokensUsed()` sums the `usage` the plan agent and the sandbox record in `events`. The branch consumption API also reports each branch's tokens, but it needs an organization API key, so use it to reconcile, not to enforce.

The build step creates the request's branch on its first attempt. On a retry, the previous sandbox failed or went silent, so the step restores the branch to its checkpoint first. Then it records a new checkpoint and hands the work to a sandbox:

```ts filename="src/orchestrator.ts"
async function build(item: WorkItem) {
  if (!item.branch_id) {
    item.branch_id = await createWorkBranch(item.id);
    await update(item.id, { branch_id: item.branch_id });
  } else if (item.attempts > 1 && item.checkpoint_at) {
    await restore(item, 'retry'); // restoreToCheckpoint(), then restores = restores + 1
  }

  // Round up so the checkpoint never falls before the branch existed.
  const { rows } = await pool.query(
    `UPDATE work_items
     SET checkpoint_at = date_trunc('second', now()) + interval '1 second', session = session + 1, updated_at = now()
     WHERE id = $1 RETURNING session`,
    [item.id],
  );

  await assertNotPaused();
  await runner.start(item, 'build', {
    token: sessionToken(item.id, rows[0].session),
    orchestratorUrl: functionUrl('intake'),
    instructions: await buildInstructions(item), // the request, the approved plan, and any feedback
  });
  // The request stays claimed while the agent works. The sandbox renews the lease with /heartbeat.
}
```

The other steps are shorter:

- **Intake** accepts the request and moves it to `plan`.
- **Plan** calls the plan agent, stores the plan in Object Storage, posts it to the thread, and sets `waiting_on = 'plan_approval'`.
- **Verify** stores the schema diff in Object Storage, posts it with the pull request URL, and sets `waiting_on = 'review'`.
- **Ship** takes a production snapshot if the schema changed, merges the pull request through your code host, and sets `waiting_on = 'confirm'`.
- **Measure** closes the request. See [Close the request](#close-the-request).

Plans and schema diffs go to the `artifacts` bucket. On a deployed function, Neon injects S3-compatible credentials for the branch's buckets, so the AWS SDK needs no configuration:

```ts filename="src/storage.ts"
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

const s3 = new S3Client({ forcePathStyle: true });

export async function putArtifact(key: string, body: string) {
  await s3.send(new PutObjectCommand({ Bucket: 'artifacts', Key: key, Body: body }));
  return key;
}
```

The plan step calls the `planner` function over HTTP. Authenticate that call with a bearer token derived from `FACTORY_SECRET`, such as an HMAC of a fixed string, and have the planner reject any other caller.

`functionUrl()` builds the URL of another function on the same branch from variables Neon injects into every function:

```ts
const functionUrl = (slug: string) =>
  `https://${process.env.NEON_BRANCH_ID}-${slug}${process.env.NEON_FUNCTION_HOST_SUFFIX}`;
```

The tick runs in two ways. The intake function runs it with `waitUntil` right after every write that can unblock a request: a new request, a reply, or a sandbox report. A schedule trigger also runs it every 15 minutes, to reclaim requests whose sandbox went silent. A tick every minute would keep the orchestrator's compute from ever scaling to zero.

The tick function only answers requests from the trigger. Neon strips any `X-Neon-*` header a client sends, so the header proves a trigger sent the request:

```ts filename="functions/tick.ts"
import { tick } from '../src/orchestrator';

export default {
  async fetch(req: Request) {
    if (req.method !== 'POST' || !req.headers.get('x-neon-trigger-invocation-id')) {
      return new Response('not found', { status: 404 });
    }
    await tick();
    return new Response('ok');
  },
};
```

## Accept requests and replies

The intake function is the factory's front door. Your adapters translate chat messages, issue comments, or alerts into two calls, both authenticated with a shared `INTAKE_TOKEN`:

- `POST /requests` with `{ "source", "thread_ref", "text" }` inserts a row in `work_items` and returns its ID.
- `POST /replies` with `{ "work_item", "text", "author" }` answers whatever the request is waiting on.

Each call runs the tick after it responds:

```ts filename="functions/intake.ts"
import { waitUntil } from '@neon/functions';

const kick = (res: Response) => {
  if (res.ok) waitUntil(tick());
  return res;
};
// case '/requests': return kick(await newRequest(body));
// case '/replies':  return kick(await reply(body));
// case '/report':   return kick(await report(body));
```

The reply handler applies the same rules at every gate:

| `waiting_on`    | `approve`          | `stop`              | Any other reply                                    |
| --------------- | ------------------ | ------------------- | -------------------------------------------------- |
| `plan_approval` | Moves to `build`   | Cleans up and stops | Logs the reply as feedback and replans             |
| `review`        | Moves to `ship`    | Cleans up and stops | Logs the reply as feedback and moves back to build |
| `confirm`       | Moves to `measure` | Cleans up and stops | No change                                          |

Check `author` against your list of approvers before you apply an approval. A third call, `POST /control` with `{ "paused": true }`, pulls the kill switch.

## Add the plan agent

The plan agent runs as its own function, so its database credential stays out of the orchestrator. It calls models through the orchestrator project's AI Gateway, whose credentials Neon injects as `NEON_AI_GATEWAY_BASE_URL` and `NEON_AI_GATEWAY_TOKEN`. It reads production through the `planner` role, inside a read-only transaction:

```ts filename="functions/planner.ts" collapse={27-36}
import { Pool } from 'pg';

const app = new Pool({ connectionString: process.env.PLANNER_DATABASE_URL, max: 2 });

// Every failure, including a failed connection, goes back to the model as a tool result.
async function readOnlyQuery(sql: string) {
  let client;
  try {
    client = await app.connect();
    await client.query('BEGIN READ ONLY');
    await client.query(`SET LOCAL statement_timeout = '5s'`);
    const res = await client.query(sql);
    return JSON.stringify(res.rows.slice(0, 50));
  } catch (err) {
    return `error: ${String(err)}`;
  } finally {
    if (client) {
      await client.query('ROLLBACK').catch(() => {});
      client.release();
    }
  }
}

async function chat(messages: unknown[]) {
  const res = await fetch(`${process.env.NEON_AI_GATEWAY_BASE_URL}/v1/chat/completions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.NEON_AI_GATEWAY_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: process.env.PLAN_MODEL ?? 'claude-sonnet-4-6',
      messages,
      tools: [
        {
          type: 'function',
          function: {
            name: 'query',
            description: 'Run a read-only SQL query against production.',
            parameters: { type: 'object', properties: { sql: { type: 'string' } }, required: ['sql'] },
          },
        },
      ],
    }),
  });
  return res.json();
}
```

The handler loops: it sends the request and any feedback to the model, runs each `query` tool call with `readOnlyQuery()`, and returns the final message as the plan with its token usage. The orchestrator records that usage in `events` for the token budget.

To use the [Neon MCP Server](/docs/ai/neon-mcp-server) instead, connect the plan agent in read-only mode as the same role: `https://mcp.neon.tech/mcp?readonly=true&projectId=<app-project-id>&roleName=planner`.

## Hand work to a sandbox

The build agent needs a shell, so it runs in your sandbox: a CI job, a container, or a hosted coding agent. The runner's dispatch payload carries only the orchestrator's URL and a session token, because many sandboxes log their inputs or show them in a UI. The sandbox trades the token for its credentials once:

```mermaid
sequenceDiagram
  participant T as tick
  participant N as Neon API
  participant S as Your sandbox
  participant I as intake
  T->>N: Create branch work/req-42
  T->>T: Checkpoint, session + 1
  T->>S: Start with session token and intake URL
  S->>I: POST /session
  I->>N: Create AI Gateway credential on the branch
  I-->>S: Connection strings, gateway URL and token, instructions
  loop Every 5 minutes
    S->>I: POST /heartbeat
  end
  S->>I: POST /report with PR URL or failure, and usage
  alt Failure
    I->>N: Restore branch to checkpoint
  end
  I->>T: Run tick
```

The `/session` handler checks the token, creates the request's AI Gateway credential, and returns the request's credentials. The token is an HMAC of the request ID and its `session` number, so a sandbox from an earlier attempt can't connect, and a second exchange fails:

```ts filename="functions/intake.ts"
async function openSession(token: string) {
  const claim = verifySessionToken(token); // { itemId, session } if the HMAC matches
  const item = claim && (await getItem(claim.itemId));
  if (!item || item.stage !== 'build' || item.session !== claim.session) return json({ error: 'session expired' }, 410);
  if (await sessionOpened(item.id, claim.session)) return json({ error: 'session already opened' }, 409);

  // Create the credential now, so its token exists only in the sandbox. It expires with the branch.
  if (item.credential_id) await revokeGatewayCredential(item.branch_id, item.credential_id);
  const gw = await createGatewayCredential(item.branch_id, `${item.id}-${claim.session}`, await branchExpiresAt(item));
  await update(item.id, { credential_id: gw.credentialId });
  await logEvent(item.id, 'session_opened', { session: claim.session, credential_id: gw.credentialId });

  return json({
    instructions: await buildInstructions(item),
    env: {
      DATABASE_URL: await connectionString(item.branch_id),
      DATABASE_URL_UNPOOLED: await connectionString(item.branch_id, false),
      NEON_AI_GATEWAY_BASE_URL: gw.baseUrl,
      NEON_AI_GATEWAY_TOKEN: gw.token,
    },
  });
}
```

`/heartbeat` renews `claimed_until`. `/report` takes `{ "status": "pr_opened", "pr_url" }` or `{ "status": "failed" }`, plus an optional `usage` with `input_tokens` and `output_tokens`. On failure, the orchestrator restores the branch to its checkpoint, clears `checkpoint_at`, and releases the claim, so the next tick retries on a clean branch without restoring it a second time.

Inside the sandbox, a small script trades the token, starts your coding agent with the returned values as environment variables, and reports the result:

```js filename="sandbox/run.mjs"
const call = async (path, body = {}) => {
  const res = await fetch(`${process.env.ORCHESTRATOR_URL}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token: process.env.SESSION_TOKEN, ...body }),
  });
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return res.json();
};

const { env, instructions } = await call('/session');
const heartbeat = setInterval(() => call('/heartbeat'), 5 * 60_000);

// Start your coding agent with env: DATABASE_URL, DATABASE_URL_UNPOOLED,
// NEON_AI_GATEWAY_BASE_URL, NEON_AI_GATEWAY_TOKEN. It writes code and migrations,
// applies them to the branch, runs the tests, and opens a pull request.
const { ok, prUrl, usage } = await runAgent(env, instructions);

clearInterval(heartbeat);
await call('/report', ok ? { status: 'pr_opened', pr_url: prUrl, usage } : { status: 'failed', usage });
```

A coding agent that uses the Anthropic API or the OpenAI API can make all of its model calls through the request's credential. Set the agent's base URL to the gateway host plus the path for its API, and pass the token as its API key or bearer token:

| Agent API               | Base URL                              |
| ----------------------- | ------------------------------------- |
| Anthropic Messages      | `$NEON_AI_GATEWAY_BASE_URL/anthropic` |
| OpenAI Chat Completions | `$NEON_AI_GATEWAY_BASE_URL/v1`        |
| OpenAI Responses        | `$NEON_AI_GATEWAY_BASE_URL/openai/v1` |

The credential works on the request's branch and branches created from it, and returns `403` anywhere else, including production.

## Close the request

When someone confirms the change works, or stops the request, the orchestrator revokes the request's AI Gateway credential and deletes its branches. The request branch goes first, because a restore made its side branch its parent:

```ts filename="src/orchestrator.ts"
async function close(item: WorkItem, finalStage: 'done' | 'stopped') {
  if (item.branch_id) {
    if (item.credential_id) await revokeGatewayCredential(item.branch_id, item.credential_id);
    const sides = Array.from({ length: item.restores }, (_, i) => `${item.id}-before-restore-${i + 1}`);
    await deleteWorkBranches(item.branch_id, sides);
  }
  await advance(item.id, finalStage, { waiting_on: null });
  await logEvent(item.id, finalStage === 'done' ? 'closed' : 'stopped', {});
}
```

If cleanup never runs, the branch still expires on its own, and so does the credential.

## Configure and deploy the orchestrator

`neon.ts` declares the orchestrator's functions, the sweep trigger, the artifacts bucket, AI Gateway, and the orchestrator's compute size. See [neon.ts](/docs/reference/neon-ts) for every field.

```ts filename="neon.ts"
import { defineConfig } from '@neon/config/v1';

const orchestratorEnv = {
  NEON_API_KEY: { value: process.env.APP_NEON_API_KEY, required: 'default-branch' as const },
  APP_PROJECT_ID: { value: process.env.APP_PROJECT_ID, required: true },
  APP_PRODUCTION_BRANCH_ID: { value: process.env.APP_PRODUCTION_BRANCH_ID, required: true },
  FACTORY_SECRET: { value: process.env.FACTORY_SECRET, required: true },
  MAX_TOKENS_PER_REQUEST: process.env.MAX_TOKENS_PER_REQUEST ?? '2000000',
};

export default defineConfig({
  aiGateway: true,
  buckets: { artifacts: { access: 'private' } },
  functions: {
    tick: { name: 'Orchestrator tick', source: './functions/tick.ts', env: orchestratorEnv },
    intake: {
      name: 'Intake and sandbox API',
      source: './functions/intake.ts',
      env: { ...orchestratorEnv, INTAKE_TOKEN: { value: process.env.INTAKE_TOKEN, required: true } },
    },
    planner: {
      name: 'Plan agent',
      source: './functions/planner.ts',
      env: {
        FACTORY_SECRET: { value: process.env.FACTORY_SECRET, required: true },
        PLANNER_DATABASE_URL: { value: process.env.PLANNER_DATABASE_URL, required: 'default-branch' },
      },
    },
  },
  // The ledger is small: the minimum compute keeps the orchestrator cheap between bursts of work.
  branch: (branch) =>
    branch.isDefault ? { postgres: { computeSettings: { autoscalingLimitMinCu: 0.25, autoscalingLimitMaxCu: 0.25 } } } : {},
  triggers: {
    'orchestrator-sweep': { type: 'schedule', function: 'tick', cron: '*/15 * * * *' },
  },
});
```

Link the directory to the orchestrator project and deploy. Keep the secrets in an env file that isn't committed:

```bash filename="Terminal"
neon link --project-id <orchestrator-project-id>
neon deploy --env .env.deploy
```

`neon deploy` prints each function's URL. The first deploy stops with a branch settings conflict, because `neon.ts` sets a compute size that differs from the branch's current one. Run `neon deploy --env .env.deploy --update-existing` to apply it.

## Run a request

Send a request to the intake function:

```bash shouldWrap filename="Terminal"
curl -X POST "https://<branch-id>-intake.<function-host-suffix>/requests" \
  -H "Authorization: Bearer $INTAKE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"source": "chat", "thread_ref": "thread-42", "text": "Show the last-active date on the projects page."}'
```

The tick runs right away, and the plan agent posts a plan through your notifier within seconds. Approve the plan with `POST /replies`, and the orchestrator creates the request's branch and starts your sandbox. Follow the request in `events`:

```sql
SELECT kind, body, at FROM events WHERE work_item = 'req-1a2b3c' ORDER BY id;
```

A run that fails once and retries looks like this:

```text
request_received  claimed  accepted  claimed  plan_posted  reply
claimed  branch_created  checkpoint  agent_started  session_opened  agent_failed  restored
claimed  checkpoint  agent_started  session_opened  pr_opened
claimed  schema_diff  reply
claimed  snapshot_taken  shipped  reply
claimed  cleaned_up  closed
```

</Steps>

## Add a live dashboard

A dashboard can show every request's stage as it changes. Enable [Realtime](/docs/realtime/overview) on the orchestrator project with `preview: { realtime: true }` in `neon.ts`, then seal a [live query](/docs/realtime/guides/queries) over `work_items` in a function. The browser gets a short-lived capability, not the SQL or the Realtime secret.

```ts filename="functions/board.ts"
import { createRealtime, rawSql } from '@neon/realtime/server';

const realtime = createRealtime({ secret: process.env.NEON_REALTIME_SECRET!, db: 'neondb' });

const board = rawSql<{ id: string; stage: string; waiting_on: string | null }>(
  `SELECT id, stage, waiting_on, attempts, pr_url, updated_at FROM work_items WHERE stage <> 'done' ORDER BY updated_at DESC LIMIT 100`,
);

export default {
  async fetch(req: Request) {
    // Verify the user's Managed Better Auth session here.
    const sealed = await realtime.seal({ query: board });
    return Response.json({ sealed, url: process.env.NEON_REALTIME_URL });
  },
};
```

Pass `NEON_REALTIME_URL` and `NEON_REALTIME_SECRET` to this function through its `env` in `neon.ts`, using the values that `neon env pull` writes to `.env.local`. Sealed queries last about a minute, so the client [renews them](/docs/realtime/guides/subscribing) before they expire. Enabling Realtime restarts the project's computes once.

## Next steps

- [Operate a software factory](/docs/ai/software-factory-operate) covers extending, inspecting, and restarting requests, rolling back production, measuring the factory, and testing a new orchestrator version.
- [Software factories on Neon](/docs/ai/software-factory) explains the design, the costs, and the guardrails.
- [Function Triggers](/docs/compute/functions/triggers/overview) covers retries and duplicate deliveries.

<NeedHelp/>
