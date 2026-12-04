Build the starting version of a software factory on Neon in this repo: a pipeline that takes requests through plan, build, verify, ship, and measure, and turns each one into a pull request a person reviews. Follow the design in https://neon.com/docs/ai/software-factory-build.md and use the code there as your reference.

1. Install the Neon CLI with `npm install -g neon@latest`, then install the Neon skills with `neon skills -s neon -s neon-postgres -s neon-functions`.
2. Ask me for the app's Neon project ID, its production branch name, and a connection string for a read-only `planner` role on production (the guide's first step shows how to create one). Stop if production isn't a protected branch. Never write to production.
3. Create a separate Neon project for the orchestrator in the same region. Add the ledger migration from the guide: `work_items`, an append-only `events` table, and a `controls` table with a `paused` switch.
4. Write the orchestrator as Neon Functions declared in `neon.ts`:
   - `tick`: takes a transaction-scoped advisory lock, claims one request with `FOR UPDATE SKIP LOCKED`, enforces caps in code (requests running at once, attempts per stage, tokens per request), records every decision in `events`, and runs the request's next step.
   - `intake`: `POST /requests` and `POST /replies` with a shared token, plus the sandbox session API (`/session`, `/heartbeat`, `/report`). Run the tick with `waitUntil` after every write.
   - A schedule trigger on `tick` every 15 minutes, as a sweep for expired leases only.
5. Write the Neon API helpers from the guide with a project-scoped API key for the app project: create a request branch with an expiration and a small compute, restore it to a checkpoint with a preserved side branch, diff its schema against production, snapshot production with an expiration, create and revoke an AI Gateway credential on the branch, and delete the request branch before its side branches.
6. Leave the notifier, agent runner, and code host as stub interfaces that write to `events`, so I can plug in my own chat tool, sandbox, and git host.
7. Never print or log connection strings, API keys, or tokens, and never put them in prompts. The runner's dispatch payload carries only a session token and the intake URL.
8. Deploy with `neon deploy`, send one test request with `curl`, and show me the request's rows in `events` as it moves to `plan_approval`.
