# Setup commands without prompts

`neon <command> --help` lists every flag. Get IDs with `neon orgs list` and `neon projects list --org-id <org-id>`. If there are several organizations, ask the user which one to use.

## Agent tooling and project in one step

```bash
# Link an existing project
neon init --agent <agent> --org-id <org-id> --project-id <project-id> -y

# Create and link a new project
neon init --agent <agent> --org-id <org-id> --project-name my-app --region-id aws-us-east-2 -y
```

`-y` installs the Neon plugin globally where the agent supports it, and skills plus the MCP server elsewhere. Run the separate steps below instead when some tooling is already installed or a supplied `DATABASE_URL` or `AWS_*` value must stay.

## Separate steps

```bash
neon mcp --agent <agent> -y                      # every project; writes an API key to the agent's user config
neon mcp --oauth --project --agent <agent> -y    # this project only; the user signs in from the agent
neon skills -s <skill-name> --agent <agent> -y
neon link --project-id <project-id> -y
neon link --org-id <org-id> --project-name my-app --region-id aws-us-east-2
```

- **Always pass `--agent` to `neon mcp`.** Without it, `-y` writes to every installed agent.
- **Use `--oauth` with `--project`.** An API key in a project file can end up in git.
- **Pass `--branch <name>` to `neon link`** when the work isn't on the default branch.
- **Without the CLI,** fetch skills from https://neon.com/.well-known/agent-skills.

## Start from a template

```bash
neon bootstrap --list-templates -o json
neon bootstrap my-app --template <template> --agent <agent> -y
```

## What an env pull writes

`neon link` and `neon checkout` pull the branch's variables into the `envFiles` listed in `neon.ts`. Without that list, they write to `.env`, or to `.env.local` if there is no `.env`. To keep those files unchanged, pass `--no-env-pull`, then run `neon env pull --file <path>`.

- **With `neon.ts`,** a pull includes only the services declared there. It names any that the branch doesn't have yet: run `neon deploy --env <file>` to add them.
- **Without `neon.ts`,** `neon env pull` includes the AI Gateway credential on claimed projects. The pulls inside `link` and `checkout` don't.
