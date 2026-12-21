---
name: test-ai-gateway-recipes
description: End-to-end test and update all code examples in content/docs/ai-gateway/recipes/ using a throwaway Neon project. Use when testing AI Gateway recipes against current SDK versions, checking for deprecated libraries or models, or fixing broken recipe snippets.
---

# Test and update AI Gateway recipes

Verify every runnable code snippet across the Neon AI Gateway recipes against a real, throwaway Neon project and live AI Gateway, catch broken or deprecated APIs/packages/models, update affected docs, and re-verify fixes.

## Scope and arguments

- **Default (no arguments):** Dynamically discover every `.md` file in `content/docs/ai-gateway/recipes/`.
- **Targeted run:** Pass one or more recipe slugs or file paths (for example, `tool-calling image-generation` or `content/docs/ai-gateway/recipes/evals.md`).
- **Report-only mode:** If the user passes `--report-only` (or asks not to edit files), run all checks and print the report without modifying docs. Otherwise, auto-update broken or deprecated snippets and re-test them.

## Hard rules

1. **Keep the repository clean.** Put all temp files, `.env`, `node_modules`, `.venv`, extracted snippets, and test fixtures in `/tmp/ai-gw-recipes-<timestamp>`. Never write temporary artifacts or secrets inside the git working tree.
2. **Always clean up.** Delete the throwaway Neon project and temp directory in Step 6 even if preflight fails, a recipe errors out, or the user interrupts.
3. **Never hardcode local machine paths.** Derive paths from the repository root (`pwd`) and `$WORKDIR`.
4. **Never commit or push.** Leave verified doc edits in the working tree for review.

---

## Step 1: Preflight, extract code blocks, and create fixtures

1. Verify required tools are available: `node`, `npm`, `python3`, `curl`, `jq` (plus `psql` for recipes with SQL blocks, and `uv` if installed for faster Python virtual environments).
2. Check Neon access: prefer the `neon` CLI (`neon me`). If the CLI is missing or unauthenticated, fall back to Neon MCP tools (`create_project`, `get_ai_gateway`, `create_credential`, `get_connection_string`, `create_storage_bucket`, `delete_project`). If neither is authenticated, stop and tell the user how to authenticate (`neon auth`).
3. Create an isolated workspace and extract all blocks and fixtures:

```bash
WORKDIR="/tmp/ai-gw-recipes-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$WORKDIR"

node .claude/skills/test-ai-gateway-recipes/scripts/extract-blocks.mjs \
  --out "$WORKDIR" <optional recipe slugs or paths>

python3 .claude/skills/test-ai-gateway-recipes/scripts/create-fixtures.py "$WORKDIR"
```

Read `$WORKDIR/manifest.json` to get the exact list of recipes, blocks, line numbers, tab labels, install packages, required env vars, and model IDs. If any in-scope recipe expects a local input file that `create-fixtures.py` did not create, generate a minimal valid fixture in `$WORKDIR` on demand.

---

## Step 2: Provision a throwaway Neon project

Create a throwaway project in an AI Gateway-supported region (`aws-us-east-2` by default; `aws-us-east-1`, `aws-eu-central-1`, and `aws-ap-southeast-1` also work).

### Using Neon CLI (preferred)

```bash
PROJECT_ID=$(neon projects create \
  --name "tmp-ai-gw-recipes-$(date +%s)" \
  --region-id aws-us-east-2 \
  --output json | jq -r '.project.id')

neon env pull \
  --project-id "$PROJECT_ID" \
  --service ai-gateway \
  --service postgres \
  --file "$WORKDIR/.env"
```

If any in-scope recipe uses Neon Object Storage (for example, references `neon buckets create` or storage env vars in `manifest.json`), create the bucket the recipe expects and append storage credentials:

```bash
neon buckets create <bucket-name> --project-id "$PROJECT_ID"
neon env pull \
  --project-id "$PROJECT_ID" \
  --service storage \
  --file "$WORKDIR/.env.storage"
cat "$WORKDIR/.env.storage" >> "$WORKDIR/.env"
```

### Using Neon MCP (fallback)

If `neon` CLI is unavailable, call `create_project` (region `aws-us-east-2`), `get_ai_gateway`, `create_credential` (scope `ai_gateway:invoke`), and `get_connection_string`, and write `NEON_AI_GATEWAY_BASE_URL`, `NEON_AI_GATEWAY_TOKEN`, and `DATABASE_URL` into `$WORKDIR/.env`. If any in-scope recipe uses Object Storage, also call `create_storage_bucket` and add the storage env vars.

