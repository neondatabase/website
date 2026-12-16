// Content sources: realtime.md and the client feedback supplied on November 20, 2026.
export const realtimePageContent = {
  hero: {
    label: 'Realtime for Lakebase Postgres',
    title: 'Live SQL queries, inside Postgres',
    titleLines: ['Live SQL queries,', 'inside Postgres'],
    description:
      'Your coding agent can make every app reactive by default: ask it to subscribe to any SQL query and the result will stay up to date as your data changes.',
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
    command: 'neon bootstrap my-app --template realtime-react',
    items: [
      {
        id: 'enable',
        title: 'Enable',
        description:
          'Enable Realtime for a branch with <code>neon realtime enable</code>, or use the Console or the Neon MCP server.',
      },
      {
        id: 'try',
        title: 'Try a live query',
        description:
          'Run <code>neon realtime subscribe "SELECT * FROM items"</code>. Add a row in another terminal to see the result update.',
      },
      {
        id: 'wire',
        title: 'Wire your app',
        description:
          'Run <code>neon skills -s <span class="whitespace-nowrap">neon-realtime</span></code>. Define and seal backend queries; bind with <code>useLiveQuery</code>.',
      },
      {
        id: 'preview',
        title: 'Preview',
        description:
          'A child branch inherits Realtime, so your agent can preview and test live queries against its own copy of the data.',
      },
    ],
  },
  reactive: {
    label: 'Live state',
    title: 'Your app becomes reactive',
    highlightedTitle: 'Type-safe, end-to-end reactivity for your apps and agents.',
    stack: [
      'Next.js',
      'TanStack DB',
      'Mastra',
      'Drizzle',
      'TanStack Start',
      'Kysely',
      'Managed Better Auth',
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
        '<p>Any read-only, deterministic SQL query, including joins, aggregates, window functions, and subqueries. Functions must be deterministic, so <code>now()</code> and <code>gen_random_uuid()</code> aren&#x27;t supported.</p>',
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
        '<p>Install the Realtime skill with <code>neon skills -s neon-realtime</code> or connect the Neon MCP server. The agent can enable Realtime with <code>neon realtime enable</code>, test a live query with <code>neon realtime subscribe</code>, and wire the app with the TypeScript SDK.</p>',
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
        '<p>No. You enable it per branch from the CLI, the Console, the MCP server, or <code>neon.ts</code>.</p>',
    },
    {
      question: 'I use Electric. What does this mean for me?',
      answer:
        '<p>Neon Realtime is built by the team behind Electric. Live SQL queries replace shapes, and <code>realtimeCollectionOptions()</code> replaces <code>electricCollectionOptions()</code> in TanStack DB.</p>',
    },
  ],
};
