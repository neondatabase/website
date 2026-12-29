// Curated editorial copy for the overview command index (from the approved
// design handoff): short row descriptions and example commands ONLY.
// Everything enumerable (signatures, option chips, subcommand chips,
// grouping) derives from schema.json so it can never go stale; this file
// is presentation copy a human chose to write.
//
// Examples are simple, curated overview examples by design (user
// decision); a command without curated examples falls back to the CLI's
// own .example() strings from the schema, then to its signature.
//
// Every example here must be a valid invocation: meta.test.js validates
// each one against schema.json, so a CLI change that invalidates an
// example fails the test suite.
const META = {
  login: { desc: 'Browser OAuth; stores credentials locally.', examples: ['neon login'] },
  init: {
    desc: 'Set up this directory for Neon: agent tooling, a linked project, and optionally neon.ts.',
    examples: ['npx neon@latest init'],
  },
  link: {
    desc: 'Bind the directory to a project; writes .neon and pulls env.',
    examples: ['neon link', 'neon link --org-id org-abc --project-id polished-snowflake-1234'],
  },
  checkout: {
    desc: 'Pin a branch in .neon; auto-pulls its env vars.',
    examples: ['neon checkout feat/auth'],
  },
  git: {
    desc: 'Sync the checked-out Neon branch to your git branch on checkout (Preview).',
    examples: ['neon git install', 'neon git status'],
  },
  env: {
    desc: "Write the branch's DATABASE_URL + Neon vars to .env or .env.local.",
    examples: ['neon env pull'],
  },
  'set-context': {
    desc: 'Write org/project/branch context to .neon.',
    examples: ['neon set-context --project-id polished-snowflake-1234'],
  },
  open: {
    desc: 'Open the linked project in the Neon Console in your browser.',
    examples: ['neon open'],
  },
  me: {
    desc: 'Show the authenticated user, organization, or Claimable project.',
    examples: ['neon me'],
  },
  ask: {
    desc: 'Ask the Neon assistant a question from the terminal.',
    examples: ['neon ask "How do schema-only branches work?"'],
  },
  docs: {
    desc: 'Search neon.com docs, guides, and more from the terminal.',
    examples: ['neon docs "reset a branch"'],
  },
  mcp: {
    desc: 'Install the Neon MCP server into your coding agents.',
    examples: ['neon mcp', 'neon mcp -y'],
  },
  skills: {
    desc: 'Install, update, and check Neon agent skills in your coding agents.',
    examples: ['neon skills', 'neon skills update -y', 'neon skills status'],
  },
  plugins: {
    desc: 'Install the Neon plugin (skills plus MCP) into your coding agents.',
    examples: ['neon plugins', 'neon plugins -y', 'neon plugins --global'],
  },
  claim: {
    desc: 'Create and claim a temporary project without an account.',
    examples: ['neon claim create --env-pull', 'neon claim accept'],
  },
  completion: { desc: 'Generate a shell completion script.' },
  feedback: {
    desc: 'Send feedback about the CLI to the Neon team; no login required.',
    examples: ['neon feedback --message "The branch docs were unclear"'],
  },
  projects: { desc: 'Manage projects.', examples: ['neon projects list'] },
  branches: {
    desc: 'Create, diff, reset, restore, and manage branches.',
    examples: [
      'neon branches create --name feat/auth --parent main',
      'neon branches restore main ^self@2024-05-06T10:00:00Z --preserve-under-name backup',
      'neon branches schema-diff production development',
    ],
  },
  postgres: {
    desc: 'Manage computes, databases, and roles, and connect, in one group (alias pg).',
    examples: [
      'neon postgres computes list',
      'neon postgres computes update ep-cool-king-123456 --cu 0.25-2',
    ],
  },
  databases: {
    desc: 'Manage databases on a branch.',
    examples: ['neon databases create --name analytics'],
  },
  roles: {
    desc: 'Manage Postgres roles, scoped access, and passwords.',
    examples: [
      'neon roles create --name app_user',
      'neon roles create --name reporting --access read_only',
      'neon roles reset-password app_user',
    ],
  },
  operations: {
    desc: 'Inspect async operations.',
    examples: ['neon operations list', 'neon operations get <operation-id>'],
  },
  'connection-string': {
    desc: 'Print a connection URI for a branch/role/db.',
    examples: ['neon connection-string main', 'neon connection-string main --pooled --prisma'],
  },
  psql: {
    desc: 'Open a SQL session (embedded psql fallback built in).',
    examples: ['neon psql main -- -c "SELECT 1"'],
  },
  config: {
    desc: 'Drive a branch from a neon.ts policy.',
    examples: ['neon config apply'],
  },
  deploy: {
    desc: 'Alias for config apply; reconciles the policy.',
    examples: ['neon deploy'],
  },
  status: {
    desc: "Show the branch's live Neon state (alias of config status).",
    examples: ['neon status'],
  },
  dev: {
    desc: 'Run Neon Functions locally with hot reload + branch env.',
    examples: ['neon dev'],
  },
  functions: {
    desc: 'Create, deploy, and manage Neon Functions on a branch.',
    examples: [
      'neon functions add hello --template basic',
      'neon functions deploy api --src ./api.ts',
    ],
  },
  triggers: {
    desc: 'Invoke a Neon Function on a cron schedule or when an object is created.',
    examples: ["neon triggers create --function-slug api --name nightly --cron '0 6 * * *'"],
  },
  credentials: {
    desc: 'Issue and manage scoped credentials on a branch.',
    examples: ['neon credentials create --scope storage:read'],
  },
  buckets: {
    desc: 'Branch-scoped object storage and its objects.',
    examples: ['neon buckets create my-assets'],
  },
  'data-api': {
    desc: 'Manage the Neon Data API for a database.',
    examples: ['neon data-api create'],
  },
  'neon-auth': {
    desc: 'Manage Neon Auth on a branch.',
    examples: ['neon neon-auth enable'],
  },
  realtime: {
    desc: 'Manage Neon Realtime and subscribe to live queries.',
    examples: [
      'neon realtime enable --allowed-origin https://app.example.com',
      'neon realtime subscribe "SELECT * FROM items"',
    ],
  },
  orgs: {
    desc: 'List organizations, and manage members, invitations, and the spending limit.',
    examples: ['neon orgs list', 'neon orgs members list', 'neon orgs spending-limit set 500'],
  },
  'ip-allow': {
    desc: 'Manage the project IP allowlist.',
    examples: ['neon ip-allow add 203.0.113.0/24'],
  },
  vpc: {
    desc: 'Manage VPC endpoints and project restrictions.',
    examples: ['neon vpc endpoint list'],
  },
};

export default META;