### Gateway preflight check

Before running the full suite, confirm the throwaway credential and account prepaid credits work:

```bash
(
  set -a
  source "$WORKDIR/.env"
  set +a
  curl -fsS "$NEON_AI_GATEWAY_BASE_URL/v1/models" \
    -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" | jq -e '.data | length > 0' >/dev/null
  curl -sS --fail-with-body "$NEON_AI_GATEWAY_BASE_URL/v1/chat/completions" \
    -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"model":"gpt-5-4-mini","messages":[{"role":"user","content":"Reply OK"}],"max_tokens":64}' \
    | jq -e '.choices[0]' >/dev/null
)
```

If this fails (for example, `403` because the org lacks AI Gateway credits), **immediately jump to Step 6 cleanup** and report the exact error.

---

## Step 3: Install dependencies and audit packages and models

1. **Node workspace (`$WORKDIR`):**
   - Write `$WORKDIR/package.json` with `{"name":"ai-gw-recipe-test","private":true,"type":"module"}`.
   - Deduplicate `npmPackages` from `$WORKDIR/manifest.json` (if the same package appears both unpinned and pinned to a specific major version, keep the pinned spec first and note the inconsistency across recipes as a finding).
   - Install with `npm --prefix "$WORKDIR" install <packages...> tsx typescript @types/node`. Capture any `npm warn deprecated` lines or peer dependency conflicts.
2. **Python workspace (`$WORKDIR/.venv`):**
   - Create a fresh venv (`uv venv "$WORKDIR/.venv"` or `python3 -m venv "$WORKDIR/.venv"`).
   - Install `pipPackages` from `$WORKDIR/manifest.json` plus `python-dotenv` (`uv pip install --python "$WORKDIR/.venv/bin/python" ...` or `"$WORKDIR/.venv/bin/pip" install ...`).
3. **Audit versions and deprecation drift:**
   - Record installed versions of every Node and Python SDK.
   - Check npm (`npm view <pkg> version`) and PyPI for newer major releases beyond any pinned versions in the recipes. If a newer major exists, note it in the report and check whether the recipe's install spec or API should be upgraded.
   - Fetch `https://neon.com/models.json` and cross-check every model ID in `manifest.json` (and against `$NEON_AI_GATEWAY_BASE_URL/v1/models`). Flag any model ID that is missing or no longer `released: true`.

---

## Step 4: Execute and verify every code block

Process recipes sequentially (or with low concurrency of at most 2) to stay within AI Gateway account TPM limits. Always run commands from `$WORKDIR` with `.env` exported (`set -a; source "$WORKDIR/.env"; set +a`).

If a live gateway call returns transient `429` or `502`/`503`, wait briefly (5-15 seconds) and retry once before treating it as a failure.

### How to test each block kind (from `manifest.json`)

- **`install`**: Confirm every package imported by the recipe's TypeScript and Python blocks is present in that recipe's Setup install commands. Flag missing packages or inconsistent version pins across recipes.
- **`sql`**: Isolate each SQL-using recipe on its own throwaway branch so table, function, and role names never collide:
  ```bash
  neon branches create --project-id "$PROJECT_ID" --name "test-$SLUG" --parent main
  neon env pull --project-id "$PROJECT_ID" --branch "test-$SLUG" \
    --service ai-gateway --service postgres --file "$WORKDIR/.env.$SLUG"
  ```
  Run schema and seed SQL files in page order with `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f <file>.sql`. Run reporting/cleanup SQL blocks after the recipe's code inserts rows.
- **`runnable-ts`**:
  1. Type-check:
     ```bash
     "$WORKDIR/node_modules/.bin/tsc" --noEmit \
       --target es2022 --module esnext --moduleResolution bundler \
       --types node --skipLibCheck --esModuleInterop "<file>.ts"
     ```
  2. Execute with deprecation tracing:
     ```bash
     NODE_OPTIONS="--trace-deprecation" "$WORKDIR/node_modules/.bin/tsx" "<file>.ts"
     ```
  3. Treat non-zero exit codes, TypeScript errors, deprecation warnings, or empty/invalid responses as findings.
- **`runnable-py`**:
  1. Syntax-check: `"$WORKDIR/.venv/bin/python" -m py_compile "<file>.py"`.
  2. Execute with warnings enabled:
     ```bash
     "$WORKDIR/.venv/bin/python" -W default "<file>.py"
     ```
  3. Treat non-zero exit codes, `DeprecationWarning`/`FutureWarning` from SDK calls, or invalid outputs as findings.
