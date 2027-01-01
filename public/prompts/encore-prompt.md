Connect my application to Lakebase Postgres on Neon using the Encore Cloud SDK v2.

- Read https://neon.com/prompts/agent-setup.md and https://neon.com/docs/guides/encore.

- Read Encore's docs at https://encore.dev/docs/frameworks.

- Inspect the project first. For an empty directory, follow the TypeScript and Express walkthrough. For an existing app, preserve the framework, routes, authentication, database client and unrelated infrastructure. Don't replace a configured client or attach a second migration runner without asking. If my app uses a different language, ask before adapting this TypeScript guide.
- Use `encore app init` only if there's no encore.app.json. For the new example, put the gateway in api/encore.gateway.json and the service in hello/encore.service.json. Copy the guide’s tsconfig.json, @encore.dev/sdk code and hello/migrations/1_create_table.up.sql. A gateway cannot be above or below a service directory. Use the CLI to set hello.ApiToken locally. Never print a key, token or connection string or commit local secrets.
- For the new app, run `npm test` and `encore run`. Through the api gateway, expect 401 without a token, 400 on blank text, 201 on insert, and 200 with the same ID and text on read. Use disposable sample data. Local Postgres and Neon are separate.
- Ask before signing in, choosing or creating a project or branch, changing a schema on Neon, linking an app, creating an environment, deploying, pushing a commit or incurring costs. Explain that importing a branch affects its existing data. Prefer an isolated branch for tests.
- If I choose the Encore Platform, have me enter my Neon API key in App Settings > Integrations > Neon. If I choose self-hosting, use the generated runtime configuration and keep credentials out of the image.
- After an approved deployment to neon-test, send a unique test message through the deployed gateway using that environment’s token. Match both the ID and text from the 201 response in the Neon SQL Editor on the new branch and hello database. Report whether exactly one row matched and show the deployed Postgres version. If only local checks ran, report that the Neon connection still needs verification.
