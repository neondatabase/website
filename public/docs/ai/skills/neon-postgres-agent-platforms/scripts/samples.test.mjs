import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { devNull } from "node:os";
import { test } from "node:test";
import { productionIdError } from "./dist/scripts/utils.js";

test("auth-users meta explains Managed Better Auth without credentials", () => {
  const output = execFileSync(
    process.execPath,
    ["dist/scripts/auth-users.js", "meta"],
    {
      encoding: "utf8",
      env: { DOTENV_CONFIG_PATH: devNull },
    },
  );
  const { postgres, rest, envForThisScript } = JSON.parse(output);
  assert.match(postgres.listUsersExampleSql, /FROM neon_auth\.user\b/);
  assert.equal(
    rest.createUser,
    "POST /api/v2/projects/{project_id}/branches/{branch_id}/auth/users",
  );
  assert.ok(envForThisScript.create.includes("NEON_BRANCH_ID"));
  assert.ok(envForThisScript.delete.includes("AUTH_USER_ID"));
});

test("a detaching dev branch can still be the production replacement", () => {
  const prod = "br-production";
  const dev = { restored_as: prod, restore_status: "detaching" };
  assert.match(productionIdError(dev, prod), /detaching.*retry/i);
  assert.match(
    productionIdError({ ...dev, restore_status: "finalized" }, prod),
    /correct or unset NEON_PROD_BRANCH_ID/i,
  );
  assert.equal(
    productionIdError({ ...dev, restore_status: "restored" }, prod),
    undefined,
  );
  assert.equal(productionIdError(dev, "br-other"), undefined);
});

for (const command of ["refresh-dev", "promote"]) {
  test(`${command} refuses production as dev before taking snapshots`, () => {
    const result = spawnSync(
      process.execPath,
      ["dist/scripts/promote-safe-production.js", command],
      {
        encoding: "utf8",
        env: {
          DOTENV_CONFIG_PATH: devNull,
          NEON_PROJECT_ID: "sample",
          NEON_PROD_BRANCH_ID: "br-production",
          NEON_DEV_BRANCH_ID: " br-production ",
        },
      },
    );
    assert.equal(result.status, 1);
    assert.match(
      result.stderr,
      /^NEON_DEV_BRANCH_ID .*production.*bootstrap-dev/,
    );
    assert.equal(result.stdout, "");
  });
}

// The locked SDK can finalize against the source when both options are omitted.
// Check the examples agents copy without executing a destructive restore.
for (const [file, replacements] of [
  ["promote-safe-production.ts", 3],
  ["restore-snapshot.ts", 1],
  ["versioning-flow.ts", 1],
]) {
  test(`${file} makes restore intent explicit and reports the active ID`, () => {
    const source = readFileSync(file, "utf8");
    const calls = [
      ...source.matchAll(/await neon\.snapshots\.restore\(\{([\s\S]*?)\}\);/g),
    ];
    if (file === "promote-safe-production.ts") {
      const [, bootstrap] = calls.shift();
      assert.match(bootstrap, /\bfinalize:\s*false\b/);
    }
    assert.equal(calls.length, replacements);
    for (const [, input] of calls) {
      assert.match(input, /\btargetBranchId\b/);
      assert.match(input, /\bfinalize:\s*true\b/);
    }
    assert.equal(
      source.match(/restoredBranchId:\s*restored\.id\b/g)?.length,
      replacements,
    );
  });
}
