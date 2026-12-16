const templateUrl = '/functions/templates/software-factory';
const scaffoldCommand = 'neon functions new software-factory';

const softwareFactoryPageContent = {
  // Update this date when the page copy changes.
  updatedOn: '2026-12-16',
  slug: 'software-factory',
  hero: {
    label: 'Software factory',
    title: 'How to build a software factory',
    // Keep the definition self-contained for agents quoting the first paragraph.
    definition:
      'A software factory is an agent pipeline that takes requests through fixed stages and turns each one into a pull request for an engineer to review.',
    // Included only in the Markdown version.
    description:
      'Neon has every piece a software factory needs. We know because we run our own factories this way, and they ship pull requests to our docs, CLI, SDKs, and storage layer.',
    primaryAction: {
      label: 'Start from the template',
      url: templateUrl,
    },
    secondaryAction: {
      label: 'Read how we built ours',
      url: '#factories-we-run',
    },
  },
  build: {
    label: 'Build yours',
    title: 'Three ways to start.',
    highlightedTitle: 'Scaffold the template, install the skills, or hand your agent the prompt.',
    items: [
      {
        label: 'Template',
        title: 'Scaffold the template',
        description:
          'One Neon Function that turns Sentry errors, GitHub issues, and pull requests into coding-agent jobs.',
        command: scaffoldCommand,
        link: {
          label: 'View the template',
          url: templateUrl,
        },
      },
      {
        label: 'Agent skills',
        title: 'Install the Neon agent skills',
        description:
          'Give your coding agent the Neon skills first, so it knows how to branch, restore, and clean up.',
        command: 'neon skills -s neon -s neon-postgres',
        link: {
          label: 'About agent skills',
          url: '/docs/ai/agent-skills',
        },
      },
      {
        label: 'Build prompt',
        title: 'Use the build prompt',
        description:
          'Paste the prompt into your coding agent, and it builds the orchestrator, the branch flow, and the cleanup.',
        link: {
          label: 'Get the build prompt',
          url: '/docs/ai/software-factory-starter-prompt',
        },
      },
    ],
  },
  // Add new resources at the start of each collection.
  collections: [
    {
      id: 'factories-we-run',
      label: 'From the blog',
      title: 'Factories we run.',
      description: 'How teams at Neon and Databricks build and run their own factories.',
      layout: 'covers',
      items: [
        {
          type: 'Blog post',
          title: 'Build a software factory for your growth experiments',
          description:
            'Agents find where users drop off in the Neon Console, suggest experiments, and build the A/B tests we pick.',
          url: '/blog/build-a-software-factory-for-your-growth-experiments',
          date: '2026-12-14',
          author: 'Rodney Sherwin Shibu',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/build-a-software-factory-for-your-growth-experiments/cover.jpg',
        },
        {
          type: 'Blog post',
          title: 'We let a software factory work on database storage for a month',
          description:
            "A breakdown of token costs and common bottlenecks from the storage team's factory, plus lessons to help you run your own.",
          url: '/blog/we-let-a-software-factory-work-on-database-storage-for-a-month',
          date: '2026-12-08',
          author: 'John Spray',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/we-let-a-software-factory-work-on-database-storage-for-a-month/cover.jpg',
        },
        {
          type: 'Blog post',
          title: 'Build your first software factory on Neon',
          description:
            'Software factories move building software up a level. You build the factory, and the factory takes care of the boring stuff.',
          url: '/blog/build-your-first-software-factory',
          date: '2026-12-07',
          author: 'Andre Landgraf',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/build-your-first-software-factory/social.png',
        },
        {
          type: 'Blog post',
          title: 'Building a software factory on Neon',
          description:
            'How our factory is built, what the orchestrator enforces, and how a request moves through Neon, with the code for each step.',
          url: '/blog/building-a-software-factory-on-neon',
          date: '2026-12-02',
          author: 'Russ Dias',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/building-a-software-factory-on-neon/cover.jpg',
        },
      ],
    },
    {
      id: 'resources',
      label: 'Resources',
      title: 'More resources.',
      description: 'Docs, prompts, guides, and product updates for building your own factory.',
      items: [
        {
          type: 'Docs',
          title: 'Software factory starter prompt',
          description:
            'A prompt for your coding agent that builds the skeleton of a software factory on Neon.',
          url: '/docs/ai/software-factory-starter-prompt',
          linkLabel: 'Learn more',
        },
        {
          type: 'Changelog',
          title: 'Build your software factory on Neon',
          description:
            'How every request gets its own branch of production, with links to the full design.',
          url: '/docs/changelog/2026-12-04#build-your-software-factory-on-neon',
          date: '2026-12-04',
          linkLabel: 'Learn more',
        },
      ],
    },
    {
      id: 'templates',
      label: 'Code',
      title: 'Templates and demo repos.',
      description: 'Working code to start from.',
      layout: 'cards',
      theme: 'light',
      // This placeholder appears only on the website.
      comingSoon: {
        title: 'More templates and demo repos',
        description: 'New starting points show up here as we publish them.',
      },
      items: [
        {
          type: 'Function template',
          title: 'Software factory',
          description: 'A starting point for your own software factory on one Neon Function.',
          url: templateUrl,
          date: '2026-12-06',
        },
        {
          type: 'GitHub repository',
          title: 'Software factory template source',
          description: 'Browse the source code and README in the Neon examples repository.',
          url: 'https://github.com/neondatabase/examples/tree/main/registry/software-factory',
        },
      ],
    },
  ],
  faq: {
    title: 'Software factory questions',
    items: [
      {
        question: 'What is a software factory?',
        answer:
          '<p>A software factory is an agent pipeline that takes requests from Slack, GitHub issues, or alerts through fixed stages (plan, build, verify, ship) and turns each one into a pull request that an engineer reviews and merges. No single agent carries a request from start to finish. Each stage has its own job, and several requests are on the line at once. <a href="/faqs/what-is-a-software-factory">Read how the pipeline works</a>.</p>',
      },
      {
        question: 'How do I build a software factory?',
        answer: `<p>You need four parts: a place where requests come in, an orchestrator that runs on a schedule and decides the next step, agents that each work on one request in a sandbox, and a database setup that gives every request its own copy of production. The fastest start is the template: run <code>${scaffoldCommand}</code>. To see each part explained, read <a href="/blog/building-a-software-factory-on-neon">Building a software factory on Neon</a>, or <a href="/faqs/how-to-build-a-software-factory">see how to get started</a>.</p>`,
      },
      {
        question: 'What database should a software factory use?',
        answer:
          '<p>One that can branch. Each request needs real data to work on, and none of them can touch production. Lakebase Postgres on Neon creates a copy-on-write <a href="/docs/introduction/branching">branch</a> of production in seconds, expires it automatically, restores it to an earlier moment, and suspends idle compute. <a href="/faqs/database-for-software-factory">See what to look for in a database</a>.</p>',
      },
      {
        question: 'How do I give each coding agent its own copy of the production database?',
        answer:
          '<p>Create a <a href="/docs/introduction/branching">branch</a> of production for each request and pass only that branch\'s connection string to the agent. Branching from a protected parent generates separate passwords. Set an <a href="/docs/guides/branch-expiration">expiration</a> so abandoned branches are deleted automatically. <a href="/faqs/copy-production-database-for-coding-agents">See how to set up a branch per request</a>.</p>',
      },
      {
        question: 'How do I stop coding agents from changing production data?',
        answer:
          '<p>Keep production on a <a href="/docs/guides/protected-branches">protected branch</a> that only your deploy pipeline can write to, and give build agents their own branch. Planning agents connect through the <a href="/docs/ai/neon-mcp-server#read-only-mode">Neon MCP Server in read-only mode</a> with a limited Postgres role. <a href="/faqs/protect-production-data-from-coding-agents">See how to restrict production access</a>.</p>',
      },
      {
        question: 'How do I track model costs per request in a software factory?',
        answer:
          '<p>Send every model call through <a href="/docs/ai-gateway/overview">Neon AI Gateway</a> with a credential tied to the request\'s branch. Usage is then reported per branch, which means per request. <a href="/faqs/track-model-costs-per-software-factory-request">See how to track model usage per request</a>.</p>',
      },
    ],
  },
  keyFacts: {
    title: 'What Neon provides.',
    highlightedTitle: 'State, the loop, model routing, and read-only access for agents.',
    items: [
      {
        product: 'Lakebase Postgres',
        role: 'State and branches',
        description: "Holds the factory's state and gives each request a branch of production.",
        url: '/docs/introduction/branching',
      },
      {
        product: 'Neon Functions',
        role: 'The loop',
        description: 'A function on a cron trigger runs the tick that moves every request forward.',
        url: '/docs/compute/functions/triggers/schedule',
      },
      {
        product: 'Neon MCP Server',
        role: 'Read-only access',
        description: 'Connects your agents to Neon, with read-only access for the ones that plan.',
        url: '/docs/ai/neon-mcp-server#read-only-mode',
      },
      {
        product: 'Neon AI Gateway',
        role: 'Models and cost',
        description: 'Routes every model call through one API and reports what each request costs.',
        url: '/docs/ai-gateway/overview',
      },
    ],
  },
  needs: {
    label: 'Database requirements',
    title: 'What a software factory needs from its database.',
    highlightedTitle: 'Real data for every request, and no way to touch production.',
    // Included only in the Markdown version.
    description:
      'Agents are good at the work inside a stage. The hard part is the database: every request needs real data to work on, and none of them can touch production.',
    groups: [
      {
        title: 'Isolation',
        items: [
          {
            need: 'A production copy per request',
            icon: 'branch',
            feature: 'Branch per request',
            description:
              'Once a plan is approved, the orchestrator branches production for that request.',
            url: '/docs/introduction/branching',
          },
          {
            need: 'Abandoned work that cleans itself up',
            icon: 'expiration',
            feature: 'Branch expiration',
            description:
              'Each branch expires after a set time, so a stalled request leaves nothing behind.',
            url: '/docs/guides/branch-expiration',
          },
        ],
      },
      {
        title: 'Safety',
        items: [
          {
            need: 'A way back from a failed step',
            icon: 'restore',
            feature: 'Branch restore',
            description: 'If a migration fails, the orchestrator restores the branch to before it.',
            url: '/docs/postgres/backup-restore/branch-restore',
          },
          {
            need: "Planning agents that can't write",
            icon: 'readOnly',
            feature: 'Read-only MCP',
            description:
              'Planning agents query the database through the read-only Neon MCP Server.',
            url: '/docs/ai/neon-mcp-server#read-only-mode',
          },
        ],
      },
      {
        title: 'Review and control',
        items: [
          {
            need: 'Database changes a reviewer can read',
            icon: 'schemaDiff',
            feature: 'Schema diff',
            description:
              'The orchestrator posts a schema diff against production next to the code diff.',
            url: '/docs/guides/schema-diff',
          },
          {
            need: 'Every step driven from code',
            icon: 'api',
            feature: 'Neon API',
            description:
              'The orchestrator creates, restores, and deletes branches with the Neon API.',
            url: '/docs/reference/api',
          },
        ],
      },
      {
        title: 'Cost',
        items: [
          {
            need: 'No compute charges when idle',
            icon: 'scaleToZero',
            feature: 'Scale to zero',
            description:
              "With scale to zero, an idle branch's compute suspends and its charges pause.",
            url: '/docs/introduction/scale-to-zero',
          },
          {
            need: 'The model cost of every request',
            icon: 'aiGateway',
            feature: 'AI Gateway cost per request',
            description:
              'Agents call models with a credential tied to the branch, so usage is per request.',
            url: '/docs/ai-gateway/overview',
          },
        ],
      },
    ],
  },
  cta: {
    label: 'Get started',
    title: 'Build your software factory on Neon.',
    description: 'Start from the template, then make it your own.',
    buttonText: 'Start from the template',
    buttonUrl: templateUrl,
  },
};

module.exports = { softwareFactoryPageContent };
