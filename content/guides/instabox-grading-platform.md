---
title: Build a coding challenge and grading platform with InstaBox and Neon
subtitle: Grade each student submission on a fresh InstaBox machine with no credentials, store the scores in Lakebase Postgres, and show them live with Neon Realtime
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-04T00:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

Auto-grading has grown fast: in [The Rise of Program Auto-grading in Introductory CS Courses](https://peer.asee.org/the-rise-of-program-auto-grading-in-introductory-cs-courses-a-case-study-of-zylabs), the zyLabs auto-grader went from 24,216 to 132,121 students a year between 2016 and 2020. With [InstaBox](https://instabox.sh), you can run each submission on a new machine that can't reach your keys or the internet, and then delete the machine.

In this guide, you'll build a platform where each class is a [Managed Better Auth](/docs/auth/overview) organization. When a student uploads a solution to [Object Storage](/docs/storage/overview), an [Object Storage trigger](/docs/compute/functions/triggers/object-storage) starts a [Neon Function](/docs/compute/functions/overview) that:

- Creates an InstaBox machine from the teacher's toolchain snapshot, with no credentials and no internet access
- Runs the teacher's hidden tests on that machine with a timeout
- Writes the score to Postgres
- Deletes the machine

Students follow their own submissions, and the class follows a leaderboard, through [Neon Realtime](/docs/realtime/overview) live queries. When the teacher changes a test, you'll regrade every submission on a [Neon branch](/docs/introduction/branching) first, so you can compare the old and new scores before students see them.

## Prerequisites

- Node.js 24 or later
- A [Neon](https://console.neon.tech/signup) project in a region where both [Neon Functions](/docs/compute/functions/overview) and [Realtime](/docs/realtime/overview#which-regions-is-it-enabled-in) are available, such as `aws-us-east-1`, with Postgres 18 or 19
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon`
- An [InstaBox](https://instabox.sh) account, an [API key](https://instabox.sh/docs/security/api-keys), and the CLI, installed with `npm i -g instabox`. The free plan runs one machine at a time, so use a paid plan to grade several submissions at once.

## Architecture

<InlineSvg src="/docs/guides/instabox-grading-platform-architecture.svg" title="A student uploads solution.py to the submissions bucket with a presigned URL. The upload trigger calls the classroom Neon Function, which grades the code on a new InstaBox machine from the toolchain snapshot and writes the score to Postgres. Neon Realtime sends the new rows to the student and to the class leaderboard." />

Everything runs in one Neon Function, `classroom`. It serves the web page that students and teachers use at `GET /`. It answers API calls from signed-in users, and it grades uploads on `/grade`, which the trigger calls for each new object in the `submissions` bucket. The teacher's hidden tests stay in a second bucket, `tests`, and students never get a URL for it.

<Steps>

## Clone the repository

Clone the example repository and install its dependencies:

```bash
git clone https://github.com/rishi-raj-jain/instabox-grading-platform
cd instabox-grading-platform
npm install
```

The app uses `@insforge/instabox-sdk` to write files to the grading machine, run the tests, and delete the machine, and `@neon/realtime` to seal and subscribe to live queries. `aws4fetch` signs Object Storage requests and presigned URLs, `hono` handles the function's routes, `jose` verifies Managed Better Auth JWTs, and `pg` queries Postgres.

## Save the toolchain snapshot

Every grading machine starts from a snapshot, so you install the toolchain once. Create a machine, then run the repository's `toolchain/setup.sh` in it to install Python and pytest in `/opt/grader`:

```bash
instabox create --name grader-toolchain --vcpus 2 --mem-mib 4096
instabox exec grader-toolchain --timeout 600 --stdin -- bash < toolchain/setup.sh
```

When the script finishes, the last line of its output is the pytest version:

```text
pytest 8.4.2
```

Save the machine as a snapshot. You don't need the machine after that, so delete it:

```bash
instabox snapshot save grader-toolchain --name grader-python
instabox rm grader-toolchain --yes
```

The function needs the snapshot's ID, which starts with `sn_`. List your snapshots to find it:

```bash
instabox snapshot ls --json
```

## Configure the environment variables

Copy the example environment file, then link the directory to your Neon project:

```bash
cp .env.example .env.local
neon link
```

Then set your InstaBox API key and the snapshot ID in `.env.local`:

```bash filename=".env.local"
INSTABOX_API_KEY=ibk_your_api_key
GRADER_SNAPSHOT_ID=sn_your_snapshot_id
```

## Deploy and create the database schema

The repository's [`neon.ts`](#configure-neon) declares everything the app needs on Neon: Managed Better Auth, Realtime, the two buckets, the `classroom` function, and the upload trigger. Deploy it:

```bash
neon deploy --env .env.local
```

The first deploy enables Realtime and writes `NEON_REALTIME_SECRET` to `.env.local`, along with the Postgres, Managed Better Auth, and Object Storage values. The function only gets the secret on the next deploy, so deploy a second time:

```bash
neon deploy --env .env.local
```

Next, print the function's URL:

```bash
neon functions get classroom
```

The scripts call the function at this URL, so add it to `.env.local`:

```bash filename=".env.local"
CLASSROOM_URL=https://<branch-id>-classroom.compute.<region>.neon.tech
```

Because the web page signs in from the function's own origin, Managed Better Auth has to trust that origin. Add the function URL, without the trailing slash, to the branch's [trusted domains](/docs/auth/guides/configure-domains), or sign-in fails with `Invalid origin`:

```bash
neon neon-auth domain add https://<branch-id>-classroom.compute.<region>.neon.tech
```

Finally, create the tables by running the repository's `schema.sql` with [`neon psql`](/docs/cli/psql):

```bash
neon psql -- -f schema.sql
```

The `assignments` table has one row per assignment, with its class (`organization_id`), the key of its tests in the `tests` bucket, and a timeout. The `submissions` table has one row per upload, with its status (`waiting`, `running`, `passed`, `failed`, `timeout`, or `error`), the number of tests passed, and the test output. The `regrades` table keeps each submission's score before and after a regrade.

## Create a class

The web page doesn't create classes, so you'll set one up with `scripts/class.ts`, a small CLI in the repository. Start by signing up a teacher and three students:

```bash
node --env-file=.env.local scripts/class.ts signup grace@example.com <password> "Grace Hopper"
node --env-file=.env.local scripts/class.ts signup ada@example.com <password> "Ada Lovelace"
node --env-file=.env.local scripts/class.ts signup alan@example.com <password> "Alan Turing"
node --env-file=.env.local scripts/class.ts signup linus@example.com <password> "Linus Torvalds"
```

Then create the class as the teacher, who becomes its owner:

```bash
node --env-file=.env.local scripts/class.ts create-class grace@example.com "CS 101" cs-101
```

Invite each student, then accept the invitation as that student, using the ID that `invite` prints:

```bash
node --env-file=.env.local scripts/class.ts invite grace@example.com ada@example.com
node --env-file=.env.local scripts/class.ts join ada@example.com <invitation-id>
```

Repeat the two commands for `alan@example.com` and `linus@example.com`.

## Create an assignment

Now create an assignment as the teacher, using the FizzBuzz tests in `examples/fizzbuzz/test_solution.py`:

```bash
node --env-file=.env.local scripts/class.ts create-assignment grace@example.com "FizzBuzz" examples/fizzbuzz/test_solution.py
```

The function returns a presigned URL for the `tests` bucket, the script uploads the tests to it, and the command prints the new assignment's ID. Only an owner or admin of the class can create assignments, so the same command run as a student gets a `403`:

```text
assignments: 403 {"error":"Teachers only"}
```

## Open the web page

From here on, you'll use the web page that the function serves. Open the function URL in your browser and sign in as Ada with the password you chose:

![The sign-in card of the classroom page, with ada@example.com in the email field](https://cdn.neonapi.io/public/guides/instabox-grading-platform-sign-in.png)

After you sign in, the page shows the class's first assignment, an upload form, your submissions, and the class leaderboard. Both lists update live. To act as another user, sign out first or open a private window.

## Submit solutions

Start with a solution that fails one test. As Ada, choose `examples/fizzbuzz/fail.py` and click **Submit**. While the tests run on a new machine, the submission shows **Running**:

![The student view while a submission is running: the upload form above, and a Running submission marked Testing on a new InstaBox machine](https://cdn.neonapi.io/public/guides/instabox-grading-platform-running.png)

About 20 seconds later, the submission shows its score and pytest's output:

![The student view after grading: a Failed submission with 3 of 4 tests passed and the pytest failure for fizzbuzz(15), next to the leaderboard with Ada at 3 of 4](https://cdn.neonapi.io/public/guides/instabox-grading-platform-student.png)

Next, fill the leaderboard. Submit `examples/fizzbuzz/pass.py` as Ada, then sign in as Alan and submit the same file. As Linus, submit `examples/fizzbuzz/hardcoded.py`, which returns a table of the five answers the tests check, so it passes all 4 tests without solving the task.

To see what happens when code never finishes, submit `examples/fizzbuzz/loop.py` as Alan. The run stops at the assignment's 30-second timeout, and the submission shows **Timed out**. Timed-out submissions don't count as attempts on the leaderboard.

Sign in as Grace to see the teacher's view, where the leaderboard shows each student's best score:

![The live leaderboard: Alan Turing, Linus Torvalds, and Ada Lovelace, each at 4 of 4](https://cdn.neonapi.io/public/guides/instabox-grading-platform-leaderboard.png)

The same results are in Postgres, and you can check them with `neon psql`:

```bash
neon psql -- -c "SELECT user_name, status, passed, total FROM submissions ORDER BY created_at"
```

```text
   user_name    | status  | passed | total
----------------+---------+--------+-------
 Ada Lovelace   | failed  |      3 |     4
 Ada Lovelace   | passed  |      4 |     4
 Alan Turing    | passed  |      4 |     4
 Linus Torvalds | passed  |      4 |     4
 Alan Turing    | timeout |      0 |     0
```

If a submission stays **Queued**, the function hasn't graded it, so read its logs with [`neon logs`](/docs/cli/logs). Every graded submission logs a `graded` line:

```bash
neon logs query --source function --service-name neon-function/classroom --since 30m
```

If you'd rather work from the terminal, `scripts/class.ts` does the same: `submit <email> <assignment-id> <file>` uploads a file, and `watch <email> mine` or `watch <email> leaderboard <assignment-id>` prints each change of a live query.

## Regrade on a branch

Linus's hard-coded solution shows that the tests check too few numbers. The fix in `examples/fizzbuzz/test_solution_v2.py` adds a test with other numbers, so a table of answers no longer passes. Try the fix on a branch first:

```bash
neon branches create --name regrade-fizzbuzz
```

The branch gets a copy of the tables, the users, and the bucket objects, plus its own copy of the `classroom` function at its own URL. It also inherits the upload trigger, but turned off, so uploads on the branch don't start the function.

The branch's function starts with `main`'s environment variables, including the Realtime URL and secret, which belong to `main`. To give it the branch's own values, pull them into a copy of `.env.local` and deploy to the branch with that file. The `--no-env-pull` flag stops the deploy from writing the branch's values back into `.env.local`:

```bash
cp .env.local .env.regrade
neon env pull --branch regrade-fizzbuzz --file .env.regrade
neon deploy --branch regrade-fizzbuzz --env .env.regrade --no-env-pull
```

The branch's page has its own origin, so Managed Better Auth on the branch has to trust it too. Print the branch's function URL and add it to the branch's trusted domains:

```bash
neon functions get classroom --branch regrade-fizzbuzz
neon neon-auth domain add https://<branch-id>-classroom.compute.<region>.neon.tech --branch regrade-fizzbuzz
```

Open the branch's function URL and sign in as Grace. The header shows `branch: regrade-fizzbuzz`. Choose `test_solution_v2.py` and click **Regrade on this branch**. The function grades every submission again, each on its own machine, and the table fills in as the scores arrive:

![The teacher view on the regrade-fizzbuzz branch: each submission's score before and after the new tests, with Linus Torvalds's hard-coded solution highlighted at 4 of 5, next to the branch's leaderboard](https://cdn.neonapi.io/public/guides/instabox-grading-platform-regrade.png)

The hard-coded solution passed the old tests but fails the new one, while the leaderboard on `main` still shows the old scores.

You can also run the regrade from the terminal with `scripts/regrade.ts`. The second `--env-file` overrides the database and storage values with the branch's, and the InstaBox values still come from `.env.local`:

```bash
node --env-file=.env.local --env-file=.env.regrade scripts/regrade.ts <assignment-id> examples/fizzbuzz/test_solution_v2.py
```

## Publish the new scores

When the new scores look right, publish them. Open the function URL of `main`, sign in as Grace, choose `test_solution_v2.py`, and click **Publish to main**:

![The teacher view on main after the publish: the same before and after scores as on the branch](https://cdn.neonapi.io/public/guides/instabox-grading-platform-publish.png)

The regrade on `main` also replaces the tests in the `tests` bucket, so new submissions use them, and the leaderboard updates as each score arrives. You don't need the branch anymore, so delete it:

```bash
neon branches delete regrade-fizzbuzz
```

</Steps>

## Review the grading code

This section explains the main parts of the code.

### Submission path

<InlineSvg src="/docs/guides/instabox-grading-platform-submission.svg" title="The student uploads solution.py. The upload trigger calls POST /grade, which claims the submission row, creates a machine from the snapshot with no credentials, writes the code and then the tests, runs pytest with the assignment timeout, saves the score, and deletes the machine." />

```ts filename="functions/classroom.ts"
// Claim the submission, so a repeated delivery of the same upload does nothing.
const { rows } = await pool.query<{ id: string; tests_key: string; timeout_seconds: number }>(
  `UPDATE submissions s SET status = 'running'
   FROM assignments a
   WHERE s.object_key = $1 AND s.status = 'waiting' AND a.id = s.assignment_id
   RETURNING s.id, a.tests_key, a.timeout_seconds`,
  [data.object_key]
);
const submission = rows[0];
if (!submission) return c.json({ skipped: data.object_key });
```

When a student starts a submission, `POST /submissions` inserts a row with the status `waiting` and returns a presigned URL for the object key `<class>/<assignment>/<submission>.py`. Once the upload lands, the trigger sends that key to `/grade`. Neon can deliver a trigger event more than once, so the `UPDATE` only matches a row that's still `waiting`. A second delivery finds no row and returns without grading again.

Before any of that, the route checks for the `X-Neon-Trigger-Invocation-Id` header. Neon removes `X-Neon-*` headers that clients set, so only the trigger can send it. For details, see [Confirming a request came from Neon](/docs/compute/functions/triggers/overview#confirming-a-request-came-from-neon).

### Grading machine

<InlineSvg src="/docs/guides/instabox-grading-platform-machine.svg" title="The function creates each grading machine from the toolchain snapshot with vault false, secrets set to an empty list, and a restricted outbound network policy. The machine has Python, pytest, the student code and the tests, but no Vault items, no Org Secrets and no internet. InstaBox deletes it after 15 minutes if the function does not." />

```ts filename="src/grade.ts"
// Create a machine from the toolchain snapshot with no credentials and no internet access.
async function createGrader(name: string): Promise<string> {
  const op = await instabox('/v1/machines', {
    method: 'POST',
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    body: JSON.stringify({
      name,
      snapshotId: process.env.GRADER_SNAPSHOT_ID,
      vault: false,
      secrets: [],
      networkPolicy: { outbound: 'restricted' },
      // If the function stops before it deletes the machine, InstaBox deletes it after 15 minutes.
      deleteAfterSeconds: 900,
    }),
  });
```

The function calls the InstaBox API directly to create the machine, because the SDK's `Sandbox.create` doesn't take `secrets` or `networkPolicy`. `vault: false` turns off the account's [Vault](https://instabox.sh/docs/machines/environment#vault) items, and `secrets: []` selects no [Org Secrets](https://instabox.sh/docs/security/secrets), so no credential reaches the student's code. `networkPolicy: { outbound: 'restricted' }`, with no allowed domains or address ranges, blocks every outbound connection. Exec and file writes still work, because they come in from InstaBox. `deleteAfterSeconds` deletes the machine even if the function stops before its own delete.

The create call returns an operation rather than a running machine, so `createGrader` polls `/v1/operations/{id}` until it succeeds.

### Test execution

```ts filename="src/grade.ts" collapse={10-14}
const sbx = await Sandbox.connect(machineId);
// Write the student's code, then the teacher's hidden tests.
await sbx.files.write('/data/home/work/solution.py', opts.code);
await sbx.files.write('/data/home/work/test_solution.py', opts.tests);
const run = await sbx.commands
  .run('/opt/grader/bin/python -m pytest -q -p no:cacheprovider --junitxml=report.xml', {
    cwd: '/data/home/work',
    timeoutMs: opts.timeoutSeconds * 1000,
  })
  .catch((err) => {
    // A non-zero exit (failed tests, a timeout) still carries the output.
    if (err instanceof CommandExitError) return err;
    throw err;
  });
// Drop pytest's line about the JUnit report, which students don't need.
const output = (run.stdout + run.stderr).replace(/^-+ generated xml file.*\n/m, '').slice(-4000);
if (run.exitCode === 124 || run.timedOut) return { status: 'timeout', passed: 0, total: 0, output, machineId };
```

Once the machine runs, the SDK writes both files and runs pytest with the assignment's timeout. When a test fails, pytest exits with a non-zero code and the SDK throws `CommandExitError`, but the error still carries the output, so the function catches it and keeps going. A command that runs past its timeout exits with code `124`, which the function records as a timeout. Otherwise, it reads `report.xml`, pytest's JUnit report, to count the tests and failures. Whatever happens, `Sandbox.kill` in a `finally` block deletes the machine.

### Sealed live queries

<InlineSvg src="/docs/guides/instabox-grading-platform-leaderboard.svg" title="The student sends a Managed Better Auth JWT whose o claim names the class. The function seals a live query for that class and user, and Neon Realtime streams its rows. The query checks the class membership in neon_auth.member, so a student who leaves the class gets an empty result." />

```ts filename="functions/classroom.ts"
const query = rawSql<{ user_name: string; best: number; total: number; attempts: number }>(
  `SELECT s.user_id, s.user_name, max(s.passed) AS best, max(s.total) AS total, count(*)::int AS attempts
   FROM submissions s
   WHERE s.assignment_id = $1 AND s.organization_id = $2 AND s.status IN ('passed', 'failed')
     AND EXISTS (SELECT 1 FROM neon_auth.member m WHERE m."organizationId" = s.organization_id AND m."userId" = $3)
   GROUP BY s.user_id, s.user_name`,
  [assignmentId, user.classId, user.id]
);
return c.json(await realtime.query(query).seal());
```

Every Managed Better Auth JWT has an `o` claim with the session's active organization and the user's role in it. `requireUser` verifies the JWT and reads the class from that claim, so a user without an active class gets a `401`. The function then [seals](/docs/realtime/guides/queries#sealing-queries) the query with the class and user IDs, which means the client can subscribe to it but can't change it.

Because the `EXISTS` clause is part of the live query, the membership check stays live too. When the teacher removes a student from the class, that student's leaderboard goes empty at once. A sealed query expires after 60 seconds, so the web page and `scripts/class.ts` ask for a new one 10 seconds before it expires and pass it to `subscription.renew()`.

### Branch regrading

<InlineSvg src="/docs/guides/instabox-grading-platform-regrade.svg" title="The teacher creates the regrade-fizzbuzz branch from main and runs regrade.ts on it with the new tests. The regrades table on the branch has each score before and after, while main keeps the old scores. After the review, the teacher runs regrade.ts on main to publish." />

```ts filename="src/regrade.ts"
// Record the old scores first, so a live query shows each regrade as it runs.
for (const s of submissions) {
  await pool.query(
    `INSERT INTO regrades (submission_id, old_passed, old_total, new_status)
     VALUES ($1, $2, $3, 'running')
     ON CONFLICT (submission_id) DO UPDATE SET new_passed = NULL, new_total = NULL, new_status = 'running'`,
    [s.id, s.passed, s.total]
  );
}
```

`regradeAssignment()` reuses the `grade()` function that the trigger uses, and both the `/regrade` route and `scripts/regrade.ts` call it. The route runs it with [`waitUntil`](/docs/compute/functions/reference/runtime-limits#timeouts) after sending the response, because grading every submission can take a minute. It starts by writing each submission's old score with the status `running`, so the teacher's live query shows the regrade as it runs. Then it grades the submissions in parallel, reading each one from the branch's copy of the `submissions` bucket, and writes the new scores to `regrades` and `submissions`.

### Web page

The web page is one HTML file that the function serves, styled with [Tailwind CSS](https://tailwindcss.com/docs/installation/play-cdn) from its CDN and written in plain JavaScript, so there's no build step. It loads the Realtime client from [esm.sh](https://esm.sh).

```ts filename="src/page.ts"
// Managed Better Auth keeps the session in a cookie on its own host, so send credentials.
async function auth(path, body) {
  const res = await fetch(config.authUrl + path, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
```

To sign in, the page calls Managed Better Auth directly. It then asks `/token` for a JWT and sends that to the function as a bearer token. A new session doesn't have an active organization yet, so the page calls `/organization/list` and makes the first class active with `/organization/set-active`. The function also passes `NEON_BRANCH` to the page, which shows it in the header.

### Configure Neon

```ts filename="neon.ts" collapse={1-2, 17-20}
import { defineConfig } from '@neon/config/v1';

export default defineConfig({
  auth: true,
  preview: { realtime: true },
  buckets: {
    submissions: {},
    tests: {},
  },
  functions: {
    classroom: {
      name: 'Classroom',
      source: './functions/classroom.ts',
      env: {
        INSTABOX_API_KEY: { value: process.env.INSTABOX_API_KEY, required: true },
        GRADER_SNAPSHOT_ID: { value: process.env.GRADER_SNAPSHOT_ID, required: true },
        // The first deploy enables Realtime and writes this secret to .env.local. Deploy again to set it here.
        NEON_REALTIME_SECRET: { value: process.env.NEON_REALTIME_SECRET, required: false },
        NEON_REALTIME_URL: { value: process.env.NEON_REALTIME_URL, required: false },
        GRADER_NAME_PREFIX: { value: process.env.GRADER_NAME_PREFIX, required: false },
      },
    },
  },
  triggers: {
    'grade-submissions': {
      type: 'storage_object_created',
      function: 'classroom',
      bucket: 'submissions',
      functionPath: '/grade',
    },
  },
});
```

On deploy, Neon injects `DATABASE_URL`, the Object Storage credentials, `NEON_AUTH_JWKS_URL`, and `NEON_AUTH_BASE_URL` into the function. It doesn't inject the Realtime values, so `neon.ts` passes `NEON_REALTIME_SECRET`, which seals the queries, and `NEON_REALTIME_URL`, which the page's Realtime client connects to. The trigger only watches the `submissions` bucket, so uploading new tests to `tests` doesn't start a grading run.

## Production considerations

- **The InstaBox API key:** The function holds a key that can create and delete machines, so give this app a key of its own. Then you can revoke it without affecting your other apps.
- **Submission size and type:** The function grades one `solution.py` per submission. To accept a whole folder, have students upload an archive, and unpack it in the machine before the tests run.
- **Concurrency:** Each submission starts its own machine, and your InstaBox plan limits how many machines run at once. A large class that submits at the same time can reach that limit.
- **Leaving students:** The leaderboard keeps the scores of students who left the class. To hide them, add the same `neon_auth.member` check for `s.user_id` to the query.

<NeedHelp/>
