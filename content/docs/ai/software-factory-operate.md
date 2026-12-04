---
title: Operate a software factory
subtitle: Extend, inspect, restart, and roll back requests, measure the factory, and test a new orchestrator version
summary: >-
  Day-to-day operations for a software factory on Neon: pause the factory,
  extend a request branch's expiration, inspect a failed attempt on its side
  branch, restart a build from production, roll production back to a snapshot,
  measure throughput and per-request token usage with the events table and the
  branch consumption API, and replay past requests against a new orchestrator
  version on a branch of the Lakebase Postgres ledger.
enableTableOfContents: true
updatedOn: '2026-12-04T16:42:08.276Z'
---

This page covers running a software factory after you [build it](/docs/ai/software-factory-build): handling a single request by hand, rolling back production, measuring the factory, and testing changes to the orchestrator. The commands use the [Neon CLI](/docs/cli). Add `--project-id <app-project-id>` to each command that works on a request's branch.

## Pause the factory

Pull the kill switch to stop the factory from posting messages, starting agents, or merging pull requests. Requests keep their state, and the factory picks up where it left off when you resume it.

```bash shouldWrap filename="Terminal"
curl -X POST "https://<branch-id>-intake.<function-host-suffix>/control" \
  -H "Authorization: Bearer $INTAKE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"paused": true}'
```

Send `{"paused": false}` to resume. To stop one request instead, reply `stop` in its thread. The factory deletes the request's branches and revokes its AI Gateway credential.

## Extend a long-running request

A request's branch expires 7 days after it's created. Extend it for a request that's still waiting on a review:

```bash filename="Terminal"
neon branches set-expiration work/req-42 --expires-at 2026-12-20T00:00:00Z
```

A restore resets the expiration, measured again from the restore time, so extend the branch again after a restore if you need to. A branch that has child branches, such as a side branch kept by a restore, can't have an expiration.

## Inspect a failed attempt

When a build step fails, the factory restores the request's branch to its checkpoint and keeps the failed state on a side branch named `<request-id>-before-restore-<n>`. To look at what the agent left behind, add a compute to the side branch and connect to it:

```bash filename="Terminal"
neon branches add-compute req-42-before-restore-1
neon connection-string req-42-before-restore-1
```

The side branch is the parent of the request's branch, so leave it in place until the request closes. The factory deletes it after the request's branch.

## Restart a build from production

To throw away everything a request has done and start its build again from current production, restore the request's branch from production:

```bash filename="Terminal"
neon branches restore work/req-42 production --preserve-under-name req-42-before-restart
```

After a restore to the branch's own checkpoint, the side branch becomes the branch's parent. Don't use reset from parent on that branch: it would reset to the side branch, not to production. Restoring from production by name, as above, always starts from production. The preserved branch from a restart isn't the request branch's parent, so delete it when you're done with it:

```bash filename="Terminal"
neon branches delete req-42-before-restart
```

## Roll production back to a snapshot

Before a migration ships, the factory takes a [snapshot](/docs/ai/ai-database-versioning) of production. A forward fix is almost always the better choice, because restoring a snapshot discards every write to production since the snapshot was taken. If you do need it:

```bash filename="Terminal"
neon snapshots list
neon snapshots restore <snapshot-id> --target-branch production --finalize
```

Without `--finalize`, the restore creates a branch you can check first, and `neon snapshots finalize` swaps it in. See [Database versioning](/docs/ai/ai-database-versioning). A finalized snapshot restore keeps production's hostname, protected status, and default status, but production gets a new branch ID. The previous branch is renamed `production (old)`, keeps every write since the snapshot, and is no longer protected.

Because production is protected, the restored branch also gets **new passwords for every Postgres role**, including the owner and the `planner` role. Every stored connection string for production stops working until you update it, including your app's. To roll back safely:

