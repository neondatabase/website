/**
 * Snapshot-based promotion workflow from:
 * https://neon.com/blog/promoting-postgres-changes-safely-production
 *
 * Usage (from `scripts/` after `npm run build`):
 *   npm run promote-safe -- <subcommand>
 *   node dist/scripts/promote-safe-production.js <subcommand>
 */
import "dotenv/config";
import {
  getProductionBranchId,
  neonClient,
  productionIdError,
} from "./utils.js";

const [, , sub] = process.argv;
const devBranchId = process.env.NEON_DEV_BRANCH_ID?.trim();

function usage(): void {
  console.error(`Usage: npm run promote-safe -- <bootstrap-dev|promote|refresh-dev|rollback-prod>

See https://neon.com/blog/promoting-postgres-changes-safely-production
`);
}

if (!sub) {
  usage();
  process.exit(1);
}

async function production() {
  const apiKey = process.env.NEON_API_KEY?.trim();
  const projectId = process.env.NEON_PROJECT_ID;
  if (!projectId) {
    console.error("Set NEON_PROJECT_ID.");
    process.exit(1);
  }
  const neon = apiKey ? neonClient(apiKey) : undefined;
  const prodOverride = process.env.NEON_PROD_BRANCH_ID?.trim();
  const prodId =
    prodOverride || (neon && (await getProductionBranchId(neon, projectId)));
  if ((sub === "promote" || sub === "refresh-dev") && devBranchId === prodId) {
    console.error(
      "NEON_DEV_BRANCH_ID points to production. Run npm run promote-safe -- bootstrap-dev to create a separate dev branch. Replace the old bootstrap ID with newDevBranchId.",
    );
    process.exit(1);
  }
  if (!neon || !prodId) {
    console.error("Set NEON_API_KEY.");
    process.exit(1);
  }
  if (devBranchId && prodOverride && devBranchId !== prodOverride) {
    const dev = await neon.branches.get({ projectId, branchId: devBranchId });
    const error = productionIdError(dev, prodOverride);
    if (error) {
      console.error(error);
      process.exit(1);
    }
  }
  return { neon, projectId, prodId };
}

const runId = Date.now();

if (sub === "bootstrap-dev") {
  const newName = process.env.NEON_BOOTSTRAP_DEV_BRANCH_NAME?.trim() || "dev";
  const { neon, projectId, prodId } = await production();
  console.error(
    `[bootstrap-dev] Snapshot production branch, restore as new branch "${newName}"...`,
  );
  const snapshot = await neon.snapshots.create({
    projectId,
    branchId: prodId,
    name:
      process.env.NEON_SNAPSHOT_BOOTSTRAP_NAME?.trim() ??
      `bootstrap-from-prod-${runId}`,
  });
  const branch = await neon.snapshots.restore({
    projectId,
    snapshotId: snapshot.id,
    finalize: false,
    name: newName,
  });
  console.log(
    JSON.stringify(
      {
        phase: "bootstrap-dev",
        prodBranchId: prodId,
        snapshotFromProdId: snapshot.id,
        newDevBranchId: branch.id,
        newDevBranchName: newName,
        note: "Point dev workloads at newDevBranchId; cleanup orphaned branches in Console if needed.",
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

if (sub === "promote") {
  if (!devBranchId) {
    console.error(
      "Set NEON_DEV_BRANCH_ID (branch whose state you promote to production).",
    );
    process.exit(1);
  }
  const { neon, projectId, prodId } = await production();
  const preName =
    process.env.NEON_SNAPSHOT_PRE_PROMOTION_NAME?.trim() ??
    `prod_snap_${runId}_pre_promotion`;
  const candName =
    process.env.NEON_SNAPSHOT_DEV_CANDIDATE_NAME?.trim() ??
    `dev_snap_${runId}_candidate`;

  console.error("[promote] 1/3 Snapshot prod (rollback point)...");
  const rollback = await neon.snapshots.create({
    projectId,
    branchId: prodId,
    name: preName,
  });

  console.error("[promote] 2/3 Snapshot dev (candidate to publish)...");
  const candidate = await neon.snapshots.create({
    projectId,
    branchId: devBranchId,
    name: candName,
  });

  console.error(
    "[promote] 3/3 Restore dev snapshot onto prod (finalize); brief connection drop on prod...",
  );
  const restored = await neon.snapshots.restore({
    projectId,
    snapshotId: candidate.id,
    targetBranchId: prodId,
    finalize: true,
    name:
      process.env.NEON_RESTORE_BACKUP_BRANCH_NAME ?? `before_promote_${runId}`,
  });

  console.log(
    JSON.stringify(
      {
        phase: "promote",
        prodBranchIdBeforeNote: prodId,
        restoredBranchId: restored.id,
        rollbackSnapshotId: rollback.id,
        promotedSnapshotId: candidate.id,
        warning:
          "Production now contains the dev snapshot. Verify it before deleting the previous production branch.",
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

if (sub === "refresh-dev") {
  if (!devBranchId) {
    console.error(
      "Set NEON_DEV_BRANCH_ID (branch to refresh from current prod).",
    );
    process.exit(1);
  }
  const { neon, projectId, prodId } = await production();
  const snapName =
    process.env.NEON_SNAPSHOT_REFRESH_NAME?.trim() ??
    `prod_snap_${runId}_refresh_dev`;

  console.error("[refresh-dev] 1/2 Snapshot prod...");
  const prodSnap = await neon.snapshots.create({
    projectId,
    branchId: prodId,
    name: snapName,
  });

  console.error("[refresh-dev] 2/2 Restore prod snapshot onto dev...");
  const restored = await neon.snapshots.restore({
    projectId,
    snapshotId: prodSnap.id,
    targetBranchId: devBranchId,
    finalize: true,
    name:
      process.env.NEON_RESTORE_BACKUP_BRANCH_NAME ??
      `before_refresh_dev_${runId}`,
  });

  console.log(
    JSON.stringify(
      {
        phase: "refresh-dev",
        prodBranchId: prodId,
        devBranchId,
        restoredBranchId: restored.id,
        prodSnapshotId: prodSnap.id,
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

if (sub === "rollback-prod") {
  const snap = process.env.NEON_SNAPSHOT_ID?.trim();
  if (!snap) {
    console.error(
      "Set NEON_SNAPSHOT_ID (e.g. pre-promotion rollback snapshot id).",
    );
    process.exit(1);
  }
  const { neon, projectId, prodId } = await production();

  console.error("[rollback-prod] Restore snapshot onto prod...");
  const restored = await neon.snapshots.restore({
    projectId,
    snapshotId: snap,
    targetBranchId: prodId,
    finalize: true,
    name:
      process.env.NEON_RESTORE_BACKUP_BRANCH_NAME ?? `before_rollback_${runId}`,
  });

  console.log(
    JSON.stringify(
      {
        phase: "rollback-prod",
        prodBranchId: prodId,
        restoredBranchId: restored.id,
        restoredFromSnapshotId: snap,
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

console.error(`Unknown subcommand: ${sub}`);
usage();
process.exit(1);
