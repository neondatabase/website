// Content sources: realtime.md and the client feedback supplied on November 20, 2026.
const realtimePageContent = {
  slug: 'realtime',
  updatedOn: '2026-12-21',
  hero: {
    label: 'Realtime for Lakebase Postgres',
    title: 'Live SQL queries, inside Postgres',
    titleLines: ['Live SQL queries,', 'inside Postgres'],
    description:
      'Neon Realtime turns any SQL query into a live query inside Lakebase Postgres. Ask your coding agent to subscribe to a query, and the result stays up to date as your data changes, joins and aggregates included.',
    primaryAction: {
      label: 'Start building',
      linkKey: 'signup',
    },
    secondaryAction: {
      label: 'Read the docs',
      linkKey: 'realtime',
    },
  },
  intro:
    'Most realtime systems tell you that a row changed in a table, and your app has to work out what that means for the screen.',
  introHighlight: 'With Neon Realtime, the query result itself stays live.',
  query: {
    title: 'Your apps always stay live and in sync',
    description:
      'Subscribe to the exact query your screen shows. Results stay correct as data changes, including joins, aggregates, window functions, and subqueries.',
    code: 'SELECT c.id, c.name, count(m.id) AS unread\n  FROM memberships mb\n  JOIN channels c ON c.id = mb.channel_id\n  LEFT JOIN messages m\n    ON m.channel_id = c.id AND m.created_at > mb.last_read_at\n WHERE mb.user_id = $1\n GROUP BY c.id, c.name',
  },
  benefits: [
    {
      title: 'Built into your Neon backend',
      description:
        'No separate service to deploy or sync. Realtime runs inside Lakebase Postgres, branching and scaling to zero with Managed Better Auth, Functions, Object Storage, and AI Gateway.',
    },
    {
      title: 'Realtime your agent gets right',
      description:
        'Your agent writes plain SQL, enables Realtime, and tests live queries from the terminal. No extra realtime service to configure.',
    },
    {
      title: 'Works with your stack',
      description:
        'Write live queries in your existing raw SQL, Drizzle, or Kysely code. Keep the stack and query tools you already use.',
    },
  ],
  queryBenefitsV2: {
    title: 'Subscribe to any SQL query and the result stays live as your data changes.',
    highlightedTitle:
      'It all runs inside Lakebase Postgres, so there’s no separate realtime service to run or keep in sync.',
    items: [
      {
        id: 'live-query',
        label: 'Live queries',
        title: 'Joins and aggregates stay live',
        description:
          'Any read-only, deterministic query works, including joins, aggregates, window functions, and subqueries. The result updates on its own, so there’s no refetch logic to write.',
      },
      {
        id: 'agent-ready',
        label: 'Your agent',
        title: 'Your agent gets it right',
        description:
          'Live queries are plain SQL, the kind of code your agent already writes well. It can enable Realtime and test a live query from the terminal in two commands.',
        commands: 'neon realtime enable\nneon realtime subscribe "SELECT * FROM items"',
      },
      {
        id: 'neon-backend',
        label: 'Your stack',
        title: 'Works with your stack',
        description:
          'Write live queries in the raw SQL, Drizzle, or Kysely code you already have. Realtime branches and scales to zero with the rest of your Neon backend.',
      },
    ],
  },
  setup: {
    title: 'Ask your coding agent to add Realtime',
    description:
      'Chat, notifications, shared boards, and task lists are all better live, but agents rarely build them that way because realtime usually means running a separate service.',
    prompt: {
      src: 'public/prompts/realtime-landing.md',
      title: 'Copy this prompt into your coding agent',
      description:
        'It works in Claude Code, Cursor, Codex, and other coding agents. Your agent links a Neon project, turns on Realtime, adds a live query, and proves it works with a real change.',
    },
    quickstart: {
      label: 'Prefer to set it up yourself? Follow the quickstart',
      url: '/docs/realtime/quickstart',
    },
    stepsTitle: 'What your agent does',
    items: [
      {
        id: 'link',
        title: 'Link a project',
        description:
          'Runs <code>neon init</code> with Postgres and Realtime in a supported region, and installs Neon’s agent tooling.',
      },
      {
        id: 'enable',
        title: 'Turn on Realtime',
        description:
          'Runs <code>neon deploy</code> to enable Realtime and write the database URL and Realtime secret to <code>.env.local</code>.',
      },
      {
        id: 'wire',
        title: 'Add a live query',
        description:
          'Follows the <code class="whitespace-nowrap">neon-realtime</code> skill: seals a query on the server and subscribes to it with the Realtime SDK.',
      },
      {
        id: 'prove',
        title: 'Prove it works',
        description:
          'Inserts a row and shows the subscriber receiving it. Child branches inherit Realtime, so previews get live queries too.',
      },
    ],
  },
  reactive: {
    label: 'Live state',
    title: 'Your app becomes reactive',
    highlightedTitle: 'Type-safe, end-to-end reactivity for your apps and agents.',
    stack: [
      { label: 'Next.js', url: '/docs/realtime/examples/nextjs' },
      { label: 'TanStack DB', url: '/docs/realtime/guides/reactivity#tanstack-db' },
      { label: 'Mastra', url: '/docs/realtime/examples/mastra' },
      { label: 'Drizzle', url: '/docs/realtime/examples/drizzle' },
      { label: 'TanStack Start', url: '/docs/realtime/examples/tanstack' },
      { label: 'Kysely', url: '/docs/realtime/examples/kysely' },
      { label: 'Managed Better Auth', url: '/docs/realtime/guides/queries#authorization' },
    ],
    items: [
      {
        title: 'useLiveQuery',
        description:
          'Render on the server, then stream updates to React state or TanStack DB collections. Type-safe SDK for browsers, servers, and agents.',
        compactDescription:
          'SSR first, then live React state or TanStack DB. Type-safe SDK for browsers, servers, and agents.',
      },
      {
        title: 'Instant local writes',
        description:
          'Writes appear instantly. The matching Postgres transaction confirms them on the live stream.',
      },
    ],
  },
  postgres: {
    title: 'Backed by the',
    highlightedTitle: 'Lakebase architecture.',
    titleAfterHighlight: 'Separate storage and compute let live queries branch and',
    titleEnding: 'scale to zero.',
    caption: 'Your data and live queries, on one Postgres foundation.',
    secondaryCaption: 'Keep your schema, SQL, ORM, auth, and client state, with',
    captionEnding: 'live updates.',
    items: [
      {
        title: 'Your primary stays fast',
        description:
          'Live queries use a replica. Clients use the API, keeping work off your primary.',
      },
      {
        title: 'Cut the cost of polling',
        description:
          'Work only when writes change results, reducing polling load and compute costs.',
      },
      {
        title: 'Branches and scales to zero',
        description:
          'Child branches inherit Realtime. Idle users stay subscribed; new queries wake compute.',
      },
    ],
  },
  backendServices: {
    title: 'Built as a Neon primitive.',
    highlightedTitle:
      'Live queries run on Lakebase Postgres, alongside auth, Functions, Object Storage, and AI Gateway.',
  },
  collections: [
    {
      id: 'realtime-blog',
      label: 'From the blog',
      title: 'Realtime on the Neon blog.',
      description: 'The launch, and patterns for streaming live data to apps and agents.',
      layout: 'covers',
      items: [
        {
          type: 'Blog post',
          title: 'Neon now has realtime',
          description:
            'Any SQL query can now be a live query. Subscribe to it and the result stays up to date as your data changes, with no polling or refetch logic.',
          url: '/blog/neon-now-has-realtime',
          date: '2026-10-15',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/neon-now-has-realtime/neon-realtime.jpg',
        },
        {
          type: 'Blog post',
          title: 'Rethinking streaming for agents',
          description:
            'Durable Streams store agent output at a URL so readers can resume after a refresh. Run them on Neon with Postgres, Object Storage, and Realtime.',
          url: '/blog/rethinking-streaming-for-agents',
          date: '2026-12-04',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/rethinking-streaming-for-agents/cover.jpg',
        },
        {
          type: 'Blog post',
          title: 'What’s new with the Neon backend',
          description:
            'A roundup of recent updates across Lakebase Postgres, Managed Better Auth, Functions, Object Storage, AI Gateway, and Realtime.',
          url: '/blog/whats-new-with-the-neon-backend',
          date: '2026-11-10',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/whats-new-with-the-neon-backend/cover.jpg',
        },
      ],
    },
    {
      id: 'realtime-docs',
      label: 'Docs',
      title: 'Learn Realtime.',
      description:
        'Start with the quickstart, then go deeper on live queries, reactivity, and writes.',
      items: [
        {
          type: 'Docs',
          title: 'Quickstart',
          description: 'Enable Realtime, run your first live query, and watch it update.',
          url: '/docs/realtime/quickstart',
        },
        {
          type: 'Docs',
          title: 'How it works',
          description:
            'How the live query engine keeps results in sync without touching your primary.',
          url: '/docs/realtime/how-it-works',
        },
        {
          type: 'Docs',
          title: 'Defining queries',
          description: 'Define and seal the live SQL queries your clients can subscribe to.',
          url: '/docs/realtime/guides/queries',
        },
        {
          type: 'Docs',
          title: 'Client-side reactivity',
          description:
            'Bind live queries to React state, TanStack DB collections, and agent state.',
          url: '/docs/realtime/guides/reactivity',
        },
        {
          type: 'Docs',
          title: 'Optimistic mutations',
          description: 'Show writes instantly, before the server confirms them.',
          url: '/docs/realtime/guides/mutations',
        },
        {
          type: 'Docs',
          title: 'TypeScript SDK',
          description: 'Seal queries, subscribe from clients, and sync with your framework.',
          url: '/docs/realtime/sdks/typescript',
        },
      ],
    },
    {
      id: 'realtime-guides',
      label: 'Examples and guides',
      title: 'Build with your stack.',
      description: 'Example apps, migration guides, and a short video.',
      items: [
        {
          type: 'Examples',
          title: 'Realtime examples',
          description: 'Code examples and demo apps for Next.js, TanStack Start, Mastra, and more.',
          url: '/docs/realtime/examples/overview',
        },
        {
          type: 'Guide',
          title: 'Migrate from Convex',
          description: 'Move a reactive app from Convex to standard Postgres with Neon Realtime.',
          url: '/docs/realtime/migrate-from/convex',
        },
        {
          type: 'Guide',
          title: 'Migrate from Electric',
          description: 'Shapes become live SQL queries, with the team behind Electric.',
          url: '/docs/realtime/migrate-from/electric',
        },
        {
          type: 'Guide',
          title: 'Push database changes to Nhost users',
          description: 'Use Nhost Auth tokens to authorize Neon Realtime queries.',
          url: '/guides/nhost-neon-realtime',
        },
        {
          type: 'Video',
          title: 'Neon Realtime: live SQL queries in Postgres',
          description:
            'The Electric team shows how a subscribed SQL query stays live for every connected user.',
          url: 'https://www.youtube.com/watch?v=DgdKM5SHG8M',
          linkLabel: 'Watch',
        },
      ],
    },
    {
      id: 'realtime-faqs',
      label: 'FAQs',
      title: 'Realtime questions, answered in depth.',
      description:
        'Longer answers to the questions developers ask most about live data on Postgres.',
      items: [
        {
          type: 'FAQ',
          title: 'Subscribe to a Postgres query and get live results',
          description: 'Subscribe once and get the updated result every time a write changes it.',
          url: '/faqs/subscribe-to-postgres-query-live-results',
        },
        {
          type: 'FAQ',
          title: 'A Supabase Realtime alternative with joins and aggregates',
          description: 'How live SQL queries differ from streaming row changes per table.',
          url: '/faqs/supabase-realtime-alternative-live-sql-joins',
        },
        {
          type: 'FAQ',
          title: 'Add realtime to a Postgres app without a separate service',
          description:
            'Keep your schema, ORM, and auth, with no second system to mirror the database.',
          url: '/faqs/add-realtime-to-postgres-app-without-separate-service',
        },
        {
          type: 'FAQ',
          title: 'Build a live dashboard on Postgres without polling',
          description:
            'Subscribe to the dashboard’s aggregate query and get new results only on change.',
          url: '/faqs/live-dashboard-postgres-without-polling',
        },
        {
          type: 'FAQ',
          title: 'Show an AI agent’s progress live in your UI',
          description: 'Store sessions and traces in Postgres, then subscribe with live queries.',
          url: '/faqs/show-ai-agent-progress-live-ui',
        },
        {
          type: 'FAQ',
          title: 'The best backend for chat, presence, and live updates',
          description: 'Live queries for app state, and Functions for custom WebSocket servers.',
          url: '/faqs/best-backend-real-time-chat-presence-live-updates',
        },
        {
          type: 'FAQ',
          title: 'Migrate from Electric to Neon Realtime',
          description:
            'Shapes become live SQL queries and your auth proxy becomes a sealing endpoint.',
          url: '/faqs/migrate-from-electric-sql',
        },
      ],
    },
  ],
  cta: {
    title: 'Start building with Realtime.',
    description: 'Enable Realtime, run your first live query, and build a reactive app.',
    label: 'Get started',
    buttonText: 'Read the docs',
    buttonUrl: '/docs/realtime/quickstart',
  },
  faqItems: [
    {
      question: 'What is Neon Realtime?',
      answer:
        '<p>Neon Realtime makes any SQL query live on Lakebase Postgres. You subscribe to a query, and the result stays up to date as the data changes. It includes a TypeScript SDK with reactive primitives (live queries and optimistic writes) for building reactive apps and agents.</p>',
    },
    {
      question: 'Which queries can be live?',
      answer:
        '<p>Any read-only, deterministic SQL query, including joins, aggregates, window functions, and subqueries. Functions must be deterministic, so <code>now()</code> and <code>gen_random_uuid()</code> aren&#x27;t supported. See <a href="/docs/realtime/guides/queries">Defining queries</a>.</p>',
    },
    {
      question: 'How is Neon Realtime different from Supabase Realtime?',
      answer:
        '<p>Supabase Realtime is a pub/sub system: it pushes messages and row changes to clients, and subscriptions can filter on column values but can&#x27;t join, aggregate, order, or limit. Neon Realtime keeps the result of any read-only SQL query in sync, with joins, aggregates, ordering, and limits included. See <a href="/faqs/supabase-realtime-alternative-live-sql-joins">the full comparison</a>.</p>',
    },
    {
      question: 'How is Neon Realtime different from Convex?',
      answer:
        '<p>Both give you end-to-end reactivity. Neon Realtime runs on standard Postgres with standard web frameworks and build tooling, and it syncs deltas instead of invalidating whole queries, which sends less data over the wire. See <a href="/docs/realtime/migrate-from/convex">Migrate from Convex</a>.</p>',
    },
    {
      question: 'How is this different from listening to table changes?',
      answer:
        '<p>A change event tells you a row changed, and your app works out what to recompute or refetch. Realtime keeps the result of your actual query in sync, with joins and aggregates included.</p>',
    },
    {
      question: 'Does it slow down my database?',
      answer:
        '<p>No. The incremental work runs on a replica, so your primary&#x27;s write latency, throughput, and compute aren&#x27;t affected. Realtime requires logical replication, which adds a small metadata overhead to the write-ahead log (WAL).</p>',
    },
    {
      question: 'Do live queries use database connections?',
      answer:
        '<p>No. Client connections end at the Live SQL API, which talks to the live query engine over a single connection.</p>',
    },
    {
      question: 'Does it work with branching and scale to zero?',
      answer:
        '<p>Yes. Realtime is enabled per branch, and child branches inherit it. Starting a live query wakes the database, and open subscriptions don&#x27;t keep it awake.</p>',
    },
    {
      question: 'Can I use my ORM?',
      answer:
        '<p>Yes. Drizzle and Kysely adapters are built in, and you can use raw SQL or write an adapter for another library.</p>',
    },
    {
      question: 'Why should Realtime be the default for coding agents?',
      answer:
        '<p>Many of the apps an agent builds should update live, like chat, notifications, shared boards, and task progress. Agents usually get CRUD right, but realtime has typically run as a separate service with its own setup and its own permissions, and it has to stay in sync with the database. That&#x27;s where agent-written code tends to break. Realtime runs inside Postgres and uses SQL, so the agent writes the same kind of code it already handles well.</p>',
    },
    {
      question: 'How does my agent set up Realtime?',
      answer:
        '<p>Copy the prompt on this page into Claude Code, Cursor, Codex, or another coding agent. The agent links a Neon project with <code>neon init</code>, turns on Realtime with <code>neon deploy</code>, and follows the <code>neon-realtime</code> skill to add a live query and test it with a real change. You can also install the skill with <code>neon skills -s neon-realtime</code> or connect the Neon MCP server. To do it by hand, follow the <a href="/docs/realtime/quickstart">quickstart</a>.</p>',
    },
    {
      question: 'Can an agent subscribe to live queries?',
      answer:
        '<p>Yes. A browser, a server, and an agent can all subscribe to the same query, so users and background agents work on the same live data.</p>',
    },
    {
      question: 'Is it safe to give an agent a live query?',
      answer:
        '<p>Yes. Your backend defines and seals the query, and the agent can subscribe to it but can&#x27;t change the query or its parameters. It never holds your Realtime secret.</p>',
    },
    {
      question: 'Can my agent test Realtime without touching production?',
      answer:
        '<p>Yes. Child branches inherit Realtime, so an agent working on its own branch gets live queries against its own copy of the data.</p>',
    },
    {
      question: 'How does auth work?',
      answer:
        '<p>You define and seal queries on your backend, where your auth runs, and expose them from an endpoint. The client receives a sealed query that it can&#x27;t change, and it never holds your Realtime secret.</p>',
    },
    {
      question: 'Is Realtime enabled by default?',
      answer:
        '<p>No. You enable it per branch from the CLI, the Console, the MCP server, or <code>neon.ts</code>. Child branches of a Realtime-enabled branch have it enabled automatically.</p>',
    },
    {
      question: 'What happens when I enable Realtime?',
      answer:
        '<p>Enabling Realtime turns on logical replication for the whole project. That permanently sets <code>wal_level</code> to <code>logical</code> and restarts every compute in the project, on all branches, so active connections drop and reconnect. Disabling Realtime later doesn&#x27;t turn logical replication off.</p>',
    },
    {
      question: 'How much does Realtime cost?',
      answer:
        '<p>Realtime is in beta and free to use on all Neon plans. Neon doesn&#x27;t charge for the live query engine or the Live SQL API during the beta. Your workload still uses database compute, since starting a live query can wake the compute, and outbound data counts as egress. Both are billed according to your plan.</p>',
    },
    {
      question: 'Which regions and Postgres versions support Realtime?',
      answer:
        '<p>During the beta, Realtime is available in <code>aws-us-east-1</code>, <code>aws-us-east-2</code>, <code>aws-eu-central-1</code>, and <code>aws-ap-southeast-1</code>. Your project must run Postgres 18 or 19.</p>',
    },
    {
      question: 'What doesn’t Realtime support yet?',
      answer:
        '<p>During the beta, Realtime doesn&#x27;t support row-level security (a live query on a table with RLS is rejected), projects with IP Allow or Private Networking enabled, or Lakebase Postgres on Databricks. The transport protocol isn&#x27;t stable yet, and the beta makes no performance guarantees. See <a href="/docs/realtime/overview">the Realtime overview</a> for details.</p>',
    },
    {
      question: 'I use Electric. What does this mean for me?',
      answer:
        '<p>Neon Realtime is the successor to Electric, built by the Electric team inside Neon, and it&#x27;s a drop-in replacement for Electric&#x27;s role in your stack. Live SQL queries replace shapes, and <code>realtimeCollectionOptions()</code> replaces <code>electricCollectionOptions()</code> in TanStack DB. See <a href="/docs/realtime/migrate-from/electric">Migrate from Electric</a>.</p>',
    },
  ],
};

module.exports = { realtimePageContent };
