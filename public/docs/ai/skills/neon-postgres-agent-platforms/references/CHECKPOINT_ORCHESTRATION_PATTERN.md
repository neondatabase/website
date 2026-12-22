# Restore a generated app

Start with the [compound checkpoint record](COMPOUND_CHECKPOINTS_FOR_AGENT_PLATFORMS.md).
The platform coordinates the app deployment and the Neon calls. Keep its
version records outside the database being restored.

## Save a version

1. Authorize the tenant and resolve the project and active branch from your
   own records. Coordinate writes and deployments so the source revision
   and database state describe the same release.
2. Check snapshot capacity and confirm that the active branch is a root.
   Pass its ID as `branchId` to `await neon.snapshots.create({ projectId, branchId })`
   and wait for readiness. The [snapshot.ts sample](../scripts/snapshot.ts)
   always snapshots the project's default branch.
3. Store the snapshot ID alongside the source revision, deployment and
   secret version references. Expose the checkpoint after all parts succeed.

## Restore a version

Verify the checkpoint belongs to this tenant and project. Resolve the
**current** target branch ID. An earlier restore may have replaced the
branch recorded at checkpoint time.

### Preview only

Call `snapshots.restore` with `finalize: false` and the intended `targetBranchId`.
Wait for readiness, then inspect the new branch with its own connection string.
Leave the active branch and its stored ID unchanged. Remove the preview when
it's no longer needed.

### Replace the active branch

1. Check the checkpoint record. A [snapshot can only be finalized once](https://neon.com/docs/guides/backup-restore.md#one-step-restore).
   Use a different snapshot if this one was already finalized. Confirm the
   target and data loss with the user, pause writes and stage the app revision.
2. If the user approved an existing preview for this target, call
   `branches.finalizeRestore` with the **preview branch ID**. Otherwise, use
   [a one-step restore](../scripts/restore-snapshot.ts) with the explicit
   target and `finalize: true`. Wait for operations to complete. The
   [sample client](../scripts/utils.ts) enables readiness polling.
3. Mark the snapshot finalized and save the preview ID or the one-step
   sample's `restoredBranchId` as the new active ID. The hostname
   stays stable. For a protected target, retrieve fresh connection strings
   because the role passwords change. Resolve the app's secret references
   using the current database credentials.
4. The [restore rolls back Postgres data](https://neon.com/docs/concepts/branch-your-backend#limits-and-caveats),
   including Managed Better Auth data. Object Storage and deployed Functions
   stay at their current versions. Reconcile objects and deploy compatible
   Functions separately, then verify the app before resuming traffic.
   Retain the previous branch until rollback is no longer needed, then
   remove it to avoid extra storage charges.

## Verify the samples

To test both IDs saved by an older `bootstrap-dev`, export `NEON_API_KEY`
and `NEON_ORG_ID` for a test organization. In `scripts/`, run
`npm run build && node --test promote-safe.live.mjs`. The test creates a
disposable project and checks that all four commands refuse the stale pair
without changing branch or snapshot IDs. It then corrects the production ID,
reuses the rollback snapshot, verifies a dev refresh and deletes the project.

Use a disposable project with a default root branch and room for more
root branches and manual snapshots. Set `NEON_PROJECT_ID` and follow the
[sample catalog](MANAGEMENT_API_SAMPLES.md#promotion-and-rollback).

1. Leave `NEON_PROD_BRANCH_ID` unset. Set `NEON_DEV_BRANCH_ID` to the default
   branch ID. Run `npm run promote-safe -- refresh-dev` and
   `npm run promote-safe -- promote`. Both should refuse. Check that
   `npm run branch -- list` and `npm run list-snapshots` show the same IDs
   before and after each command.
2. Run `npm run promote-safe -- bootstrap-dev`.
   Check that production still has its original ID and that `newDevBranchId`
   identifies a separate dev root.
3. Set `NEON_DEV_BRANCH_ID` to that dev ID. Run `npm run promote-safe -- refresh-dev`.
   Compare `npm run branch -- list` with the JSON output. The active dev
   branch should have `restoredBranchId`, distinct from the old `devBranchId`.
   Production should still have the original ID.
4. Remove the disposable project after checking its ID.

See [database versioning](https://neon.com/docs/ai/ai-database-versioning.md)
for the API's restore and cleanup behavior.
