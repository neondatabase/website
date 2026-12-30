---
title: Run tests on Jog against a Neon branch per pull request
subtitle: Give every pull request its own copy of your test data on Jog's GitHub Actions runners, reset it on each push, and delete it when the pull request closes.
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-28T00:00:00.000Z'
updatedOn: '2026-12-28T13:54:16.900Z'
---

To run each pull request's tests on [Jog](https://usejog.com) against a copy of your data, give the pull request its own Neon branch. Jog runs each GitHub Actions job on a fresh Ubuntu machine, so a database you start on the runner comes up empty every time. A Neon [branch](/docs/introduction/branching) is a copy-on-write clone of its parent, created instantly, with its own compute and connection string. Migrations and tests can change anything on it, and the parent stays as it was.

This guide shows how to load your test data into Neon once, give GitHub access to it, and branch it on Jog for every pull request.

## How the workflow uses Neon branches

<InlineSvg src="/docs/guides/jog-neon-branch-per-pull-request-flow.svg" title="On each push to a pull request, the test job on a Jog runner runs the tests on the Neon branch preview/pr-N, which create-branch-action makes from main or reset-branch-action puts back to main's data. When the pull request closes, the cleanup job on a Jog runner deletes the branch." />

Every push to a pull request starts the `test` job on a Jog runner. The job gets the pull request's branch from Neon, creating it from `main` the first time, then runs the migrations and tests against it. When the pull request closes, the `cleanup` job deletes the branch.

## Prerequisites

