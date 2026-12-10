---
title: Build a computer-use agent on InstaBox with Neon
subtitle: Run a vision-model agent on an InstaBox desktop, reach the model through Neon AI Gateway with a token the machine never sees, and record every step in Lakebase Postgres and Neon Object Storage
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-04T00:00:00.000Z'
updatedOn: '2026-12-04T15:31:20.457Z'
---

In EY's [agentic AI survey](https://www.ey.com/en_gl/insights/ai/the-agentic-ai-paradox-control-isnt-a-brake-its-an-accelerator) of senior leaders at companies that use AI agents, only 26% can monitor most or all of their agents live and produce an audit log of each agent's actions. A computer-use agent makes this harder, because it works the way a person does: it looks at a screen, decides what to do, and clicks or types. To run one safely, you need a desktop that isn't your own computer, and a record of each screenshot and action on every run.

[InstaBox](https://instabox.sh) gives each agent a Linux machine with a desktop and a browser. In this guide, you'll run an agent inside an InstaBox machine that:

- Takes a screenshot of the machine's desktop and asks a vision model on [Neon AI Gateway](/docs/ai-gateway/overview) for the next action
- Clicks, types, and scrolls on the desktop with `xdotool`
- Sends each step to a [Neon Function](/docs/compute/functions/overview), which stores the screenshot in [Object Storage](/docs/storage/overview) and the model reply and the action in Lakebase Postgres

The same function also serves a replay page for each run, with the screenshots loaded from presigned URLs.

The machine never holds an actual token. The AI Gateway token and the recorder's token are [InstaBox proxy Secrets](https://instabox.sh/docs/security/secrets), so the machine only has placeholders. The InstaBox outbound proxy replaces each placeholder with its token in the `Authorization` header when the request leaves the machine.

## Prerequisites

- Node.js 22.18 or later
- A [Neon](https://console.neon.tech/signup) project in a region where [Neon Functions](/docs/compute/functions/overview) and [AI Gateway](/docs/ai-gateway/overview) are available, [AI Gateway credits](/docs/ai-gateway/prepaid-credits), and the [Neon CLI](/docs/cli/install) installed
- An [InstaBox](https://dashboard.instabox.sh) account, an [API key](https://instabox.sh/docs/security/api-keys), and the InstaBox CLI (`npm install -g instabox`)

## Architecture

<InlineSvg src="/docs/guides/instabox-computer-use-agent-architecture.svg" title="scripts/run.ts on your computer creates an InstaBox machine, gives it two proxy Secrets, and starts the agent in it. The agent takes screenshots of the machine's desktop, asks a vision model on Neon AI Gateway for the next action, and sends each step to the recorder Neon Function, which stores the screenshot in Object Storage and the step in Postgres. You open the recorder's replay page, which loads the screenshots from presigned URLs." />

The code runs in three places. `scripts/run.ts` runs on your computer and uses the [InstaBox TypeScript SDK](https://instabox.sh/docs/reference/sdk) to create the machine, start its desktop, and run the agent. `agent/agent.ts` runs inside the InstaBox machine. `functions/recorder.ts` runs as a Neon Function, and it's the only code that holds the database and storage credentials.

<Steps>

## Clone the repository

Clone the example repository and install its dependencies:

```bash
git clone https://github.com/rishi-raj-jain/instabox-computer-use-agent
cd instabox-computer-use-agent
npm install
```

The run script and the recorder use these packages:

- `@insforge/instabox-sdk` to create the machine, start the desktop, and run the agent
- `aws4fetch` to sign Object Storage requests and presign screenshot URLs
- `pg` to query Postgres, and `@neon/functions` for `attachDatabasePool`

Copy the environment variable file, then link the directory to your Neon project:

```bash
cp .env.example .env.local
neon link
```

## Create the database schema

Run the repository's `schema.sql` on the linked branch with [`neon psql`](/docs/cli/psql):

```bash
neon psql -- -f schema.sql
```

It creates two tables. `runs` has one row for each agent run, with the task, the model, and how the run ended. `steps` has one row for each step, with the Object Storage key of the screenshot, the model reply, and the action as JSONB.

## Configure the environment variables

In `.env.local`, set your InstaBox API key, which `scripts/run.ts` uses to create the machine, and a random token that the agent sends to the recorder:

```bash filename=".env.local"
INSTABOX_API_KEY=ibk_your_api_key
RECORDER_TOKEN=your_recorder_token
MODEL=claude-haiku-5-5
```

Create the token with `openssl rand -hex 32`. `MODEL` picks a vision model from the AI Gateway [catalog](/docs/ai-gateway/overview#available-models). In our test, `claude-haiku-5-5` finished the example task in 4 steps, while `gpt-5-mini` missed its click targets and stopped at `MAX_STEPS`.

## Deploy the recorder

The repository's [`neon.ts`](#configure-neon) declares the `recorder` function, the `agent-screenshots` bucket, and AI Gateway, so one command creates all three:

```bash
neon deploy --env .env.local
```

When the deploy finishes, it prints the function URL, such as `https://br-cold-darkness-bdy0ajb2-recorder.compute.c-8.us-east-2.aws.neon.tech/`, and pulls `NEON_AI_GATEWAY_TOKEN`, `NEON_AI_GATEWAY_BASE_URL`, `NEON_BRANCH_ID`, and `NEON_FUNCTION_HOST_SUFFIX` into `.env.local`. You'll use those values in the next step.

Before you go on, check that the function refuses a request that has no token:

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://<function-host>/
```

```text
401
```

## Save the proxy Secrets in InstaBox

Next, save the AI Gateway token and the recorder token as InstaBox proxy Secrets. Each Secret names the one host that may receive it, so the proxy adds the token only to requests for that host. Saving a Secret needs a signed-in owner or admin of the workspace, so sign in with the CLI first:

```bash
instabox login
```

Then load the values from `.env.local` and save both Secrets, each scoped to its own host:

```bash
set -a; . ./.env.local; set +a
printf %s "$NEON_AI_GATEWAY_TOKEN" | instabox secrets set NEON_AI_GATEWAY_TOKEN \
  --host "${NEON_AI_GATEWAY_BASE_URL#https://}"
printf %s "$RECORDER_TOKEN" | instabox secrets set RECORDER_TOKEN \
  --host "${NEON_BRANCH_ID}-recorder${NEON_FUNCTION_HOST_SUFFIX}"
```

## Run the agent

Now start a run and give the agent a task:

```bash
npm start -- "Search Wikipedia for PostgreSQL and tell me the year of its first release."
```

The script creates an `agent-browser` machine with the two Secrets, starts its desktop, opens `https://en.wikipedia.org`, and runs the agent in the machine. When the agent finishes, the script prints its output and deletes the machine.

The script first prints a view-only link to the desktop, so you can watch the agent work. Each step then prints the action that the model chose:

```text
Machine m_agrebuhsvnvaysqqa3vf7kcqni is running
Watch the desktop: https://...
RUN_ID=7a9104af-5419-4d2f-9855-0b5e07ed9c87
step 1: {"type":"click","x":722,"y":148}
step 2: {"type":"type","text":"PostgreSQL"}
step 3: {"type":"click","x":137,"y":179}
step 4: {"type":"done","answer":"PostgreSQL's first release was in 1996 (8 July 1996, per the Wikipedia infobox)."}
Replay: https://br-cold-darkness-bdy0ajb2-recorder.compute.c-8.us-east-2.aws.neon.tech/runs/7a9104af-5419-4d2f-9855-0b5e07ed9c87
Deleted machine m_agrebuhsvnvaysqqa3vf7kcqni
```

The agent clicked the Wikipedia search box, typed `PostgreSQL`, opened the article, and read the release date from the infobox. Here's the screenshot from step 4:

![The InstaBox desktop at step 4: the PostgreSQL article on Wikipedia in Chromium, with the release date in the infobox](/docs/guides/instabox-computer-use-agent-desktop.png)

## Open the replay page

Open the replay URL that the script printed, `https://<function-host>/runs/<run-id>`. When the browser asks for a user name and password, enter any user name and use `RECORDER_TOKEN` as the password. To find other runs, open the function's root URL, which lists the last 50.

For each step, the page shows the screenshot that the model saw, the action it chose, and its full reply:

![The replay page of the run: the task, the model and the answer, then step 1 with its screenshot and the click action](/docs/guides/instabox-computer-use-agent-replay.png)

The same steps are in Postgres, so you can query them like any other table:

```bash
neon psql -- -c "SELECT step, action FROM steps ORDER BY created_at DESC LIMIT 4"
```

```text
 step |                                                     action
------+----------------------------------------------------------------------------------------------------------------
    4 | {"type": "done", "answer": "PostgreSQL's first release was in 1996 (8 July 1996, per the Wikipedia infobox)."}
    3 | {"x": 137, "y": 179, "type": "click"}
    2 | {"text": "PostgreSQL", "type": "type"}
    1 | {"x": 722, "y": 148, "type": "click"}
```

The screenshots are in the bucket, with one folder for each run:

```bash
neon buckets object list agent-screenshots --recursive
```

If a run stops early, check its `status` and `answer` in the `runs` table, because a run that fails records the error as its answer. For example, a project without AI Gateway credits records `AI Gateway returned 403` with `credits_required`.

</Steps>

## Review the agent code

This section explains the main parts of the agent and the recorder.

### Agent loop

<InlineSvg src="/docs/guides/instabox-computer-use-agent-loop.svg" title="Each step, the agent takes a screenshot with scrot, sends it with the task and the earlier actions to the model, records the screenshot, the model reply, and the action, and then runs the action with xdotool. The loop ends when the model answers done, or after MAX_STEPS steps." />

Each pass of the loop takes a screenshot, asks the model for one action, records the step, and then runs the action. It stops when the model answers `done`, or after `MAX_STEPS` steps, which is 20 by default:

```ts filename="agent/agent.ts" collapse={17-21}
const history: string[] = [];
try {
  for (let step = 1; step <= MAX_STEPS; step++) {
    const png = screenshot();
    const { reply, action } = await nextAction(png, history);
    await record(`/runs/${run.id}/steps`, { step, screenshot: png, reply, action });
    console.log(`step ${step}: ${JSON.stringify(action)}`);
    if (action.type === 'done') {
      await record(`/runs/${run.id}/finish`, { status: 'done', answer: action.answer });
      process.exit(0);
    }
    act(action);
    history.push(`${step}. ${JSON.stringify(action)}`);
    // Give the page time to react before the next screenshot.
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  await record(`/runs/${run.id}/finish`, { status: 'max_steps' });
} catch (error) {
  await record(`/runs/${run.id}/finish`, { status: 'error', answer: String(error) });
  throw error;
}
```

The model gets only the current screenshot, with the earlier actions as text, so each request has one image.

Some models put the action at the top level of the JSON instead of under `action`, so the agent accepts both. Any other reply becomes a `wait`, so the step is still recorded and the model tries again on the next screenshot:

```ts filename="agent/agent.ts"
function parseAction(reply: string): Action {
  try {
    const json = JSON.parse(reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1));
    const action = json.action ?? json;
    if (typeof action?.type === 'string') return action;
  } catch {}
  return { type: 'wait' };
}
```

### Desktop input

The InstaBox desktop runs on X display `:1`. The SDK's `sbx.desktop.screenshot()` and `sbx.desktop.click()` run `scrot` and `xdotool` over the exec API. The agent runs in the machine, so it calls those tools directly:

```ts filename="agent/agent.ts" collapse={11-17}
function desktop(args: string[]): void {
  execFileSync('xdotool', args, { env: { ...env, DISPLAY: ':1' } });
}

function screenshot(): string {
  execFileSync('scrot', ['-o', '/tmp/agent-step.png'], { env: { ...env, DISPLAY: ':1' } });
  return readFileSync('/tmp/agent-step.png').toString('base64');
}

function act(action: Action): void {
  if (action.type === 'click') desktop(['mousemove', String(action.x), String(action.y), 'click', '1']);
  if (action.type === 'double_click') {
    desktop(['mousemove', String(action.x), String(action.y), 'click', '--repeat', '2', '1']);
  }
  if (action.type === 'type') desktop(['type', '--delay', '20', '--', action.text]);
  if (action.type === 'press') desktop(['key', action.keys]);
  if (action.type === 'scroll') desktop(['click', '--repeat', '3', action.direction === 'up' ? '4' : '5']);
}
```

Because `execFileSync` passes the arguments without a shell, text from the model, such as the text to type, can't run as a shell command.

### Proxy Secrets

<InlineSvg src="/docs/guides/instabox-computer-use-agent-secrets.svg" title="The agent in the InstaBox machine sends the placeholder ibsec_... in the Authorization header. The InstaBox outbound proxy replaces it with the token, but only for the host that the Secret allows: the AI Gateway host for NEON_AI_GATEWAY_TOKEN and the recorder host for RECORDER_TOKEN. A request to any other host keeps the placeholder." />

The agent reads `NEON_AI_GATEWAY_TOKEN` and `RECORDER_TOKEN` from its environment and sends them as bearer tokens. Inside the machine, both are placeholders that start with `ibsec_`, and the InstaBox outbound proxy replaces a placeholder only in requests to the host that its Secret allows.

Because the SDK has no option for selecting Secrets yet, `scripts/run.ts` selects them over the InstaBox HTTP API and then waits until the proxy and the machine both report `applied`:

```ts filename="scripts/run.ts"
// The SDK has no Secret selection yet, so select the proxy Secrets over the HTTP API.
const select = await fetch(`${api}/machines/${sbx.sandboxId}/secrets`, {
  method: 'PATCH',
  headers,
  body: JSON.stringify({ secrets: ['NEON_AI_GATEWAY_TOKEN', 'RECORDER_TOKEN'] }),
});
if (!select.ok) throw new Error(`Selecting Secrets returned ${select.status}: ${await select.text()}`);
```

### Step recording

<InlineSvg src="/docs/guides/instabox-computer-use-agent-storage.svg" title="For each step, the recorder writes the PNG to the agent-screenshots bucket under <run id>/<step>.png and inserts a row in the steps table with the same key, the model reply, and the action as JSONB. The replay page reads the rows, presigns each key for 15 minutes, and shows the screenshots next to the actions." />

The recorder uploads each screenshot to the bucket first, and then stores the step in Postgres with the screenshot's key. Because of the `ON CONFLICT` clause, a retried request with the same step number doesn't add a second row:

```ts filename="functions/recorder.ts" collapse={7-11}
// POST /runs/:id/steps stores the screenshot in Object Storage and the step in Postgres.
if (request.method === 'POST' && parts[0] === 'runs' && parts[2] === 'steps') {
  const runId = parts[1];
  const { step, screenshot, reply, action } = await request.json();
  const key = `${runId}/${String(step).padStart(3, '0')}.png`;
  const upload = await s3.fetch(objectUrl(key), {
    method: 'PUT',
    body: Buffer.from(screenshot, 'base64'),
    headers: { 'Content-Type': 'image/png' },
  });
  if (!upload.ok) return Response.json({ error: `Object Storage PUT returned ${upload.status}` }, { status: 502 });
  await pool.query(
    `INSERT INTO steps (run_id, step, screenshot_key, reply, action) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (run_id, step) DO NOTHING`,
    [runId, step, key, reply, action]
  );
  return Response.json({ key });
}
```

### Replay page

The bucket is private, so the replay page signs a GET URL for each screenshot that works for 15 minutes:

```ts filename="functions/recorder.ts"
// A presigned GET URL lets the browser load one screenshot for 15 minutes, with no credentials.
async function presign(key: string): Promise<string> {
  const url = new URL(objectUrl(key));
  url.searchParams.set('X-Amz-Expires', '900');
  const signed = await s3.sign(url.toString(), { method: 'GET', aws: { signQuery: true } });
  return signed.url;
}
```

One token protects every route: the agent sends it as a bearer token, and your browser sends it as the Basic auth password when you open the page:

```ts filename="functions/recorder.ts"
// The agent sends the token as a bearer token. A browser sends it as the Basic auth password.
function authorized(request: Request): boolean {
  const token = process.env.RECORDER_TOKEN!;
  const header = request.headers.get('authorization') ?? '';
  if (header.startsWith('Bearer ')) return same(header.slice(7), token);
  if (header.startsWith('Basic ')) {
    const decoded = Buffer.from(header.slice(6), 'base64').toString();
    return same(decoded.slice(decoded.indexOf(':') + 1), token);
  }
  return false;
}
```

### Configure Neon

`neon.ts` declares the recorder function, the `agent-screenshots` bucket, and AI Gateway. When you deploy, Neon creates them and injects `DATABASE_URL` and the bucket credentials into the function, so you don't copy any credentials by hand:

```ts filename="neon.ts" collapse={1-2}
import { defineConfig } from '@neon/config/v1';

export default defineConfig({
  aiGateway: true,
  buckets: {
    'agent-screenshots': {},
  },
  functions: {
    recorder: {
      name: 'Agent recorder',
      source: './functions/recorder.ts',
      env: {
        RECORDER_TOKEN: { value: process.env.RECORDER_TOKEN, required: true },
      },
    },
  },
});
```

## Production considerations

- **Untrusted pages:** Any page that the agent opens can contain instructions meant for the model. Proxy Secrets keep the tokens out of the machine, but code in the machine can still use a placeholder against its allowed host. So keep each Secret's hosts narrow, and stop the run before any action that changes data outside the machine.
- **Replay access:** Anyone who has `RECORDER_TOKEN` can read every run. When several people need access, put the replay page behind your app's sign-in, such as [Managed Better Auth](/docs/auth/overview), so each person signs in with their own account.
- **Cost:** Each step sends one screenshot to the model, so the number of steps sets the cost of a run. To cap it, lower `MAX_STEPS` or pick a smaller model with image input.
- **Retention:** The screenshots stay in the bucket and the steps stay in Postgres until you delete them. To clean up old runs, delete them on a schedule with a [schedule trigger](/docs/compute/functions/triggers/schedule).

<NeedHelp/>
