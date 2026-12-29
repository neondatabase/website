---
title: Checkpoint an InstaBox machine and its Neon database to undo an agent's run
subtitle: Save an InstaBox snapshot and a Neon snapshot as one checkpoint before each agent task, then restore both in place when the task goes wrong
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-04T00:00:00.000Z'
updatedOn: '2026-12-29T13:14:51.003Z'
---

In EY's [agentic AI survey](https://www.ey.com/en_gl/insights/ai/the-agentic-ai-paradox-control-isnt-a-brake-its-an-accelerator) of senior leaders at companies that use AI agents, only 6% have a defined way to detect, halt, and roll back an incorrect action across most or all of their agents. Rolling back is hard, because an agent that works on a machine changes both the files and the data. To undo a task, you have to put them back to the same moment. If you restore only the files, the code no longer matches the data.

[InstaBox](https://instabox.sh) gives each agent a Linux machine that you can [snapshot](https://instabox.sh/docs/machines/snapshots) and restore in place, and Neon gives the database [snapshots](/docs/guides/backup-restore) that restore without changing its connection string. In this guide, you'll combine the two in a small CLI that:

- Saves a snapshot of the machine and of the database before each task, and records both IDs as one checkpoint row in Postgres
- Puts the machine and the database back in place when a task goes wrong
- Opens an older checkpoint on a new machine and a new branch, so you can look at it without touching the live ones
- Cleans up the branches, previews, and expired checkpoints that build up over time

The approach builds on [Database versioning with snapshots](/docs/ai/ai-database-versioning).

## Prerequisites

- Node.js 22 or later
- An [InstaBox](https://dashboard.instabox.sh) account, an API key from the **API keys** page, and the [InstaBox CLI](https://instabox.sh/docs/reference/cli) (`npm install -g instabox`)
- A [Neon](https://console.neon.tech/signup) project and the [Neon CLI](/docs/cli/install). The Free plan includes 1 manual snapshot and paid plans include 100, so you'll need a paid plan to keep more than one checkpoint at a time.

## Architecture

<InlineSvg src="/docs/guides/instabox-neon-checkpoints-architecture.svg" title="The checkpoint CLI saves a live snapshot of the InstaBox machine and a snapshot of the Neon main branch, and writes both IDs as one row in the checkpoints table on a separate root branch. The machine runs the app and connects to main." />

The Neon project has two root branches. `main` is the app's database, which the checkpoints save and restore. `checkpoints` holds the checkpoint log, and because it's a separate root branch, restoring `main` never rolls back the log.

<Steps>

## Clone the repository

Clone the example repository and install its dependencies:

```bash
git clone https://github.com/rishi-raj-jain/instabox-neon-checkpoints
cd instabox-neon-checkpoints
npm install
```

The CLI uses `@insforge/instabox-sdk` to create machines, save snapshots, and publish ports, `pg` to write the checkpoint log, and `tsx` to run the TypeScript code without a build step.

## Create the checkpoints branch

Create a separate root branch for the checkpoint log, so restoring `main` doesn't touch it:

```bash
neon branches create --project-id <project-id> --name checkpoints --schema-only
```

The CLI also calls the Neon API, so create an API key that can access only this project:

```bash
neon api-keys create --name instabox-checkpoints --project-id <project-id>
```

## Configure the environment variables

Copy the example file into `.env`:

```bash
cp .env.example .env
```

Then print the connection strings of the two branches, so you can paste them into the file:

```bash
neon connection-string main --project-id <project-id>
neon connection-string checkpoints --project-id <project-id>
```

Set the values in `.env`, and keep the quotes around the connection strings, because they contain `&`, which breaks the value when your shell loads the file:

```bash filename=".env"
INSTABOX_API_KEY=ibk_your_api_key
MACHINE=agent-dev

NEON_API_KEY=napi_your_api_key
NEON_PROJECT_ID=your-project-id
DATABASE_URL="postgresql://alex:AbC123dEf@ep-cool-darkness-123456.us-east-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require"
CHECKPOINTS_DATABASE_URL="postgresql://alex:AbC123dEf@ep-quiet-forest-654321.us-east-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require"
```

## Create the machine and start the app

The setup command first creates the `notes` table on `main` and the `checkpoints` table on the `checkpoints` branch:

```bash
npm run ckpt -- setup
```

Then it creates the InstaBox machine, copies the demo app from `app/` into `~/app`, starts it as a systemd service, and publishes port 8080, so you get a URL you can open:

```text
Machine m_a1b2c3d4e5f6g7h8i9j0k1l2m3 runs the app at https://8080-a1b2c3d4e5f6g7h8i9j0k1l2m3.instabox.tech
```

The app shows the rows in `notes` and the files in `~/app/workspace`. To use the values from `.env` with `psql` and the `instabox` CLI, load the file into your shell:

```bash
set -a; source .env; set +a
```

Then add two sample rows and two files:

```bash
psql "$DATABASE_URL" -c "insert into notes (body) values ('buy milk'), ('ship the guide')"
instabox exec agent-dev -- 'echo "# plan" > ~/app/workspace/plan.md; echo x > ~/app/workspace/todo.txt'
curl https://8080-a1b2c3d4e5f6g7h8i9j0k1l2m3.instabox.tech
```

```json
{
  "notes": [
    { "id": 1, "body": "buy milk" },
    { "id": 2, "body": "ship the guide" }
  ],
  "files": ["plan.md", "todo.txt"]
}
```

## Save a checkpoint

Before the agent starts its task, save a checkpoint with a label:

```bash
npm run ckpt -- checkpoint "before refactor"
```

```text
Checkpoint 1: sn_a1b2c3d4e5f6g7h8i9j0k1l2m3 + snap-noisy-mouse-a1b2c3d4
```

The first ID is the InstaBox snapshot of the machine, and the second is the Neon snapshot of `main`. A checkpoint expires after 7 days by default. To keep it for a different time, add the number of hours, such as `npm run ckpt -- checkpoint "before refactor" 48`.

## Simulate a failed agent task

Normally the agent would run its task here. To test the undo without one, break the files and the rows yourself:

```bash
instabox exec agent-dev -- 'rm -f ~/app/workspace/*; echo broken > ~/app/workspace/oops.txt'
psql "$DATABASE_URL" -c "delete from notes; insert into notes (body) values ('dropped everything')"
```

When you open the app again, it shows the broken state:

```json
{
  "notes": [{ "id": 3, "body": "dropped everything" }],
  "files": ["oops.txt"]
}
```

## Undo the task

Restore checkpoint 1 with the undo command:

```bash
npm run ckpt -- undo 1
```

```text
Restored checkpoint 1 on agent-dev and branch main
```

When you open the same URL, the files and the rows from the checkpoint are back:

```json
{
  "notes": [
    { "id": 1, "body": "buy milk" },
    { "id": 2, "body": "ship the guide" }
  ],
  "files": ["plan.md", "todo.txt"]
}
```

You didn't have to change the app's config, because the machine keeps its ID and port URL, and `DATABASE_URL` now connects to the restored data.

## Preview an older checkpoint

Sometimes you want to look at an older checkpoint before you decide to roll back. A preview opens it on a new machine and a new branch, so the live machine and `main` stay as they are:

```bash
npm run ckpt -- preview 1
```

```text
Preview of checkpoint 1: https://8080-z9y8x7w6v5u4t3s2r1q0p9o8n7.instabox.tech (branch preview-1)
```

The preview URL shows the files and rows from the checkpoint, while the live URL still shows everything the agent did after it.

## Remove previews, old branches, and expired checkpoints

Previews, the old branch that each undo leaves behind, and expired checkpoints all add up over time, so remove them with the prune command:

```bash
npm run ckpt -- prune
```

```text
Deleted machine agent-dev-preview-1
Deleted branch preview-1
Deleted branch main (old) (1)
```

</Steps>

## Review the checkpoint CLI

All the commands are in `src/cli.ts`.

### Paired snapshots

<InlineSvg src="/docs/guides/instabox-neon-checkpoints-checkpoint.svg" title="The checkpoint command saves a live InstaBox snapshot of the running machine and a Neon snapshot of the main branch at the same time, waits until both are ready, and inserts one row with both IDs and an expiry time into the checkpoints table." />

```ts filename="src/cli.ts" collapse={5-9}
// Save both at the same time: a live snapshot of the running machine, and a snapshot of the
// root branch. Wait until the machine's snapshot is ready, so a restore can use it.
const [machineSnapshot, dbSnapshot] = await Promise.all([
  sbx.createSnapshot({ name }).then(async (snap) => {
    while (snap.status === 'pending') {
      await new Promise((r) => setTimeout(r, 2000));
      snap = await Sandbox.getSnapshot(snap.id);
    }
    return snap;
  }),
  neon.createSnapshot(root.id, name, expiresAt),
]);

const { rows } = await log.query<{ id: number }>(
  `insert into checkpoints (label, machine_id, instabox_snapshot_id, neon_snapshot_id, expires_at)
   values ($1, $2, $3, $4, $5) returning id`,
  [label, sbx.sandboxId, machineSnapshot.id, dbSnapshot.id, expiresAt],
);
```

InstaBox saves a running machine live, so the agent's machine keeps running while you take the checkpoint. The SDK returns the snapshot with `status: 'pending'` until the save ends, and the code waits for `ready`, so a checkpoint row never points at an unfinished snapshot.

On the Neon side, snapshots work on root branches, and on child branches if your account supports them. That's why the app's data is on `main`, a root branch. `neon.createSnapshot` calls `POST /projects/{project_id}/branches/{branch_id}/snapshot` with `expires_at`, so Neon deletes the snapshot on its own when the checkpoint expires.

### In-place restore

<InlineSvg src="/docs/guides/instabox-neon-checkpoints-undo.svg" title="The undo command restores the InstaBox machine in place, so it keeps its ID and port URL, and restores the Neon snapshot with finalize_restore set to true. Neon creates a new branch from the snapshot, moves main's compute and name to it, and renames the replaced branch to main (old). DATABASE_URL stays the same." />

```ts filename="src/cli.ts"
// Restore both in place. The machine keeps its ID and port URLs, and finalize_restore: true
// moves the root branch's compute to the restored data, so DATABASE_URL stays the same.
await Promise.all([
  restoreMachine(ckpt.machine_id, ckpt.instabox_snapshot_id),
  neon.restoreSnapshot(ckpt.neon_snapshot_id, { target_branch_id: root.id, finalize_restore: true }),
]);
```

The SDK doesn't have a restore method yet, so `restoreMachine` calls `POST /v1/machines/{id}/restore` with the snapshot ID. InstaBox then stops the machine, puts the snapshot's disks back, and boots it again. Because the demo app runs as an enabled systemd service, it starts on its own after the boot.

The Neon restore creates a new branch from the snapshot. With `finalize_restore: true`, Neon moves the compute and the name of `main` to that new branch, which is why the connection string stays the same. The branch ID does change, though, so `neon.rootBranch()` looks up the default branch every time instead of storing its ID:

```ts filename="src/neon.ts"
export async function rootBranch() {
  const root = (await listBranches()).find((b) => b.default);
  if (!root) throw new Error('The project has no default branch');
  return root;
}
```

Both restores return operations that you have to wait for. `restoreMachine` long-polls `GET /v1/operations/{id}?wait=25s`, and `neon.restoreSnapshot` polls each Neon operation until it's finished. Wait for the Neon operations before you connect to the database, because until they finish, a connection can still reach the old data.

### Checkpoint preview

<InlineSvg src="/docs/guides/instabox-neon-checkpoints-preview.svg" title="The preview command restores the Neon snapshot with finalize_restore set to false, which creates a preview branch with its own connection string, and creates a new InstaBox machine from the snapshot. It writes the preview branch's connection string to the new machine and publishes its port. The live machine and main don't change." />

```ts filename="src/cli.ts"
// finalize_restore: false leaves main alone and creates a new branch with its own connection
// string. The new machine starts from the checkpoint's disks, then points at that branch.
const branch = await neon.restoreSnapshot(ckpt.neon_snapshot_id, {
  finalize_restore: false,
  name: `preview-${id}`,
});
const sbx = await Sandbox.create(ckpt.instabox_snapshot_id, { name: `${machine}-preview-${id}` });
await writeEnvAndRestart(sbx, await neon.connectionUri(branch.id));
```

The new machine starts with the checkpoint's copy of `~/app/.env`, which still points at `main`. That's why `writeEnvAndRestart` replaces it with the preview branch's connection string and then restarts the app.

### Pruning

<InlineSvg src="/docs/guides/instabox-neon-checkpoints-prune.svg" title="The prune command deletes the preview machines and preview branches, the branches that each finalized restore renamed to main (old), and the expired checkpoints: their InstaBox snapshot, their Neon snapshot if Neon hasn't deleted it yet, and their row." />

```ts filename="src/cli.ts"
// Every finalized restore renames the replaced root branch to "<name> (old)", sometimes with a
// number after it, such as "main (old) (1)".
for (const branch of await neon.listBranches()) {
  if (/ \(old\)( \(\d+\))?$/.test(branch.name) || branch.name.startsWith('preview-')) {
    await neon.deleteBranch(branch.id);
    console.log(`Deleted branch ${branch.name}`);
  }
}
// Expired checkpoints: Neon deletes its snapshot at expires_at, InstaBox keeps its own until you
// delete it, and the row goes last.
const { rows } = await log.query<Checkpoint>('select * from checkpoints where expires_at < now()');
for (const ckpt of rows) {
  await Sandbox.deleteSnapshot(ckpt.instabox_snapshot_id);
  await neon.deleteSnapshot(ckpt.neon_snapshot_id).catch(() => {});
  await log.query('delete from checkpoints where id = $1', [ckpt.id]);
  console.log(`Deleted checkpoint ${ckpt.id}`);
}
```

Each undo leaves the replaced branch behind with its data, and Neon bills you for its storage until you delete it. In the test for this guide, the replaced branches were named `main (old) (1)` and `main (old) (2)`, so the pattern also matches a number after `(old)`.

## Production considerations

- **Unwritten data:** A live snapshot can leave out data that programs haven't written to disk yet, so stop or flush any program that holds data in memory before you save a checkpoint.
- **SSH host keys:** A restore gives the machine new SSH host keys, so an SSH client that pinned the old keys asks you to accept them again.
- **Expiry:** Neon deletes a snapshot at its `expires_at`, but InstaBox snapshots don't expire. Run `prune` on a schedule, so the InstaBox snapshots and the rows are removed too.

<NeedHelp/>