1. [Pause the factory](#pause-the-factory), so no request branches from the old production.
2. Restore the snapshot.
3. Get the owner's new connection string with `neon connection-string production`, and update it everywhere your app and deploy pipeline store it.
4. Set a new password for the `planner` role with `ALTER ROLE planner WITH PASSWORD '...'`, and update `PLANNER_DATABASE_URL`.
5. Update `APP_PRODUCTION_BRANCH_ID` in the orchestrator's env file to the new branch ID, and run `neon deploy`. Until you do, the orchestrator creates request branches from `production (old)`.
6. Delete `production (old)` once you've recovered anything you need from it, or [protect](/docs/guides/protected-branches) it. It holds production data without production's protection.
7. Resume the factory.

## Measure the factory

The `events` table holds each request's whole history, so it tells you how long work takes and where it gets stuck. Start with the time from request to pull request:

```sql
WITH firsts AS (
  SELECT work_item,
         min(at) FILTER (WHERE kind = 'request_received') AS requested_at,
         min(at) FILTER (WHERE kind = 'pr_opened') AS pr_at
  FROM events
  GROUP BY work_item
)
SELECT percentile_cont(0.5) WITHIN GROUP (
         ORDER BY extract(epoch FROM pr_at - requested_at) / 3600
       ) AS median_hours_to_pr
FROM firsts
WHERE pr_at IS NOT NULL
  AND requested_at > now() - interval '7 days';
```

The same table answers the other questions worth tracking:

- **How many requests ship?** Count `closed` against `stopped`.
- **How often does a person step in?** Count `feedback` events.
- **How often do agents fail?** Count `agent_failed` and `restored`.
- **What did a request use?** Sum the `usage` in its events, which is what the token budget checks.

### Reconcile model usage with Neon

The [branch consumption API](/docs/guides/consumption-metrics#branch-metrics) reports each branch's AI Gateway tokens within minutes, and still returns them after the factory deletes the branch. It needs an organization API key, so run it from a reporting job, not from the orchestrator:

```bash shouldWrap filename="Terminal"
curl "https://console.neon.tech/api/v2/consumption_history/v2/branches?project_ids=<app-project-id>&org_id=<org-id>&branch_ids=<branch-id>&from=2026-12-01T00:00:00Z&to=2026-12-02T00:00:00Z&granularity=hourly&metrics=ai_gateway_input_tokens,ai_gateway_output_tokens,ai_gateway_cached_input_tokens" \
  -H "Authorization: Bearer $NEON_API_KEY"
```

The counts are summed across models and don't include cost. To turn them into cost, combine them with the models each request recorded in `events`, and the rates on [Plans](/docs/introduction/plans#ai-gateway). The same endpoint reports `compute_unit_seconds` for each request branch.

## Test a new orchestrator version on a branch

Because the ledger is in Postgres, you can branch the orchestrator project and run a new version against last week's requests, then compare its decisions with the ones in `events`.

A branch inherits the deployed functions with their environment variables, including `NEON_API_KEY`, so a branched orchestrator could create real branches in the app project. Inherited triggers start disabled, which gives you time to remove the key first:

1. Create the branch:

   ```bash filename="Terminal"
   neon branches create --name replay --project-id <orchestrator-project-id>
   ```

2. Redeploy the branch with `APP_NEON_API_KEY` unset, and with adapters that don't post to real threads or start real sandboxes. Because the key is declared with `required: 'default-branch'`, the deploy succeeds without it, and the default `onUndefined: 'unset'` removes the inherited value:

   ```bash filename="Terminal"
   neon deploy --branch replay --env .env.replay
   ```

3. Enable the branch's sweep trigger with [`neon triggers enable`](/docs/cli/triggers), and compare the new `events` rows with the originals.

Delete the branch when you're done.

## Tear down a factory

1. Pause the factory, and stop or close every open request so their branches are deleted.
2. Delete the orchestrator project. This removes its functions, trigger, bucket, and ledger.
3. Revoke the project-scoped API key with `neon api-keys revoke <key-id> --org-id <org-id>`.
4. Drop the `planner` role from production.

Request branches and snapshots you missed expire on their own.

<NeedHelp/>