- A GitHub repository whose migrations and tests read the database from `DATABASE_URL`. This guide runs them with `npm run migrate` and `npm test`.
- Jog on that repository. Add [Jog's GitHub App](https://usejog.com/docs/runners/#before-the-first-job), Jog CI for an organization or Jog Personal for your own account, and load credits.
- A [Neon account](https://console.neon.tech/signup) and the [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest` and signed in with `neon login`.
- The [GitHub CLI](https://cli.github.com), signed in with `gh auth login`.

<Steps>

## Create a Neon project with your test data

Run this in your repository's folder. The `--set-context` flag saves the new project's ID in a `.neon` file, and the next `neon` commands read it from there:

```bash filename="Terminal"
neon projects create --name jog-ci-tests --set-context
```

If your account belongs to more than one organization, add `--org-id` to choose the one that owns the project.

Next, load the data your tests need into the project's default branch, `main`. Use whatever loads it today, such as a seed script or `pg_restore` with a sanitized dump. The `neon connection-string` command prints the branch's connection string:

```bash filename="Terminal"
export DATABASE_URL="$(neon connection-string)"
npm run migrate
npm run seed
```

Every pull request branch starts with this data, so the workflow doesn't load anything.

## Give the workflow access to the project

The workflow needs a Neon API key and the project ID. `neon projects create` saved the ID in the `.neon` file:

```bash filename="Terminal"
cat .neon
```

```json
{
  "projectId": "holy-paper-17266837"
}
```

The first command below creates an API key that can access only this project. It pipes the key into a GitHub Actions secret named `NEON_API_KEY`, so the key never shows in your terminal. The second command stores the project ID as a repository variable. Run both in the repository's folder, where `gh` knows which repository to use, and replace `<project-id>` with yours:

```bash filename="Terminal"
neon api-keys create --name jog-ci --project-id <project-id> -o yaml \
  | awk '/^key:/ {print $2}' | gh secret set NEON_API_KEY
gh variable set NEON_PROJECT_ID --body <project-id>
```

API key names are unique in your account, so pick another name if `jog-ci` is taken. The [Neon GitHub integration](/docs/guides/neon-github-integration) can add the same secret and variable for you.

## Add the workflow

Save this as `.github/workflows/test.yml`. Both jobs run on Jog because `runs-on` is `jog`:

```yaml filename=".github/workflows/test.yml"
name: Test

on:
  pull_request:
    types: [opened, reopened, synchronize, closed]

jobs:
  test:
    if: github.event.action != 'closed'
    runs-on: jog
    steps:
      - uses: actions/checkout@v6
      - run: npm ci
      - uses: neondatabase/create-branch-action@v6
        id: branch
        with:
          project_id: ${{ vars.NEON_PROJECT_ID }}
          branch_name: preview/pr-${{ github.event.number }}
          api_key: ${{ secrets.NEON_API_KEY }}
      - if: steps.branch.outputs.created == 'false'
        uses: neondatabase/reset-branch-action@v1
        with:
          project_id: ${{ vars.NEON_PROJECT_ID }}
          branch: preview/pr-${{ github.event.number }}
          parent: true
          api_key: ${{ secrets.NEON_API_KEY }}
      - run: npm run migrate
        env:
          DATABASE_URL: ${{ steps.branch.outputs.db_url }}
      - run: npm test
        env:
          DATABASE_URL: ${{ steps.branch.outputs.db_url }}

  cleanup:
    if: github.event.action == 'closed'
    runs-on: jog
    steps:
      - uses: neondatabase/delete-branch-action@v3
        with:
          project_id: ${{ vars.NEON_PROJECT_ID }}
          branch: preview/pr-${{ github.event.number }}
          api_key: ${{ secrets.NEON_API_KEY }}
```

The `test` job runs when a pull request opens, reopens, or gets a new commit. The `create-branch-action` step creates `preview/pr-<number>` from the project's default branch and outputs its connection string as `db_url`, which the migrations and tests read as `DATABASE_URL`. To branch from another branch, such as one with masked data, set `parent_branch`.

After the first run, the branch already exists, and `create-branch-action` returns it with whatever the last run wrote to it. Its `created` output is then `false`, and `reset-branch-action` puts the parent's data back before the migrations run.

The `cleanup` job runs when the pull request closes, merged or not, and deletes the branch.

<InlineSvg src="/docs/guides/jog-neon-branch-per-pull-request-lifecycle.svg" title="On a pull request's first run, create-branch-action creates preview/pr-N from main, and the migrations and tests run on it. On each new commit, reset-branch-action puts main's data back first. When the pull request closes, delete-branch-action deletes the branch." />

Commit the workflow to your default branch.

## Open a pull request

Open a pull request with a change to the app, such as a new migration. The `test` job starts on a Jog runner, and in its **Set up job** step the runner name starts with `jog-`. List the project's branches to see the one the job created:

```bash filename="Terminal"
neon branches list
```

```text
Name            ID                          Current State  Created At
preview/pr-1    br-lingering-dust-bfrw1a5t  ready          2026-12-28T09:16:16Z
[default] main  br-billowing-king-bfdj20r0  ready          2026-12-28T09:12:55Z
```

Push another commit to the pull request. This time the job reuses `preview/pr-1`, and the reset step runs before the migrations.

When you merge or close the pull request, the `cleanup` job deletes the branch, and `neon branches list` shows only `main` again. If the cleanup job doesn't run, for example because someone turned the workflow off, the branch stays. To have Neon delete such branches later, set `expires_at` on `create-branch-action`, as described in [Branch expiration](/docs/guides/branch-expiration).

## Keep production behind IP Allow

<InlineSvg src="/docs/guides/jog-neon-branch-per-pull-request-ip-allow.svg" title="A Jog runner has no fixed IP address. With the allowlist applied to protected branches only, the protected main branch refuses its connections, and the unprotected preview/pr-N branch accepts them." />

If the parent branch is your production database and you use [IP Allow](/docs/introduction/ip-allow), keep the allowlist on production only. Jog runners don't have fixed IP addresses, so a project-wide allowlist would block them. Protect the production branch, and apply the allowlist to protected branches only. Use the project ID from `.neon` and the ID of `main` from `neon branches list`:

```bash filename="Terminal"
neon api /projects/<project-id>/branches/<branch-id> -X PATCH -F branch.protected=true
neon ip-allow add 203.0.113.10 --protected-only
```

The `neon api` call prints the updated branch, with `"protected": true`. Replace `203.0.113.10` with the addresses that should reach production. Pull request branches aren't protected, so Jog runners still connect to them. Branches created from a protected branch get [new role passwords](/docs/guides/protected-branches#new-passwords-generated-for-postgres-roles-on-child-branches), and `create-branch-action` outputs the connection string with the new password.

</Steps>

## Choose between a branch and a service container

A `postgres` [service container](https://docs.github.com/en/actions/tutorials/use-containerized-services/create-postgresql-service-containers) also works on Jog, which caches public container images. It starts empty in every job, so each job runs the migrations and loads the data again. Use a container when the tests create the rows they need. Use a branch when they need data that takes long to load or that you can't generate, such as a masked copy of production.

## Troubleshooting

- `duplicate key value violates unique constraint` on the second push to a pull request means a test inserted the same row on the reused branch. Check that the reset step is in the workflow and that its `if` reads `steps.branch.outputs.created`.
- `This IP address ... is not allowed to connect to this endpoint` means the job connected to a protected branch. Point the job at the pull request's branch.
- `You have exceeded the limit of concurrently active endpoints` means too many pull request branches have active computes at once. Delete branches when pull requests close, as the `cleanup` job does. See [Concurrently active compute limit](/docs/manage/computes#concurrently-active-compute-limit).

## Next steps

- **GitHub Actions:** see Neon's other actions, including schema diffs on pull requests, in [Automate branching with GitHub Actions](/docs/guides/branching-github-actions).
- **Jog:** move more jobs with [Moving from GitHub-hosted runners](https://usejog.com/docs/github/), and check which jobs fit in [Choosing a GitHub Actions runner](https://usejog.com/docs/ci/).

<NeedHelp />
