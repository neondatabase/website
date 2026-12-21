Connect my application to Lakebase Postgres on Neon using the Encore Cloud SDK v2.

- Read https://neon.com/prompts/agent-setup.md, https://neon.com/docs/guides/encore.md and https://encore.dev/docs/frameworks.
- Inspect the project first. For an empty directory, follow the TypeScript and Express walkthrough. For an existing app, preserve the framework, routes, authentication, database client and unrelated infrastructure. Don't replace a configured client or attach a second migration runner without asking. If my app uses a different language, ask before adapting this TypeScript guide.
- Use `encore app init` only if there's no encore.app.json. For the new example, use the service and gateway manifests from the guide, @encore.dev/sdk and the hello database migration. Use the CLI to set hello.ApiToken locally. Never print a key, token or connection string or commit local secrets.
- Run locally with `encore run`. Test an unauthorized request and an authenticated insert and read through the local gateway. Use disposable sample data. Local Postgres and Neon are separate.
- Ask before signing in, choosing or creating a project or branch, changing a schema on Neon, linking an app, creating an environment, deploying, pushing a commit or incurring costs. Explain that importing a branch affects its existing data. Prefer an isolated branch for tests.
- If I choose the Encore Platform, have me enter my Neon API key in App Settings > Integrations > Neon. If I choose self-hosting, use the generated runtime configuration and keep credentials out of the image.
- After an approved deployment, verify the returned row on the selected Neon branch and show the Postgres version from the deployed API. If only local checks ran, report that the Neon connection still needs verification.
