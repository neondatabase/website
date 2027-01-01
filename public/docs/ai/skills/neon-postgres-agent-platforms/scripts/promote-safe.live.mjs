import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { devNull } from "node:os";
import { test } from "node:test";
import { getProductionBranchId, neonClient } from "./dist/scripts/utils.js";

test("both IDs saved by the old bootstrap are unsafe together", async (t) => {
  const { NEON_API_KEY, NEON_ORG_ID } = process.env;
  assert.ok(NEON_API_KEY && NEON_ORG_ID, "Set NEON_API_KEY and NEON_ORG_ID.");
  const neon = neonClient(NEON_API_KEY);
  const { id: projectId } = await neon.projects.create({
    org_id: NEON_ORG_ID,
    name: `smoke-promote-${crypto.randomUUID()}`,
  });
  t.after(async () => {
    await neon.projects.delete({ projectId });
  });

  // The old bootstrap omitted both restore options, finalizing over its source.
  const prodBranchId = await getProductionBranchId(neon, projectId);
  const snapshot = await neon.snapshots.create({
    projectId,
    branchId: prodBranchId,
  });
  const { id: newDevBranchId } = await neon.snapshots.restore({
    projectId,
    snapshotId: snapshot.id,
    name: "dev",
  });
  assert.notEqual(newDevBranchId, prodBranchId);
  const active = await neon.branches.getDefault({ projectId });
  assert.equal(active.id, newDevBranchId);
  assert.ok(["finalized", "detaching"].includes(active.restore_status));
  assert.equal(active.restored_as, prodBranchId);
  const rollback = await neon.snapshots.create({
    projectId,
    branchId: active.id,
  });

  async function ids() {
    const branches = await neon.branches.list({ projectId }).all();
    const snapshots = await neon.snapshots.list({ projectId });
    return {
      production: branches.find((b) => b.default)?.id,
      branches: branches.map((b) => b.id).sort(),
      snapshots: snapshots.map((s) => s.id).sort(),
    };
  }

  function run(command, prodId, devId) {
    return spawnSync(
      process.execPath,
      ["dist/scripts/promote-safe-production.js", command],
      {
        encoding: "utf8",
        env: {
          DOTENV_CONFIG_PATH: devNull,
          NEON_API_KEY,
          NEON_PROJECT_ID: projectId,
          NEON_PROD_BRANCH_ID: prodId,
          NEON_DEV_BRANCH_ID: devId,
          NEON_SNAPSHOT_ID: rollback.id,
          NEON_BOOTSTRAP_DEV_BRANCH_NAME: "new-dev",
        },
      },
    );
  }

  const before = await ids();
  for (const command of [
    "refresh-dev",
    "promote",
    "bootstrap-dev",
    "rollback-prod",
  ]) {
    const result = run(command, prodBranchId, newDevBranchId);
    assert.deepEqual(await ids(), before, command);
    assert.equal(result.status, 1);
    assert.match(
      result.stderr,
      /correct or unset NEON_PROD_BRANCH_ID.*bootstrap-dev|detaching.*retry/i,
    );
    assert.equal(result.stdout, "");
    t.diagnostic(
      `${command}: refused stale IDs; branch and snapshot IDs unchanged`,
    );
  }

  const corrected = run("bootstrap-dev", active.id, newDevBranchId);
  assert.equal(corrected.status, 0, corrected.stderr);
  const temporaryDev = JSON.parse(corrected.stdout).newDevBranchId;
  assert.notEqual(temporaryDev, active.id);
  assert.equal((await ids()).production, active.id);
  // Leave a root branch slot for the refresh after rollback.
  await neon.branches.delete({ projectId, branchId: temporaryDev });
  t.diagnostic("bootstrap-dev: corrected production ID; old dev ID still set");

  // The rejected rollback must leave the snapshot available for finalization.
  const retry = run("rollback-prod", active.id, newDevBranchId);
  assert.equal(retry.status, 0, retry.stderr);
  const { restoredBranchId } = JSON.parse(retry.stdout);
  assert.notEqual(restoredBranchId, active.id);
  assert.equal((await ids()).production, restoredBranchId);
  t.diagnostic(
    "rollback-prod: reused the snapshot on the corrected production branch",
  );

  const bootstrap = run("bootstrap-dev", restoredBranchId);
  assert.equal(bootstrap.status, 0, bootstrap.stderr);
  const dev = JSON.parse(bootstrap.stdout).newDevBranchId;
  assert.notEqual(dev, restoredBranchId);
  const refresh = run("refresh-dev", restoredBranchId, dev);
  assert.equal(refresh.status, 0, refresh.stderr);
  const refreshed = JSON.parse(refresh.stdout).restoredBranchId;
  const after = await ids();
  assert.ok(after.branches.includes(refreshed));
  assert.notEqual(refreshed, dev);
  assert.equal(after.production, restoredBranchId);
  t.diagnostic(
    "bootstrap-dev and refresh-dev: separate dev branch; production unchanged",
  );
});
