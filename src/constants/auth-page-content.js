const authPageContent = {
  // Bump when this page's copy changes; shown on the page and in its Markdown version.
  updatedOn: '2026-12-29',
  slug: 'auth',
  pageLabel: 'Auth',
  backendServices: {
    title: 'Managed Better Auth works with the rest of the Neon backend:',
    highlightedTitle: 'Lakebase Postgres, Neon Functions, Object Storage, and AI Gateway.',
  },
  faqTitleLines: ['Frequently asked', 'questions'],
  faqItems: [
    {
      question: 'What is Managed Better Auth?',
      answer:
        '<p>Managed Better Auth is a hosted version of Better Auth built into Neon. Neon runs the auth server and manages its tables in your Postgres database. You use the <a href="/docs/auth/about">Better Auth APIs</a> to sign users in and manage sessions.</p>',
      initialState: 'open',
    },
    {
      question: 'How much does Managed Better Auth cost?',
      answer:
        '<p>The Free plan includes up to 60,000 monthly active users (MAU) per project. Launch and Scale each include up to 1 million MAU per project. If you expect more, <a href="/contact-sales">contact Neon</a>. See <a href="/pricing">plans and pricing</a>.</p>',
    },
    {
      question: 'What counts as a monthly active user?',
      answer:
        '<p>Neon counts each user who authenticates at least once during a monthly billing period. A user who signs in every day counts once. Registered users who never sign in during that period don’t count toward the <a href="/docs/auth/about#pricing">MAU limit</a>.</p>',
    },
    {
      question: 'Where does Neon store my users and sessions?',
      answer:
        '<p>Neon stores users, sessions, and OAuth configuration in the <code>neon_auth</code> schema in your database. You can query those tables with SQL. Neon manages <a href="/docs/auth/overview">schema upgrades</a> without changing your application tables.</p>',
    },
    {
      question: 'What happens to auth when I create a preview branch?',
      answer:
        '<p>The branch starts with a copy of the parent’s users, sessions, organizations, and OAuth settings. It gets its own Auth URL. Creating a test user or changing permissions on the <a href="/docs/auth/branching-authentication">preview branch</a> leaves the parent unchanged.</p>',
    },
    {
      question: 'What happens to sessions when I branch?',
      answer:
        '<p>The session records come with the database, but your browser cookie stays on the original domain. Sign in again on the preview. A token issued on one branch isn’t valid on another. See <a href="/docs/auth/branching-authentication#session-management-details">how branch sessions work</a>.</p>',
    },
    {
      question: 'Can I test sign-in in CI without mocking authentication?',
      answer:
        '<p>Yes. Create a branch for the test run and point your app at its Auth URL. Sign up a test user, sign in, and check that protected routes return the right data. The <a href="/docs/auth/about#use-cases">Neon Create Branch GitHub Action</a> can return the branch’s Auth URL.</p>',
    },
    {
      question: 'Which sign-in methods can I offer?',
      answer:
        '<p>Use email and password, magic links, or one-time codes. For <a href="/docs/auth/guides/setup-oauth">social sign-in</a>, choose Google, GitHub, Vercel, Microsoft, Apple, or Discord. Use your own OAuth credentials in production.</p>',
    },
    {
      question: 'Can users sign in with a phone number?',
      answer:
        '<p>Yes, if they already have an account with a verified phone number. The <a href="/docs/auth/guides/plugins/phone-number">Phone Number plugin</a> generates a one-time code that your webhook sends through your SMS provider. New users can’t sign up with a phone number alone.</p>',
    },
    {
      question: 'Can I use my own sign-in forms?',
      answer:
        '<p>Yes. Call the SDK from your own forms or start with <a href="/docs/auth/reference/ui-components">Better Auth UI components</a>. The <a href="/docs/auth/quick-start/nextjs-api-only">Next.js quickstart</a> shows how to build custom sign-up and sign-in forms.</p>',
    },
    {
      question: 'How do I restrict users to their own rows in Postgres?',
      answer:
        '<p>With the Neon Data API, enable <a href="/docs/guides/row-level-security">Row-Level Security</a> on each exposed table. Write policies that compare the signed-in user’s ID from <code>neon_auth.user_id()</code> with the owner ID on each row.</p>',
    },
    {
      question: 'Which Better Auth plugins does Neon support?',
      answer:
        '<p>Supported plugins include Admin, Email OTP, JWT, Magic Link, and Phone Number. Neon supports part of the Organization plugin. Check the <a href="/docs/auth/guides/plugins">plugin list</a> before choosing between managed and self-hosted Better Auth.</p>',
    },
    {
      question: 'Can people use their existing accounts to sign in to my MCP server?',
      answer:
        '<p>Yes. The <a href="/docs/auth/guides/plugins/oauth-provider">OAuth Provider plugin</a> (beta) turns Managed Better Auth into an OAuth 2.1 authorization server. Users sign in with their existing app accounts, and your MCP server verifies the access tokens.</p>',
    },
    {
      question: 'When should I self-host Better Auth instead?',
      answer:
        '<p><a href="/docs/auth/about#when-to-use-managed-better-auth-vs-self-hosting-better-auth">Self-host Better Auth</a> if you need a custom plugin or hook that Neon doesn’t support, or if the auth server must run in your infrastructure. With Managed Better Auth, Neon runs the server and handles upgrades and auth schema migrations.</p>',
    },
    {
      question: 'Where is Managed Better Auth available?',
      answer:
        '<p>Managed Better Auth is available in Neon’s AWS regions. It doesn’t work with Private Networking or on branches covered by IP Allow. If IP Allow only covers protected branches, you can use auth on unprotected branches. See <a href="/docs/auth/about#availability">availability</a>.</p>',
    },
    {
      question: 'What do I need to change before going to production?',
      answer:
        '<p>Add your production domain, turn off localhost access, and configure your email provider and verification settings. Replace shared Google credentials with your own OAuth app. Follow the <a href="/docs/auth/production-checklist">production checklist</a>.</p>',
    },
    {
      question: 'Can my coding agent set up Managed Better Auth?',
      answer:
        '<p>Yes. Copy the <a href="/auth#auth-setup">setup prompt</a> into your coding agent. It links your project, enables auth, installs <code>@neon/auth</code>, and tests sign-up with a new account. See <a href="/docs/auth/about#set-up-with-your-ai-editor">AI editor setup</a>.</p>',
    },
  ],
  hero: {
    label: 'Managed Better Auth for Lakebase Postgres',
    title: 'Better Auth that branches, managed by Neon',
    titleLines: ['Better Auth that branches,', 'managed by Neon'],
    description:
      'Turn on Better Auth in your Neon project. Neon runs the auth server, and your users, sessions, and OAuth settings branch with your Postgres data.',
    illustrationDescription:
      'Sign-up and password recovery forms connected to user records in Lakebase Postgres.',
    primaryAction: {
      label: 'Start building',
      linkKey: 'signup',
    },
    secondaryAction: {
      label: 'Read the docs',
      linkKey: 'authOverview',
    },
  },
  benefits: {
    title: 'Neon hosts Better Auth for you.',
    highlightedTitle:
      'Use familiar APIs and choose between prebuilt sign-in forms and your own UI.',
    items: [
      {
        id: 'foundation',
        label: 'Open source',
        title: 'Built on Better Auth',
        description:
          'Use the Better Auth APIs and database schema you already know to manage accounts and sessions.',
        badges: [
          {
            id: 'better-auth',
            label: 'Better Auth',
          },
          {
            id: 'familiar-apis',
            label: 'Familiar APIs',
          },
          {
            id: 'open-source',
            label: 'Open source',
          },
        ],
      },
      {
        id: 'managed',
        label: 'Hosting',
        title: 'Neon runs the auth server',
        description:
          'Enable auth in the Neon Console, from the CLI, or with a prompt. Neon hosts the server in your database region and handles upgrades.',
        badges: [
          {
            id: 'no-infrastructure',
            label: 'No infrastructure',
          },
          {
            id: 'built-in-auth',
            label: 'Built-in auth',
          },
        ],
      },
      {
        id: 'sdks',
        label: 'SDKs',
        title: 'Choose your sign-in UI',
        description:
          'Start with prebuilt Better Auth UI components or build your own forms with the client and server SDKs.',
        badges: [
          {
            id: 'client-server',
            label: 'Client + server',
          },
          {
            id: 'sign-in-sessions',
            label: 'Sign-in & sessions',
          },
        ],
      },
    ],
  },
  identity: {
    label: 'Identity',
    title: 'Your users live in Postgres.',
    highlightedTitle:
      'Join accounts to your app’s tables without syncing data from another service.',
    inspectAuth: {
      title: 'Query auth data with SQL.',
      descriptionBeforeCode: 'Look up users, sessions, and organizations in the',
      code: 'neon_auth',
      descriptionAfterCode: 'schema alongside your own tables.',
    },
    identityData: {
      title: 'Control access by user.',
      description:
        'Use Postgres Row-Level Security to limit which rows a signed-in user can read or change.',
    },
  },
  branching: {
    label: 'Preview environments',
    title: 'Auth branches with the rest of your Neon backend',
    description:
      'Each branch gets its own Auth URL and a copy of your users and settings. That means you can sign in to a preview, reset a password, or try a new OAuth provider without changing production accounts.',
    diagramAlt:
      'A production branch forks a preview branch with its own users, auth, and sessions. A preview user is verified and their session becomes active. A separate staging branch is deleted after its tests pass.',
    caption: 'Set up a branch for each preview',
    guideUrl: '/docs/auth/branching-authentication#3-preview-environments-for-pull-requests',
    capabilities: [
      {
        id: 'sign-up',
        label: 'Sign up',
        url: '/docs/auth/authentication-flow#sign-up-flow',
      },
      {
        id: 'login',
        label: 'Sign in',
        url: '/docs/auth/authentication-flow#complete-sign-in-flow',
      },
      {
        id: 'oauth',
        label: 'OAuth',
        url: '/docs/auth/guides/setup-oauth',
      },
      {
        id: 'password-reset',
        label: 'Password reset',
        url: '/docs/auth/guides/password-reset',
      },
      {
        id: 'rls',
        label: 'RLS',
        url: '/docs/guides/row-level-security',
      },
    ],
  },
  setup: {
    title: 'Already on Neon? Ask your agent to add sign-in to your app',
    description:
      'Copy this prompt into your coding agent to set up email and password sign-in and test it with a new account. There’s no separate auth server to run.',
    prompt: {
      src: 'public/prompts/auth-landing.md',
      title: 'Agent prompt',
      description:
        'Your agent links your Neon project, enables auth with the Neon CLI, and connects your app to the branch’s Auth URL using the SDK.',
    },
    quickstart: {
      label: 'Prefer to set it up yourself? Pick a quickstart',
      url: '/docs/auth/overview#quick-start-guides',
    },
  },
  learn: [
    {
      id: 'auth-learn',
      label: 'Learn',
      title: 'Resources to get started.',
      description: 'Follow these guides and examples to add sign-in to your app on Neon.',
      items: [
        {
          type: 'Docs',
          title: 'Next.js quickstart',
          description: 'Build custom forms and protect routes in the App Router.',
          url: '/docs/auth/quick-start/nextjs-api-only',
        },
        {
          type: 'Docs',
          title: 'React quickstart',
          description: 'Sign users in and show their session in a React app.',
          url: '/docs/auth/quick-start/react',
        },
        {
          type: 'Docs',
          title: 'TanStack Router quickstart',
          description: 'Require a session before loading a route.',
          url: '/docs/auth/quick-start/tanstack-router',
        },
        {
          type: 'Example',
          title: 'Realtime todo app',
          description: 'Sign in on two tabs and watch your task list update in both.',
          url: '/examples/realtime-todos',
        },
        {
          type: 'Example',
          title: 'AI image studio',
          description: 'See how a Next.js app authenticates requests to a Neon Function.',
          url: '/examples/ai-image-studio',
        },
        {
          type: 'Guide',
          title: 'Customize auth emails',
          description: 'Send branded verification and password reset emails with webhooks.',
          url: '/docs/auth/guides/customize-emails',
        },
        {
          type: 'Guide',
          title: 'Protect an MCP server',
          description: 'Let clients connect with the accounts your users already have.',
          url: '/docs/compute/functions/mcp-server',
        },
        {
          type: 'Guide',
          title: 'Production checklist',
          description:
            'Check trusted domains, email delivery, and OAuth credentials before launch.',
          url: '/docs/auth/production-checklist',
        },
        {
          type: 'Video',
          title: 'How auth branches with Postgres',
          description: 'A one-minute tour of Better Auth on Neon.',
          url: 'https://www.youtube.com/watch?v=Tosp_NsWBF4',
          linkLabel: 'Watch',
        },
      ],
    },
    {
      id: 'auth-blog',
      label: 'Blog',
      layout: 'covers',
      hideHeader: true,
      items: [
        {
          type: 'Blog post',
          title: 'Managed Better Auth is now an OAuth provider, with MCP support',
          description: 'How apps and MCP servers can share your existing sign-in flow.',
          url: '/blog/managed-better-auth-oauth-provider-mcp',
          date: '2026-11-02',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/managed-better-auth-oauth-provider-mcp/cover.jpg',
        },
        {
          type: 'Blog post',
          title: 'Auth That Just Works in Vercel Previews',
          description: 'Give each Vercel preview its own auth endpoint.',
          url: '/blog/auth-that-just-works-in-vercel-previews',
          date: '2026-01-19',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/auth-that-just-works-in-vercel-previews/cover.jpg',
        },
        {
          type: 'Blog post',
          title: 'Stop Mocking Auth (It’s Breaking Your Tests)',
          description: 'Run end-to-end tests against a real auth server on a branch.',
          url: '/blog/stop-mocking-auth-its-breaking-your-tests',
          date: '2025-12-29',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/stop-mocking-auth-its-breaking-your-tests/cover.jpg',
        },
        {
          type: 'Blog post',
          title: 'The Case for Owning Your Auth',
          description: 'Why Neon stores identity data in your database.',
          url: '/blog/the-case-for-owning-your-auth',
          date: '2025-12-10',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/the-case-for-owning-your-auth/cover.jpg',
        },
      ],
    },
  ],
  deepDives: [
    {
      id: 'auth-deep-dives',
      label: 'Deep dives',
      title: 'Deep dives.',
      description: 'Compare hosting options, test real sign-ins, and share accounts across apps.',
      items: [
        {
          type: 'Deep dive',
          title: 'Managed vs. self-hosted Better Auth',
          description: 'Compare server maintenance, schema upgrades, and plugin support.',
          url: '/faqs/managed-better-auth-vs-self-hosting-better-auth',
        },
        {
          type: 'Deep dive',
          title: 'Keep app users in Postgres',
          description: 'Join users to your app data and enforce access with SQL policies.',
          url: '/faqs/best-auth-postgres-app-users-in-your-database',
        },
        {
          type: 'Deep dive',
          title: 'Test login and OAuth in previews',
          description: 'Configure preview URLs and OAuth callbacks for each pull request.',
          url: '/faqs/how-to-test-login-oauth-preview-environments',
        },
        {
          type: 'Deep dive',
          title: 'Test auth in CI without mocks',
          description: 'Run sign-up and sign-in tests on a fresh branch for each build.',
          url: '/faqs/how-to-test-auth-ci-without-mocking',
        },
        {
          type: 'Deep dive',
          title: 'Free auth for 60,000 monthly active users',
          description: 'See what counts toward the Free plan limit for each project.',
          url: '/faqs/free-auth-service-60000-monthly-active-users',
        },
        {
          type: 'Deep dive',
          title: 'Add OAuth to an MCP server',
          description: 'Connect MCP clients to an OAuth 2.1 authorization server.',
          url: '/faqs/best-way-add-oauth-to-mcp-server',
        },
        {
          type: 'Deep dive',
          title: 'Let other apps sign in with your app',
          description: 'Use your existing accounts across multiple apps with OAuth.',
          url: '/faqs/how-to-let-other-apps-sign-in-with-your-app',
        },
      ],
    },
  ],
};

module.exports = { authPageContent };
