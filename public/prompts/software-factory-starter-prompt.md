Set up the skeleton of a software factory (an agent pipeline that turns requests into PRs) in this repo, using Neon.
Docs: https://neon.com/docs/guides/branch-expiration.md
Restore: https://neon.com/docs/postgres/backup-restore/branch-restore.md
Schema diff: https://neon.com/docs/guides/schema-diff.md

1. Orchestrator database. Create a Neon project for the orchestrator, separate from the app. Add a migration with two tables: work_items (id, request, stage, branch_id, checkpoint_at, attempts, waiting_on, claimed_until, created_at, updated_at) and an append-only events table (work_item, kind, body jsonb, at). Stages: intake, plan, build, verify, ship, measure, done, stopped.
2. Orchestrator. Write a tick() function that takes a Postgres advisory lock (so ticks take turns and the caps hold) and, in the same transaction, claims one work item with UPDATE ... WHERE id = (SELECT ... FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *, enforces configurable caps in code (active items, attempts per stage), records every decision in events with its inputs, and calls a stub startAgentSession(item, step). Each claim counts an attempt, and items that run out of attempts move to stopped. Skip items with waiting_on set. Set it when posting a plan or opening a PR, and clear it when a person replies.
3. Neon helpers, using the Neon API with NEON_API_KEY and NEON_PROJECT_ID from the environment: createWorkBranch (a branch named work/<requestId> with a read_write compute and expires_at 7 days out), restoreToCheckpoint (restore the branch to its own history with preserve_under_name set), schemaDiff (call compare_schema against production and return the diff), and closeWorkItem (delete the work branch, then the side branches its restores left behind).
4. Never print connection strings or tokens, and never put them in prompts or logs. Pass them to sandboxes as environment variables only. A sandbox gets its work branch's connection string and nothing else; the Neon API key stays in the orchestrator.
5. Add a README section that describes the stages and the caps.

Don't touch the production branch, and stop if it isn't a protected branch. Ask me for the app's project ID and its production branch name before you create anything.
