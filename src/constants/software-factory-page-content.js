const templateUrl = '/functions/templates/software-factory';
const templateSource =
  'https://github.com/neondatabase/examples/tree/main/registry/software-factory';
const starterPromptUrl = '/docs/ai/software-factory-starter-prompt';
const scaffoldCommand = 'neon functions add softwarefactory --template software-factory';

const softwareFactoryPageContent = {
  // Update this date when the page copy changes.
  updatedOn: '2026-12-19',
  slug: 'software-factory',
  hero: {
    label: 'Software factory',
    title: 'How to build a software factory with AI coding agents',
    // Keep the definition self-contained for agents quoting the first paragraph.
    definition:
      'A software factory is a pipeline where AI coding agents turn issues and bug reports into pull requests for engineers to review. On Neon, a scheduled Function coordinates the work, Postgres tracks each job, and agents can test changes on isolated database branches.',
    // Included only in the Markdown version.
    description: `<p>Start with the <a href="${templateUrl}">Neon Functions template</a> for GitHub and Sentry. If the agents need to run migrations or test against app data, use the <a href="${starterPromptUrl}">starter prompt</a> to build a workflow with an expiring database branch per request. See <a href="/blog/building-a-software-factory-on-neon">Neon’s reference architecture</a> for the full workflow.</p>`,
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
    label: 'Get started',
    title: 'Build your software factory on Neon.',
    highlightedTitle: 'Start with the template or give your agent the starter prompt.',
    items: [
      {
        label: 'Template',
        title: 'Install the software factory template',
        description:
          'Run this in a directory linked to your Neon project. The template adds one Function that assigns GitHub issues, Sentry errors, and pull request reviews to coding agents.',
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
          'If you’re building a custom workflow, install these skills in your repository so your agent knows how to create, restore, and clean up branches.',
        command: 'neon skills -s neon -s neon-postgres',
        link: {
          label: 'About agent skills',
          url: '/docs/ai/agent-skills',
        },
      },
      {
        label: 'Build prompt',
        title: 'Use the software factory starter prompt',
        description:
          'Give your agent the prompt to build a job queue in Postgres, an orchestrator with approval steps, and an expiring database branch per request.',
        link: {
          label: 'Get the starter prompt',
          url: starterPromptUrl,
        },
      },
    ],
  },
  // Add new resources at the start of each collection.
  collections: [
    {
      id: 'factories-we-run',
      label: 'From the blog',
      title: 'Software factory examples.',
      description: 'How teams at Neon and Databricks build, run, and measure their factories.',
      layout: 'covers',
      items: [
        {
          type: 'Databricks blog',
          title: 'Using Lakebase to make Lakebase more reliable',
          description:
            'Every hour, agents investigate Lakebase availability dips and open a pull request when the evidence supports a fix.',
          url: 'https://www.databricks.com/blog/using-lakebase-make-lakebase-more-reliable',
          date: '2026-12-18',
          author: 'Shivam Dixit and Hans Norheim',
          image: '/images/pages/software-factory/using-lakebase-make-lakebase-more-reliable.jpg',
        },
        {
          type: 'Blog post',
          title: 'Build a software factory for your product experiments',
          description:
            'Agents find where users drop off in the Neon Console, suggest experiments, and build the A/B tests we pick.',
          url: '/blog/build-a-software-factory-for-your-product-experiments',
          date: '2026-12-14',
          author: 'Rodney Sherwin Shibu',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/build-a-software-factory-for-your-growth-experiments/cover.jpg',
        },
        {
          type: 'Blog post',
          title: 'We let a software factory work on database storage for a month',
          description:
            'The storage team merged 187 pull requests in a month. See where the tokens went and why human review became the bottleneck.',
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
            'Follow a GitHub issue from a request for a “Clear completed” button to a pull request and three agent reviews.',
          url: '/blog/build-your-first-software-factory',
          date: '2026-12-07',
          author: 'Andre Landgraf',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/build-your-first-software-factory/social.png',
        },
        {
          type: 'Blog post',
          title: 'How to safely collect product feedback from coding agents',
          description:
            'How Neon feeds reports from the CLI, MCP server, docs, and agent skills into a factory that sorts feedback and proposes fixes.',
          url: '/blog/how-to-safely-collect-product-feedback-from-coding-agents',
          date: '2026-12-03',
          author: 'Tony Dang',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/how-to-safely-collect-product-feedback-from-coding-agents/cover.jpg',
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
      title: 'Software factory setup guides.',
      description:
        'Set up the orchestrator, run agents in parallel, and clean up their test environments.',
      items: [
        {
          type: 'Docs',
          title: 'Set up and deploy a Neon Function',
          description:
            'Install the CLI, link your project, and test a Function template locally before deploying it.',
          url: '/docs/compute/functions/templates#before-you-start',
          linkLabel: 'Set up the CLI',
        },
        {
          type: 'Docs',
          title: 'Software factory starter prompt',
          description:
            'Build a custom orchestrator with checkpoints, retries, and a schema diff for each pull request.',
          url: starterPromptUrl,
          linkLabel: 'Get the prompt',
        },
        {
          type: 'Guide',
          title: 'Run Claude Code agents in parallel',
          description:
            'Pair each Git worktree with its own Neon branch so one agent’s migrations don’t break another’s tests.',
          url: '/guides/isolated-subagents-neon-branching',
          linkLabel: 'Set up worktrees',
        },
        {
          type: 'Guide',
          title: 'Run coding agents in sandboxes',
          description:
            'Give each Cloudflare Sandbox an isolated database branch and connect it to your app.',
          url: '/guides/cloudflare-sandbox-neon-branching',
          linkLabel: 'Build a sandbox',
        },
        {
          type: 'Guide',
          title: 'Clean up agent and preview branches',
          description:
            'Set expiration dates so abandoned requests don’t leave database branches behind.',
          url: '/guides/clean-up-preview-branches-vercel-agents',
          linkLabel: 'Automate cleanup',
        },
        {
          type: 'Changelog',
          title: 'Software factory template release',
          description:
            'See how the template picks up GitHub and Sentry jobs and exposes them through MCP.',
          url: '/docs/changelog/2026-12-11#a-starting-point-for-your-software-factory',
          date: '2026-12-11',
          linkLabel: 'Read the release',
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
      description: 'Install the template, inspect the source, or see it working on a real app.',
      layout: 'cards',
      theme: 'light',
      items: [
        {
          type: 'Function template',
          title: 'Software factory',
          description:
            'Turn GitHub issues and Sentry errors into pull requests with one scheduled Neon Function.',
          url: templateUrl,
          date: '2026-12-06',
        },
        {
          type: 'GitHub repository',
          title: 'Software factory template source',
          description: 'Browse the source code and README in the Neon examples repository.',
          url: templateSource,
        },
        {
          type: 'Example app',
          title: 'From GitHub issue to pull request',
          description:
            'See how Neon Factory maintains a todo app, fixes errors, and posts code reviews.',
          url: '/examples/github-issues-to-prs',
        },
      ],
    },
  ],
  faq: {
    title: 'Software factory FAQ',
    items: [
      {
        id: 'what-is-a-software-factory',
        question: 'What is a software factory?',
        answer:
          '<p>An AI software factory is a repeatable workflow that turns requests into tested code for review. An orchestrator tracks each request, assigns work to coding agents, and decides when to wait for a person. For example, a GitHub issue can start a coding job, and the resulting pull request can start a separate review job. <a href="/faqs/what-is-a-software-factory">See how the stages fit together</a>.</p>',
      },
      {
        id: 'coding-agent-vs-software-factory',
        question: 'How is a software factory different from a coding agent or CI/CD?',
        answer:
          '<p>A coding agent works on a task. CI/CD runs checks and deploys changes. A software factory coordinates both: it picks up a request, starts an agent, tracks the pull request, and decides what to do if a check fails or a reviewer asks for changes. You can keep your existing CI pipeline. See <a href="/faqs/software-factory-vs-ci-cd">how a software factory differs from CI/CD</a> and <a href="/blog/building-a-software-factory-on-neon">Neon’s software factory architecture</a>.</p>',
      },
      {
        id: 'how-to-build-a-software-factory',
        question: 'How do I build a software factory?',
        answer: `<p>Start with one repository and one task, such as turning a GitHub issue into a pull request. <a href="/docs/cli/link">Link your Neon project</a>, run <code>${scaffoldCommand}</code>, and follow the <a href="${templateSource}#scaffold-it">template setup and deployment instructions</a>. Try a small issue in a test repository and review the change before merging. For a custom pipeline, see <a href="/faqs/how-to-build-a-software-factory">how to build the orchestrator</a>.</p>`,
      },
      {
        id: 'template-or-prompt',
        question: 'Should I use the Neon template or the software factory starter prompt?',
        answer: `<p>Use the <a href="${templateUrl}">Neon Functions template</a> for a working GitHub and Sentry integration. It runs each job in a separate Freestyle VM with a clone of the repository. Postgres tracks the jobs, but the template doesn’t create an app database for each job.</p><p>Use the <a href="${starterPromptUrl}">starter prompt</a> if agents need to test database changes. It asks your coding agent to build an orchestrator with approval steps, retry limits, and expiring Neon branches. You supply the code that starts agent sessions.</p>`,
      },
      {
        id: 'software-factory-stack',
        question: 'What backend should I use for a software factory?',
        answer:
          '<p>Choose Neon when parallel agents need persistent job state and isolated copies of your app’s data. Keep the queue and decision history in <a href="/docs/postgres/overview">Lakebase Postgres</a>, run the orchestrator on a <a href="/docs/compute/functions/triggers/schedule">scheduled Neon Function</a>, and route model calls through <a href="/docs/ai-gateway/overview">Neon AI Gateway</a>. Run the coding agents in your own workers or sandboxes. The <a href="/examples/github-issues-to-prs">Neon Factory example</a> shows the pieces working together. To compare Neon with other options, see <a href="/faqs/best-tools-build-software-factory">the best tools for building a software factory</a>.</p>',
      },
      {
        id: 'database-for-software-factory',
        question: 'What database should a software factory use?',
        answer:
          '<p>Use Lakebase Postgres on Neon if agents need to run conflicting migrations or tests at the same time. With <a href="/docs/introduction/branching">copy-on-write branching</a>, each request gets an isolated database without copying the entire dataset first. Keep the orchestrator’s state in a separate project so resetting a test branch won’t erase the job history. See <a href="/faqs/database-for-software-factory">what to look for in a database</a>.</p>',
      },
      {
        id: 'github-issues-to-pull-requests',
        question: 'How does the template turn GitHub issues into pull requests?',
        answer:
          '<p>A scheduled Function polls GitHub every minute and records each eligible issue once in a Postgres jobs table. An agent edits a clone in a sandbox. A later run of the Function publishes the changes as a pull request. Review jobs post comments instead. Follow <a href="/blog/build-your-first-software-factory">an issue through the workflow</a>, see <a href="/faqs/turn-github-issues-into-pull-requests-ai-agents">how to turn GitHub issues into pull requests</a> and <a href="/faqs/fix-sentry-errors-automatically-ai-coding-agents">how to fix Sentry errors automatically</a>, or inspect the <a href="https://github.com/neon-solutions/neon-todo-factory">demo repository</a>.</p>',
      },
      {
        id: 'coding-agents',
        question: 'Can I use Claude Code, Codex, or Cursor in a software factory?',
        answer: `<p>Yes. The template uses Pi by default. To run Claude Code, Codex, or the Cursor CLI instead, adapt the sandbox’s install and launch commands and configure the agent’s model access. The <a href="${templateSource}#make-it-your-own">customization guide</a> shows where to make those changes. For local parallel runs, see <a href="/guides/isolated-subagents-neon-branching">Claude Code with Git worktrees and Neon branches</a>.</p>`,
      },
      {
        id: 'factory-mcp',
        question: 'Can a coding agent start and monitor factory jobs through MCP?',
        answer: `<p>Yes. The <a href="${templateSource}#mcp-server">factory’s MCP server</a> exposes <code>start_task</code> to request a change, <code>list_jobs</code> to see recent work, and <code>get_job</code> to check a job’s log or result. The <a href="/docs/ai/neon-mcp-server">Neon MCP Server</a> is separate. It lets an agent work with Neon resources such as projects and database branches.</p>`,
      },
      {
        id: 'branch-per-request',
        question: 'How do I give each coding agent its own copy of the production database?',
        answer:
          '<p>Have the orchestrator <a href="/docs/guides/branching-neon-api">create a Neon branch</a> for each approved request. Pass only the child branch’s connection string to the sandbox. Set a <a href="/docs/guides/branch-expiration">branch expiration</a> as a fallback if cleanup fails. If the agent shouldn’t see production rows, start with a <a href="/docs/guides/branching-neon-api#creating-a-schema-only-branch-using-the-api">schema-only branch</a> and test fixtures. See the <a href="/faqs/copy-production-database-for-coding-agents">branch-per-request workflow</a>.</p>',
      },
      {
        id: 'production-access',
        question: 'How do I stop coding agents from changing production data?',
        answer:
          '<p>Keep production write access out of agent sandboxes. A <a href="/docs/guides/protected-branches">protected parent branch</a> gives child branches separate Postgres passwords. Protection alone doesn’t block SQL writes from a role that already has permission. For planning, combine <a href="/docs/ai/neon-mcp-server#read-only-mode">read-only MCP access</a> with a limited Postgres role. See <a href="/faqs/protect-production-data-from-coding-agents">how to restrict production access</a>.</p>',
      },
      {
        id: 'migration-review',
        question: 'How do I review and undo a database migration written by an agent?',
        answer:
          '<p>Record a checkpoint before running the migration on the request’s branch. Run the app’s tests and attach a <a href="/docs/guides/schema-diff">schema diff</a> to the pull request. If the migration fails, <a href="/docs/postgres/backup-restore/branch-restore">restore the work branch</a> to the checkpoint within its restore window. After review, apply the approved migration through your deployment pipeline. See the <a href="/faqs/let-ai-agent-change-database-schema-safely">agent migration workflow</a>.</p>',
      },
      {
        id: 'software-factory-cost',
        question: 'What does it cost to run a software factory on Neon?',
        answer: `<p>Budget for <a href="/pricing">Postgres, branches, and Function usage</a>, model tokens, and the sandbox provider. The template needs a region that supports both Functions and AI Gateway, plus <a href="/docs/ai-gateway/prepaid-credits">prepaid model credits</a>. The <a href="${starterPromptUrl}#before-you-begin">starter prompt</a> requires a protected production branch on a paid plan. With <a href="/docs/introduction/scale-to-zero">scale to zero</a>, suspended computes stop accruing compute charges. Storage still counts.</p>`,
      },
      {
        id: 'model-cost-per-request',
        question: 'How do I track model costs per request in a software factory?',
        answer:
          '<p>For a shared branch, log the job ID, model, and token usage for each call. With <a href="/faqs/track-model-costs-per-software-factory-request">one branch per request</a>, send calls to that branch’s AI Gateway endpoint and save its branch ID. On supported paid plans, the <a href="/docs/reference/api/consumption">Consumption API</a> reports token counts by branch. Apply the <a href="/models">rates for each model</a> to estimate spend.</p>',
      },
      {
        id: 'software-factory-examples',
        question: 'What are real examples of software factories?',
        answer:
          '<p>Neon’s <a href="/blog/build-a-software-factory-for-your-product-experiments">experiment factory</a> turns approved experiment ideas into A/B tests. Another factory <a href="/blog/how-to-safely-collect-product-feedback-from-coding-agents">triages feedback from coding agents</a>. In a <a href="/blog/we-let-a-software-factory-work-on-database-storage-for-a-month">month-long storage engineering experiment</a>, the team merged 187 pull requests and completed the code for four projects. Human review was the bottleneck. The Lakebase team runs a <a href="https://www.databricks.com/blog/using-lakebase-make-lakebase-more-reliable">reliability factory</a> that investigates availability dips and opens tested fixes for engineers to approve.</p>',
      },
    ],
  },
  keyFacts: {
    title: 'Software factory architecture on Neon.',
    highlightedTitle: 'Track jobs, run the orchestrator, and give agents the access they need.',
    items: [
      {
        product: 'Lakebase Postgres',
        role: 'State and branches',
        description:
          'Stores job state and lets you create a separate app database branch per request.',
        url: '/docs/introduction/branching',
      },
      {
        product: 'Neon Functions',
        role: 'Orchestration',
        description: 'A scheduled Function checks for new jobs and publishes finished work.',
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
        description: 'Routes model calls through one API and tracks token usage by branch.',
        url: '/docs/ai-gateway/overview',
      },
    ],
  },
  needs: {
    label: 'Database requirements',
    title: 'What a software factory needs from its database.',
    highlightedTitle: 'An isolated place to test changes without writing to production.',
    // Included only in the Markdown version.
    description:
      'For jobs that change app data, the starter prompt adds these branch operations to the orchestrator. The basic GitHub and Sentry template uses Postgres for job state.',
    groups: [
      {
        title: 'Isolation',
        items: [
          {
            need: 'A test database per request',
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
              'Set an expiration when creating the branch so Neon can remove it if work stalls.',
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
            description: 'When compute suspends, compute charges stop. Storage still counts.',
            url: '/docs/introduction/scale-to-zero',
          },
          {
            need: 'The model cost of every request',
            icon: 'aiGateway',
            feature: 'AI Gateway usage by branch',
            description:
              'Use a separate branch endpoint per request to attribute token usage to that job.',
            url: '/docs/ai-gateway/authentication#how-branch-binding-works',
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