- **`curl`**: Run with `bash -euo pipefail "<file>.sh"`. Ensure HTTP responses are 2xx and contain valid expected output (watch for `curl` commands without `-f`/`--fail-with-body` that print a `4xx`/`5xx` JSON error while exiting 0).
- **`promptfoo-yaml`**: Copy the extracted YAML to `$WORKDIR/promptfooconfig.yaml` and run `npx --yes promptfoo eval -c "$WORKDIR/promptfooconfig.yaml"` with `.env` loaded.
- **`cli`**: Execute safe CLI snippets against `$PROJECT_ID` (such as `neon branches create` or `neon env pull`). Skip destructive or placeholder-only commands.
- **`fragment` / `static-json` / `env-template`**:
  - Validate JSON blocks with `jq empty <file>.json`.
  - Syntax-check standalone TypeScript/Python helper snippets.
  - Record illustrative snippets that rely on fake domains (such as `https://example.com/photo.jpg`) as `static-check`.

### Handling multi-step recipes

Read each recipe's prose and block sequence to wire up multi-step dependencies dynamically instead:

- **Run blocks in page order:** Earlier blocks often produce files, database state, or branches that later blocks consume.
- **Materialize shared helpers:** When a block imports a local module or calls helpers/constants defined earlier in the same recipe, write the helper module or combine the earlier definitions with the snippet in `$WORKDIR` before executing it.
- **Order SQL around app code:** Run schema, seed, and function DDL before application snippets; run reporting, search, or cleanup SQL after the snippets have written data.
- **Provide recipe-specific env vars:** Export any additional variables a recipe expects (for example, `PROJECT_ID`, branch names, or recipe-local `.env.*` files) before running its blocks.

---

## Step 5: Diagnose failures, update recipes, and re-verify

Skip editing if `--report-only` was requested; otherwise, for every failed check, deprecation warning, missing dependency, or retired model ID:

1. **Inspect the authoritative source before editing.** Check the installed library's `.d.ts` files or Python source in `$WORKDIR/node_modules` / `$WORKDIR/.venv`, live `https://neon.com/models.json`, or upstream SDK docs. Never guess replacement APIs.
2. **Distinguish doc bugs from harness issues.** If a failure was caused by the test harness (wrong working directory, missing fixture, transient 5xx), fix the harness and re-run without modifying the doc.
3. **Apply minimal, surgical edits to the recipe `.md` file:**
   - Update broken or deprecated code to the current idiomatic API.
   - Keep sibling tabs in `<CodeTabs>` consistent where appropriate.
   - Update Setup install commands if a package was missing, renamed, or bumped.
   - Update version-specific prose notes if the underlying SDK behavior changed (for example, a workaround for an older SDK version that is no longer needed).
   - Follow `content/docs/community/style-guide.md` (plain active voice, sentence-case headings, no em dashes, fake example data only, `postgresql://`).
4. **Re-test every updated block.** Re-extract the modified recipe into `$WORKDIR` and re-run type-checking and live execution against the throwaway Neon project to confirm every updated snippet passes with zero errors and zero deprecation warnings.
5. **Verify repository cleanliness.** Run `git status --short` and confirm only intended `.md` files under `content/docs/ai-gateway/` are modified (no stray fixtures, `.env`, or temp scripts in the repo).

---

## Step 6: Mandatory cleanup and final report

Always run cleanup, even if earlier steps failed:

```bash
neon projects delete "$PROJECT_ID"
rm -rf "$WORKDIR"
```

(If the project was created via Neon MCP, call `delete_project` with `projectId: PROJECT_ID` instead.) Confirm deletion succeeded. If deletion fails for any reason, highlight `$PROJECT_ID` prominently in the report so the user can remove it.

Present a concise report containing:

1. **Run summary:** Node/Python versions, installed SDK versions, any newer major SDK releases available on npm/PyPI, and model catalog audit results.
2. **Per-recipe table:**

   | Recipe | Runnable tested | Passed | Updated & re-verified | Static/Skipped | Failed |
   | ------ | --------------- | ------ | --------------------- | -------------- | ------ |

3. **Updates applied:** For each modified file, list the section/line range, root cause (error, deprecation, or model change), what changed, and re-test confirmation.
4. **Remaining failures or follow-ups** (if any): Distinguish upstream/gateway bugs from code issues.
5. **Cleanup confirmation:** Throwaway Neon project ID deleted and `$WORKDIR` removed.
