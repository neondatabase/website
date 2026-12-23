const functionsBranchingTitleLines = ['Your functions branch', 'with your database'];
const aiGatewayHeroTitleLines = ['Call the latest models right', 'from your Neon backend'];
const aiGatewayModelsTitleLines = ['Access a wide catalog of frontier and open', 'weight models.'];
const aiGatewayModelsHighlightedTitleLines = ['Served with optimized performance via Databricks.'];
const builtForAgentsTitleLines = ['Built for agents and', 'the developers behind them.'];
const faqTitleLines = ['Your questions,', 'answered'];
const lakebaseFromFirstLineTitleLines = [
  'From your first five users',
  "to the world's largest teams",
];

const functionsPageContent = {
  // Bump when this page's copy changes; shown on the page and in its Markdown version.
  updatedOn: '2026-12-22',
  backendServices: {
    title: 'Neon Functions work with the rest of the Neon backend:',
    highlightedTitle: 'Lakebase Postgres, Managed Better Auth, Object Storage, and AI Gateway.',
  },
  slug: 'functions',
  pageLabel: 'Functions',
  hero: {
    label: 'Neon Functions',
    title: 'Long-running functions, right next to your database',
    description:
      'Run serverless APIs, AI agents, and webhooks in the same region as your Postgres database. Call a function over HTTP, on a schedule, or when a file lands in Object Storage.',
    illustrationDescription:
      'An application connects to long-running serverless Node.js Functions inside a Neon branch. Functions connect to Lakebase Postgres, AI Gateway, and Object Storage.',
    primaryAction: { label: 'Start building', linkKey: 'signup' },
    secondaryAction: { label: 'Read the docs', linkKey: 'functionsOverview' },
  },
  setup: {
    title: 'Ask your agent to deploy your first Neon Function',
    description:
      'Copy this prompt into your coding agent to deploy an HTTP endpoint that requires an API key.',
    prompt: {
      src: 'public/prompts/functions-landing.md',
      title: 'Agent prompt',
      description:
        'Your agent links your Neon project, deploys the function, and tests it with and without the key so you can compare the responses.',
    },
    quickstart: {
      label: 'Prefer to set it up yourself? Follow the quickstart',
      url: '/docs/compute/functions/get-started',
    },
  },
  backendCompute: {
    label: 'Backend compute',
    title: 'Run your code where your data lives.',
    highlightedTitle: 'Query Postgres, call a model, and stream the answer back to your app.',
    connectedServices: {
      title: 'Connect to your branch.',
      descriptionBeforeCode: 'Neon sets',
      code: 'DATABASE_URL',
      descriptionAfterCode:
        'for Lakebase Postgres and supplies credentials for AI Gateway and Object Storage when you enable them.',
    },
    longRunning: {
      title: 'Keep streaming.',
      description:
        'Send progress updates as your agent calls tools. Active streams can run past 15 minutes as long as data keeps flowing.',
    },
    workloadsLabel: 'What can you build with Neon Functions?',
    workloads: [
      { id: 'api', label: 'APIs', url: '/docs/compute/functions/frontend-api' },
      { id: 'ai-agents', label: 'AI agents', url: '/docs/compute/functions/agents' },
      { id: 'mcp-servers', label: 'MCP servers', url: '/docs/compute/functions/mcp-server' },
      { id: 'websockets', label: 'WebSockets', url: '/docs/compute/functions/websockets' },
      { id: 'sse', label: 'SSE', url: '/docs/compute/functions/websockets#server-sent-events-sse' },
    ],
    triggers: [
      {
        title: 'Run a function on a schedule',
        description: 'Send a daily report even if Postgres has scaled to zero.',
        url: '/docs/compute/functions/triggers/schedule',
      },
      {
        title: 'Run a function on upload',
        description: 'Generate a thumbnail when a photo lands in your bucket.',
        url: '/docs/compute/functions/triggers/object-storage',
      },
    ],
  },
  branching: {
    title: functionsBranchingTitleLines.join(' '),
    titleLines: functionsBranchingTitleLines,
    description:
      'Give each pull request a working API. Test a new endpoint against a copy of your data without changing the production function.',
    items: [
      {
        id: 'branches-with-data',
        title: 'One URL per branch',
        description:
          'A new branch inherits your deployed functions. Each gets its own URL and connects to the new branch’s database by default.',
      },
      {
        id: 'declared-in',
        title: 'Declared in',
        titleCode: 'neon.ts',
        descriptionBeforeCode:
          'Define functions alongside the rest of your backend, then deploy changes to the preview branch with',
        descriptionCode: 'neon deploy',
        descriptionAfterCode: '.',
      },
      {
        id: 'agent-friendly',
        title: 'Test triggers separately',
        description:
          'Inherited triggers start disabled. Enable just the one you want to test so your preview doesn’t repeat production jobs.',
      },
    ],
    guide: {
      label: 'Set up a preview for each pull request with GitHub Actions',
      url: '/guides/neon-functions-github-actions',
    },
  },
  templates: {
    title: 'Start with a Function Registry template',
    description:
      'Add an API, an MCP server, or a bot to your project. The code lives in your repo, so you or your agent can change it.',
    linkLabel: 'Browse all templates',
  },
  learn: [
    {
      id: 'functions-learn',
      label: 'Learn',
      title: 'More resources to get started.',
      description:
        'Use these guides and example apps to build an API, run an agent, or process uploads on Neon.',
      items: [
        {
          type: 'Docs',
          title: 'Add an API to a frontend app',
          description: 'Connect a React, Vue, or Astro app to Postgres through a Hono API.',
          url: '/docs/compute/functions/frontend-api',
        },
        {
          type: 'Docs',
          title: 'Deploy a Python function',
          description: 'Run FastAPI or Django on an account with Python enabled.',
          url: '/docs/compute/functions/python',
        },
        {
          type: 'Docs',
          title: 'Authenticate requests',
          description: 'Verify a user’s JWT or check an API key in your handler.',
          url: '/docs/compute/functions/authentication',
        },
        {
          type: 'Guide',
          title: 'Schedule jobs and process uploads',
          description: 'Set up cron and Object Storage triggers in the same project.',
          url: '/guides/neon-function-triggers-cron-and-object-storage',
        },
        {
          type: 'Guide',
          title: 'Build an MCP server with Managed Better Auth',
          description: 'Let users sign in to your tools with their existing app accounts.',
          url: '/docs/compute/functions/mcp-server',
        },
        {
          type: 'Guide',
          title: 'Run a durable workflow',
          description: 'Use Upstash Workflow to coordinate steps and retry failed work.',
          url: '/guides/upstash-workflow-neon-functions',
        },
        {
          type: 'Example',
          title: 'WebSocket chat',
          description: 'Try a chat app that connects directly to a Neon Function.',
          url: '/examples/realtime-chat',
        },
        {
          type: 'Example',
          title: 'Pricing page scorer',
          description: 'See how an agent reads a pricing page and scores its clarity.',
          url: '/examples/pricing-page-scorer',
        },
        {
          type: 'Example',
          title: 'Postgres latency by region',
          description: 'Compare query times from functions in the same region and across regions.',
          url: '/examples/regional-latency-benchmark',
        },
        {
          type: 'Video',
          title: 'Function Triggers in a photo app',
          description: 'Tag photos on upload and empty the trash every night.',
          url: 'https://www.youtube.com/watch?v=MUZrvlObbYQ',
          linkLabel: 'Watch',
        },
      ],
    },
    {
      id: 'functions-blog',
      label: 'Blog',
      layout: 'covers',
      hideHeader: true,
      items: [
        {
          type: 'Blog post',
          title: 'Save tokens with Neon Function templates',
          description: 'Give your coding agent working code from the Function Registry.',
          url: '/blog/save-tokens-with-neon-function-templates',
          date: '2026-11-05',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/save-tokens-with-neon-function-templates/cover.jpg',
        },
        {
          type: 'Blog post',
          title: 'When a file is uploaded, run the job on Neon',
          description: 'Trigger a function when an object lands in a bucket.',
          url: '/blog/when-a-file-is-uploaded-run-the-job-on-neon',
          date: '2026-09-22',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/when-a-file-is-uploaded-run-the-job-on-neon/cover.jpg',
        },
        {
          type: 'Blog post',
          title: 'Your Neon Functions can now run on a schedule',
          description: 'Run recurring jobs without keeping your database awake.',
          url: '/blog/your-neon-functions-can-now-run-on-a-schedule',
          date: '2026-09-21',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/function-triggers-schedules/cover.jpg',
        },
        {
          type: 'Blog post',
          title: 'Neon Functions: backend logic next to your data',
          description: 'Why the distance between your function and Postgres matters.',
          url: '/blog/neon-functions-backend-logic-next-to-your-data',
          date: '2026-08-12',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/neon-functions-backend-logic-next-to-your-data/cover.jpg',
        },
      ],
    },
  ],
  deepDives: [
    {
      id: 'functions-deep-dives',
      label: 'Deep dives',
      title: 'Deep dives.',
      description:
        'See how to handle long requests, scheduled work, and webhook deliveries in a Postgres app.',
      items: [
        {
          type: 'Deep dive',
          title: 'Run functions in the same region as Postgres',
          description: 'See how network latency adds up across multiple queries.',
          url: '/faqs/serverless-functions-same-region-as-postgres',
        },
        {
          type: 'Deep dive',
          title: 'Stream AI responses across tool calls',
          description: 'Keep the client updated while an agent works for minutes.',
          url: '/faqs/best-backend-ai-agents-long-running-streaming',
        },
        {
          type: 'Deep dive',
          title: 'Run cron jobs without a server',
          description: 'Compare schedule triggers with pg_cron when Postgres scales to zero.',
          url: '/faqs/best-way-run-cron-jobs-postgres-scale-to-zero',
        },
        {
          type: 'Deep dive',
          title: 'Test scheduled work in a preview',
          description: 'Check a cron job on a branch without running it twice in production.',
          url: '/faqs/test-scheduled-jobs-preview-branch-without-double-running',
        },
        {
          type: 'Deep dive',
          title: 'Process uploaded files automatically',
          description: 'Use a prefix filter to avoid triggering a function on its own output.',
          url: '/faqs/run-code-when-file-uploaded',
        },
        {
          type: 'Deep dive',
          title: 'Handle Stripe, GitHub, and Slack webhooks',
          description: 'Verify signatures and avoid duplicate writes to Postgres.',
          url: '/faqs/best-backend-webhook-handlers-stripe-github-slack',
        },
        {
          type: 'Deep dive',
          title: 'Choose how to run background jobs',
          description: 'Decide when a trigger is enough and when you need a queue.',
          url: '/faqs/best-way-run-background-jobs-postgres-app',
        },
        {
          type: 'Deep dive',
          title: 'Serve an API or MCP server on your domain',
          description: 'Route a hostname to a single branch without a reverse proxy.',
          url: '/faqs/custom-domain-serverless-api-mcp-server',
        },
      ],
    },
  ],
  faqTitleLines: ['Frequently asked', 'questions'],
  faqItems: [
    {
      question: 'What are Neon Functions?',
      answer:
        '<p><a href="/docs/compute/functions/overview">Neon Functions</a> run backend code on a Neon branch in the same region as your Postgres database. Each function gets an HTTPS URL. You can host an API, stream an AI response, or handle a webhook without managing a server.</p>',
      initialState: 'open',
    },
    {
      question: 'Which languages and frameworks can I use?',
      answer:
        '<p>Run JavaScript or TypeScript on Node.js 24 with a Fetch API handler or a framework like <a href="/docs/compute/functions/get-started">Hono</a>. Accounts with <a href="/docs/compute/functions/python">Python enabled</a> can also deploy ASGI apps such as FastAPI and Django on Python 3.14.</p>',
    },
    {
      question: 'How long can a Neon Function run?',
      answer:
        '<p>Your function must send the first response byte within 15 minutes. An HTTP stream or WebSocket can stay open longer, but it times out after 15 minutes of silence. See <a href="/docs/compute/functions/reference/runtime-limits#timeouts">runtime limits</a>.</p>',
    },
    {
      question: 'Can I stream an AI agent’s progress while it calls tools?',
      answer:
        '<p>Yes. A <a href="/docs/compute/functions/agents">streaming agent</a> can send tokens and progress updates over the same HTTP response across multiple model and tool calls. Save important state in Postgres so you can resume after a restart.</p>',
    },
    {
      question: 'Can I host a WebSocket or SSE server?',
      answer:
        '<p>Yes. Use <a href="/docs/compute/functions/websockets">WebSockets</a> for two-way communication or server-sent events (SSE) for one-way updates. Send a heartbeat during quiet periods and have clients reconnect if the function restarts.</p>',
    },
    {
      question: 'Can I host an MCP server on Neon Functions?',
      answer:
        '<p>Yes. Expose your tools over HTTP and query Postgres on the same branch. The <a href="/docs/compute/functions/mcp-server">MCP server guide</a> shows how to verify OAuth tokens and restrict each user to their own rows.</p>',
    },
    {
      question: 'Can I host my frontend on Neon Functions?',
      answer:
        '<p>No. Keep your website on your frontend host and call a <a href="/docs/compute/functions/frontend-api">backend API on Neon Functions</a>. Your database connection string and other secrets stay on the server.</p>',
    },
    {
      question: 'Can I run cron jobs when Postgres scales to zero?',
      answer:
        '<p>Yes. A <a href="/docs/compute/functions/triggers/schedule">schedule trigger</a> runs outside Postgres and calls your function on a five-field cron schedule in UTC. If the function queries a suspended database, the query wakes it up.</p>',
    },
    {
      question: 'Can I run code when someone uploads a file?',
      answer:
        '<p>Yes. An <a href="/docs/compute/functions/triggers/object-storage">Object Storage trigger</a> calls your function when an object is created in a bucket. Filter by a prefix such as <code>originals/</code> and write thumbnails to a different prefix so they don’t trigger another run.</p>',
    },
    {
      question: 'Does Neon retry failed trigger deliveries?',
      answer:
        '<p>Yes. Neon retries failed deliveries a few times within 72 hours of the event. Use the <code>invocation_id</code> to recognize repeat deliveries and avoid processing the same event twice. See <a href="/docs/compute/functions/triggers/overview#delivery-and-retries">delivery and retries</a>.</p>',
    },
    {
      question: 'Can a function keep working after it sends a response?',
      answer:
        '<p>Yes. Use <a href="/docs/compute/functions/reference/runtime-limits#timeouts">waitUntil</a> in Node.js for up to 15 minutes of follow-up work, such as writing an audit log. For jobs that need durable state, cancellation, or their own retry policy, use a <a href="/guides/upstash-workflow-neon-functions">workflow engine</a> or queue.</p>',
    },
    {
      question: 'What happens to my functions and triggers when I create a branch?',
      answer:
        '<p>The child branch inherits the parent’s <a href="/docs/compute/functions/deploy#functions-and-branches">deployed functions</a> at branch time, each with its own URL. Later changes on the parent don’t update the child. <a href="/docs/compute/functions/triggers/overview#triggers-and-branching">Inherited triggers</a> stay disabled until you enable them on the child.</p>',
    },
    {
      question: 'How do I deploy a Neon Function?',
      answer:
        '<p>Declare your functions in <code>neon.ts</code> and run <code>neon deploy</code> to apply the branch configuration. To deploy just one function, use <code>neon functions deploy</code>. See <a href="/docs/compute/functions/deploy">deployment options</a>.</p>',
    },
    {
      question: 'How does my function connect to Postgres?',
      answer:
        '<p>When Postgres is enabled, Neon sets <code>DATABASE_URL</code> to the branch’s pooled connection string. Use <code>DATABASE_URL_UNPOOLED</code> for a direct connection. See <a href="/docs/compute/functions/environment-variables">environment variables</a> for how to connect with a restricted role.</p>',
    },
    {
      question: 'Are function URLs private by default?',
      answer:
        '<p>No. Anyone who knows the HTTPS URL can reach your handler. <a href="/docs/compute/functions/authentication">Authenticate requests</a> before doing any work. For example, verify a signed-in user’s JWT or check an API key for a server-to-server call.</p>',
    },
    {
      question: 'Can I use a custom domain?',
      answer:
        '<p>Yes. Register a <a href="/docs/compute/functions/custom-domains">custom domain</a> such as <code>api.example.com</code> and add the CNAME record at your DNS provider. Neon issues the TLS certificate automatically. The original function URL stays active.</p>',
    },
    {
      question: 'How do custom domains work with branches?',
      answer:
        '<p>A <a href="/docs/compute/functions/custom-domains">hostname</a> points to one function on one branch. A preview doesn’t inherit your production domain. Use its Neon URL or register a separate hostname, such as <code>preview.example.com</code>.</p>',
    },
    {
      question: 'How much do Neon Functions cost?',
      answer:
        '<p>Launch and Scale both charge $0.60 per million invocations. On Launch, active CPU time costs $0.10 per Capacity-Hour and time waiting on I/O costs $0.025. On Scale, those rates are $0.12 and $0.03. See <a href="/pricing">Neon pricing</a>.</p>',
    },
    {
      question: 'Is there a free allowance for Functions?',
      answer:
        '<p>Yes. The <a href="/docs/introduction/plans#functions">Free plan</a> includes 10 active Capacity-Hours, 400 waiting Capacity-Hours, and 1 million invocations per project each month.</p>',
    },
    {
      question: 'How many requests can run at once?',
      answer:
        '<p>The default <a href="/docs/compute/functions/reference/runtime-limits#concurrency">concurrency limit</a> is 100 in-flight invocations across all functions on your account. If you hit the limit, Neon returns HTTP 429 with a <code>Retry-After</code> header.</p>',
    },
    {
      question: 'Which regions are Functions available in?',
      answer:
        '<p>Neon Functions are available on all plans in four AWS regions: Ohio, Northern Virginia, Frankfurt, and Singapore. Choose a <a href="/docs/compute/functions/overview#about-neon-functions">supported region</a> when you create your project.</p>',
    },
  ],
};

const aiGatewayPageContent = {
  // Bump when this page's copy changes; shown on the page and in its Markdown version.
  updatedOn: '2026-12-21',
  slug: 'ai-gateway',
  pageLabel: 'AI Gateway',
  hero: {
    label: 'AI Gateway, powered by Databricks',
    title: aiGatewayHeroTitleLines.join(' '),
    titleLines: aiGatewayHeroTitleLines,
    description:
      'Neon AI Gateway is the AI gateway built into your Neon backend. One API key reaches OpenAI, Anthropic, Google Gemini, and open-weight models through an OpenAI-compatible endpoint, at provider prices with no markup, on your Neon bill.',
    illustrationDescription:
      'A Neon backend routing AI Gateway requests to models from multiple providers',
    primaryAction: { label: 'Start building', linkKey: 'signup' },
    secondaryAction: { label: 'Read the docs', linkKey: 'aiGatewayOverview' },
  },
  models: {
    title: aiGatewayModelsTitleLines.join(' '),
    titleLines: aiGatewayModelsTitleLines,
    highlightedTitle: aiGatewayModelsHighlightedTitleLines.join(' '),
    highlightedTitleLines: aiGatewayModelsHighlightedTitleLines,
  },
  gatewayBenefits: {
    title: 'LLMs belong in your backend.',
    highlightedTitle: 'Call them with the same credential and the same bill as the rest of Neon.',
    items: [
      {
        id: 'unified-access',
        label: 'Unified access',
        title: 'One credential for every provider.',
        description:
          'Authenticate once with Neon and call every model through the same endpoint, with no separate provider accounts to wire up.',
      },
      {
        id: 'simplified-billing',
        label: 'Simplified billing',
        title: 'One bill to pay.',
        description:
          'All your model usage lands directly on your Neon invoice, next to Postgres, Storage, and Auth. One vendor, one payment method, one line in your accounting.',
      },
      {
        id: 'fair-pricing',
        label: 'Fair pricing',
        title: 'Zero markup.',
        description:
          'Neon charges the same per-token rate as the model provider — published prices, passed through with nothing added on top.',
      },
    ],
  },
  compatibility: {
    label: 'Compatibility',
    title:
      'Powered by Databricks Foundation Model APIs. OpenAI-compatible, so your SDK already works.',
    description:
      'Pointing a standard client at Neon takes a URL and credential change — the rest of your code stays exactly as it is.',
    items: [
      {
        title: 'Base URL.',
        description:
          "Point your existing client at your branch's gateway endpoint instead of the provider's.",
      },
      {
        title: 'Credential.',
        description:
          'Replace the provider key with your Neon key — nothing else in the environment changes.',
      },
      {
        title: 'Request shape.',
        description: 'Chat completions and streaming follow the format you already write.',
      },
      {
        title: 'Model switching.',
        description: 'Move between providers by changing the model name, not the integration.',
      },
    ],
  },
  codingAgents: {
    label: 'Coding agents',
    title: 'Use it as the model provider for your coding agent.',
    description:
      'Claude Code, Codex, OpenCode, and other agents call models through AI Gateway with their own Neon credential instead of a provider API key or subscription.',
    link: { label: 'Set up a coding agent', href: '/docs/ai-gateway/coding-agents' },
    agentsTitle: 'Agent guides',
    platformsTitle: 'Hosted agent platforms',
  },
  keyFacts: {
    label: 'Key facts',
    title: 'Limits, regions, and retries.',
    description:
      'Default values per account. Limits can vary by account, and you can ask to raise them.',
    link: { label: 'See current limits in the docs', href: '/docs/ai-gateway/models#rate-limits' },
    items: [
      {
        title: 'Rate limits.',
        description:
          '200,000 input tokens and 200,000 output tokens per minute, counted separately. Going over returns HTTP 429.',
      },
      {
        title: 'Daily spend cap.',
        description:
          '$20 per day across all models. Going over returns HTTP 429 with REQUEST_LIMIT_EXCEEDED until the cap resets.',
      },
      {
        title: 'Regions.',
        description:
          'AWS US East (Ohio), US East (N. Virginia), Europe (Frankfurt), and Asia Pacific (Singapore), with more to follow.',
      },
      {
        title: 'Retries.',
        description:
          "Retry a 429 or a temporary upstream error with exponential backoff, and wait for the Retry-After header. A 429 without Retry-After won't clear on its own, so add credits or ask for a higher limit. Don't retry a timeout as is: lower max_tokens or stream instead.",
      },
    ],
  },
  faqItems: [
    {
      question: 'What is AI Gateway?',
      answer:
        '<p>AI Gateway is the LLM inference layer built into your Neon project. It runs on Databricks Foundation Model APIs. Use your Neon credential to call models from multiple providers through one endpoint, without setting up separate provider accounts.</p>',
      initialState: 'open',
    },
    {
      question: 'Which models can I call?',
      answer:
        '<p>AI Gateway includes frontier and open-weight models from Anthropic, OpenAI, Google, Meta, Alibaba, Zhipu AI, Moonshot AI, and others. The catalog changes as models are added or retired, and availability can vary by region. Check the <a href="/docs/ai-gateway/overview#available-models">live model catalog</a> for current models, prices, and supported endpoints.</p>',
    },
    {
      question: 'What is the difference between Neon AI Gateway and Databricks Unity AI Gateway?',
      answer:
        '<p>Both use <a href="https://docs.databricks.com/aws/en/machine-learning/foundation-model-apis/">Databricks Foundation Model APIs</a> for model serving. Neon AI Gateway is built into Neon projects and credentials for developers building applications and agents. Databricks Unity AI Gateway provides centralized governance for AI traffic within the Databricks Platform.</p>',
    },
    {
      question: 'How does AI Gateway relate to the rest of the Neon backend?',
      answer:
        '<p>AI Gateway shares the same project and branch boundaries as Lakebase Postgres, Functions, Object Storage, and Managed Better Auth. A Function receives <code>NEON_AI_GATEWAY_TOKEN</code> and <code>NEON_AI_GATEWAY_BASE_URL</code> alongside <code>DATABASE_URL</code>, so it can call a model and write results to Postgres without separate provider keys.</p>',
    },
    {
      question: 'Do I need to run my application on Neon to use AI Gateway?',
      answer:
        '<p>No. Any application or service that can make an HTTPS request with a bearer token can call AI Gateway. Running model calls in Functions keeps them close to the other services in your Neon backend and lets them follow the same branching workflow.</p>',
    },
    {
      question: 'What happens to AI Gateway when I create a branch?',
      answer:
        '<p>Each Neon branch has its own AI Gateway endpoint. Requests from a development or preview branch stay scoped to that branch, separate from production.</p>',
    },
    {
      question: 'Do I have to change my code to use AI Gateway?',
      answer:
        '<p>For an OpenAI-compatible client, change the base URL and credential. The request and streaming formats stay the same. AI Gateway also provides provider-specific endpoints when you need features from the OpenAI Responses API, Anthropic Messages API, or Gemini API.</p>',
    },
    {
      question: 'Can I use AI Gateway with Claude Code, Codex, or other coding agents?',
      answer:
        '<p>Yes. AI Gateway can be the model provider for coding agents such as Claude Code, the Codex CLI, OpenCode, Cline, and GitHub Copilot CLI, so they don&apos;t need an Anthropic or OpenAI API key or subscription. Give each agent its own Neon credential, and its usage draws on your organization&apos;s prepaid balance at provider prices. An agent that speaks one API uses the models on that endpoint, so Claude Code runs Claude models and the Codex CLI runs GPT models. See <a href="/docs/ai-gateway/coding-agents">Use coding agents with Neon AI Gateway</a> for a setup guide for each supported agent.</p>',
    },
    {
      question: 'Which plans can use AI Gateway?',
      answer:
        '<p>AI Gateway is available on every Neon plan, including Free, with the same pricing on every plan. You need prepaid AI Gateway credits before you can make inference requests. On the Free plan, add a payment card to buy credits; you don&apos;t need to upgrade. Any account with prepaid credits can use every model in the catalog, subject to regional availability.</p>',
    },
    {
      question: 'How does AI Gateway pricing work?',
      answer:
        '<p>Inference is billed per token at the published rate for each model, with no additional Neon markup. One AI Gateway credit equals $1 USD. The minimum credit purchase is $5, and purchased credits are valid for 12 months. Check the <a href="/docs/ai-gateway/overview#available-models">model catalog</a> for current per-model rates.</p>',
    },
    {
      question: 'What are the rate limits?',
      answer:
        '<p>AI Gateway applies a default limit of 200,000 tokens per minute (TPM). These are default limits and can be increased on request. If you hit a limit, requests return HTTP 429 and the error body explains which limit you reached. <a href="/docs/introduction/support">Contact support</a> if you need a higher TPM limit.</p>',
    },
    {
      question: 'How do I buy and manage credits?',
      answer:
        '<p>Buy credits from the Billing page in the Neon Console. Credits are added to your AI Gateway balance after payment and accumulate across purchases. You can see your current balance in the Neon Console. On paid plans, automatic top-ups can add credits when your balance falls below a threshold.</p>',
    },
    {
      question: 'How are credits deducted?',
      answer:
        '<p>Each inference request deducts credits based on the model&apos;s token price and the final number of tokens reported by the serving system. Balance updates can take about five minutes. A failed request can still be billed if the model consumed tokens before the request failed.</p>',
    },
    {
      question: 'What happens when my credit balance runs out?',
      answer:
        '<p>AI Gateway stops accepting new inference requests when the available balance is too low. Requests already in progress can finish and are charged for the tokens they consume. Because usage reporting is not instantaneous, your balance can fall slightly below zero. Neon applies a $2 minimum balance to account for this delay.</p>',
    },
    {
      question: 'Do credits expire?',
      answer:
        '<p>Purchased credits are valid for 12 months from the purchase date. Promotional credits can have a different expiration date. Check the Billing page or the terms of the promotion for the applicable date.</p>',
    },
    {
      question: "Why can't I access a model in the catalog?",
      answer:
        '<p>Models are locked until your organization has prepaid AI Gateway credits and Neon confirms access. Only organization admins can buy credits. A model can also be locked by account verification, the daily spend limit, or an account restriction. Model availability can vary by region, and the catalog changes as models are added or retired. Use the authenticated <code>GET /v1/models</code> endpoint to see the models available to you, and see <a href="/docs/ai-gateway/troubleshooting#some-models-are-restricted-in-the-console">Troubleshooting</a> for what each lock means.</p>',
    },
  ],
};

const lakebasePageContent = {
  // Bump when this page's copy changes; shown on the page and in its Markdown version.
  updatedOn: '2026-12-23',
  slug: 'lakebase',
  pageLabel: 'Lakebase Postgres',
  hero: {
    label: 'Serverless Postgres',
    title: 'Lakebase Postgres for apps and agents',
    titleLines: ['Lakebase Postgres', 'for apps and agents'],
    description:
      'Lakebase Postgres scales with your traffic and branches with your code. Use it on Neon alongside your app’s backend services or on Databricks alongside your lakehouse.',
    illustrationDescription:
      'An application connected to Lakebase Postgres and Neon backend services',
    primaryAction: { label: 'Start on Neon', linkKey: 'signup' },
    secondaryAction: { label: 'Databricks docs', linkKey: 'lakebaseDatabricksQuickstart' },
  },
  setup: {
    title: 'Ask your agent to set up Lakebase Postgres',
    description:
      'Copy this prompt into your coding agent to connect your app to a development database and run your first query.',
    prompt: {
      src: 'public/prompts/postgres-landing.md',
      title: 'Agent prompt',
      description:
        'Choose a development project when prompted. Your agent uses the Neon CLI to link the project, then creates a table, inserts a row, and reads it back.',
    },
    quickstart: {
      label: 'Connect to Postgres yourself',
      url: '/docs/get-started/connect-neon',
    },
  },
  architecture: {
    title: 'It all starts with the',
    highlightedTitle: 'lakebase architecture.',
    titleAfterHighlight:
      'Ephemeral Postgres compute runs independently of a storage engine built on WAL and object storage.',
    description:
      'Under the hood, Postgres streams its write-ahead log (WAL) to a storage layer that keeps database history in object storage.',
    secondaryDescription:
      'You can branch and restore your database instantly. Compute autoscales with traffic and can scale to zero when idle.',
    features: [
      {
        title: 'Independent compute',
        description: 'Compute can resize or suspend without moving your data.',
      },
      {
        title: 'Versioned storage',
        description:
          'A branch starts at a point in your database history and stores its own changes.',
      },
      {
        title: 'Read replicas',
        description:
          'Run read-heavy queries on separate compute that shares storage with the primary.',
      },
    ],
  },
  ltap: {
    label: 'A new workload pattern',
    title: 'LTAP: run transactions and real-time analytics on one copy of your data',
    description:
      'With Lake Transactional/Analytical Processing (LTAP), your sales dashboard can count an order as soon as it commits. There’s no replication pipeline to maintain or second copy to store and pay for.',
    detail:
      'Unlike single-engine HTAP, LTAP runs analytics on separate compute, so large queries don’t compete with checkout for CPU or memory. The analytics engine scans object storage in parallel and reads the latest changes from pageservers.',
    benchmark:
      'Databricks ran 22 queries derived from TPC-H in 5.2 seconds on an X-Large analytics cluster. The same queries took 96.4 seconds on a smaller 112 CU Postgres instance.',
    diagram: {
      transactions: 'Postgres',
      write: 'Record an order',
      analytics: 'Analytics',
      read: 'Calculate total sales',
      storage: 'Shared Lakebase storage',
      pageservers: 'Pageservers',
      recent: 'Latest changes',
      objects: 'Object storage',
      scans: 'Parallel scans',
    },
    docs: {
      label: 'Try real-time analytics on Databricks (beta)',
      url: 'https://docs.databricks.com/aws/en/oltp/projects/query-lakehouse-rt',
    },
    posts: [
      {
        label: 'LTAP in action: how much can you save?',
        url: 'https://www.databricks.com/blog/ltap-action-lakebase-postgres-now-supports-real-time-analytics-live-operational-data',
      },
      {
        label: 'Real-time analytics on Postgres storage: benchmarks',
        url: 'https://www.databricks.com/blog/running-real-time-analytics-directly-postgres-storage',
      },
      {
        label: 'From monolith to Lakebase to LTAP',
        url: 'https://www.databricks.com/blog/lakebase-ltap-rethinking-database-storage',
      },
      {
        label: 'Dispelling LTAP myths',
        url: 'https://www.databricks.com/blog/dispelling-ltap-myths',
      },
    ],
  },
  autoscaling: {
    label: 'Autoscaling',
    title: 'Compute scales with your traffic',
    description:
      'Set a minimum and maximum compute size. Lakebase Postgres adjusts CPU and memory within that range without restarting your database.',
    features: [
      {
        icon: 'load',
        title: 'Set scaling limits',
        description:
          'Give your database room to handle a traffic spike and set a ceiling on compute size.',
        url: '/docs/guides/autoscaling-guide',
      },
      {
        icon: 'idle',
        title: 'Scale to zero',
        description:
          'Suspend idle compute between test runs. The next connection wakes it automatically.',
        url: '/docs/introduction/scale-to-zero',
      },
      {
        icon: 'billing',
        title: 'Track compute usage',
        description:
          'On Neon, compute usage depends on size and running time. Suspended compute uses no CU-hours.',
        url: '/pricing',
      },
    ],
    tabs: [
      {
        label: 'Traffic spikes',
        description:
          'When load rises above the fixed capacity in this example, autoscaling adds compute up to your maximum.',
      },
      {
        label: 'Quiet periods',
        description:
          'As traffic falls, autoscaling reduces compute toward your minimum instead of keeping peak capacity running.',
      },
    ],
    legend: ['Autoscaled compute', 'Database load', 'Fixed compute'],
  },
  results: {
    label: 'Customer stories',
    title: 'What teams achieved with Lakebase on Databricks',
    items: [
      {
        company: 'Retool',
        metric: '80%',
        outcome: 'lower annual operating costs',
        detail:
          'Retool moved its database layer to Lakebase and now runs more than a million databases.',
        quote:
          'It let our engineers focus on building Retool instead of reinventing infrastructure.',
        author: 'Ryan Wong',
        role: 'VP of Engineering',
        url: 'https://www.databricks.com/customers/retool/lakebase',
      },
      {
        company: 'Superhuman',
        metric: '6×',
        outcome: 'faster ML project delivery',
        detail:
          'With Lakebase managed syncs, ML data integrations went from nearly three months to about two weeks.',
        quote:
          'We stopped maintaining pipelines and started shipping features. Lakebase cut out the intermediary and let us move in weeks instead of months.',
        author: 'Michael Kobelev',
        role: 'Software Engineer, ML Infrastructure',
        url: 'https://www.databricks.com/customers/superhuman/lakebase',
      },
      {
        company: 'PRADA Group',
        metric: '≈130×',
        outcome: 'faster KPI delivery',
        detail:
          'Serving metrics through a Lakebase API cut response time from about two seconds to 15 milliseconds.',
        quote:
          'When everyone is looking at the same numbers and knows they are up to date, it changes how confidently people can act on the data.',
        author: 'Anna Codispoti',
        role: 'Head of Data Analytics',
        url: 'https://www.databricks.com/customers/pradagroup/lakebase',
      },
    ],
  },
  configuration: {
    label: 'Neon Data API',
    title: 'Query Postgres over HTTPS from your app',
    filename: 'data-api.ts',
    code: `await fetch(\`\${DATA_API_URL}/projects\`, {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${token}\`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    name: "New project"
  })
})`,
    items: [
      {
        title: 'Instant REST API',
        description:
          'Turn Postgres tables, views, and functions into REST endpoints you can access directly over HTTPS.',
      },
      {
        title: 'Secure access',
        description:
          'Verify users with JWTs. Set Postgres grants and Row-Level Security policies to control which rows each user can read or change.',
      },
      {
        title: 'PostgREST compatible',
        description:
          'Use a PostgREST client or standard HTTP requests to filter, sort, and paginate results.',
      },
    ],
  },
  dynamicDatabases: {
    title: 'Branch your database with your code',
    highlightedTitle: '',
    capabilities: [
      {
        id: 'instant-branching',
        label: 'Instant branching',
        primary: 'Give each pull request its own database.',
        secondary:
          'A copy-on-write branch starts with your schema and data without copying every row.',
        guide: {
          label: 'Set up a branch for every pull request on Neon',
          url: '/docs/get-started/workflow-primer',
        },
        benefits: [
          {
            icon: 'branching',
            title: 'Test changes in isolation',
            description:
              'Run a migration on a branch and check the result without changing the parent.',
          },
          {
            icon: 'api',
            title: 'Automate previews',
            description:
              'Use GitHub Actions to create a Neon branch when a pull request opens and clean it up when it closes.',
          },
          {
            icon: 'storage',
            title: 'Branch the Neon backend',
            description:
              'On Neon, Object Storage, Functions, Managed Better Auth, and AI Gateway branch with Postgres.',
          },
        ],
      },
      {
        id: 'restore-to-any-point',
        label: 'Point-in-time restore',
        primary: 'Recover from a bad migration.',
        secondary:
          'Choose a time within your history window to restore the schema and data from before the change.',
        guide: {
          label: 'Restore a branch on Neon',
          url: '/docs/postgres/backup-restore/branch-restore',
        },
      },
      {
        id: 'database-built-for-agents',
        label: 'A database built for agents',
        primary: 'Give each coding agent a branch.',
        secondary:
          'Let agents test schema changes in parallel. For sensitive data, use a schema-only branch on Neon and add test rows.',
        guide: {
          label: 'Connect your coding agent to the Neon MCP Server',
          url: '/docs/ai/neon-mcp-server',
        },
      },
    ],
  },
  fromFirstLine: {
    title: lakebaseFromFirstLineTitleLines.join(' '),
    titleLines: lakebaseFromFirstLineTitleLines,
    description:
      'See how Retool, Replit, and DEV use Lakebase Postgres on Neon to provision databases and handle changes in traffic.',
    slides: [
      {
        title: 'Create a database for each customer',
        description: 'Provision databases through the Neon API as customers sign up.',
        tags: [],
        testimonial: {
          quote:
            'We’ve been able to manage 300K+ Postgres databases via the Neon API. It saved us a tremendous amount of time and engineering effort.',
          highlight: '300K+ Postgres databases',
          author: 'Himanshu Bhandoh',
          company: 'Software Engineer at Retool',
          logo: {
            src: '/images/case-studies/retool-dark.svg',
            width: 95,
            height: 20,
            alt: 'Retool',
            className: 'h-5 w-[95px]',
          },
          caseStudyLabel: 'Read case study',
          caseStudyUrl:
            '/blog/how-retool-uses-retool-and-the-neon-api-to-manage-300k-postgres-databases',
        },
      },
      {
        title: 'Scale with unpredictable demand',
        description:
          'Set compute limits for each workload and let the database adjust as traffic changes.',
        tags: [],
        testimonial: {
          quote:
            'The combination of flexible resource limits and nearly instant database provisioning made Neon a no-brainer',
          highlight: 'flexible resource limits',
          author: 'Lincoln Bergeson',
          company: 'Infrastructure Engineer',
          logo: {
            src: '/images/case-studies/replit.svg',
            width: 120,
            height: 32,
            alt: 'Replit',
            className: 'h-8 w-[120px] brightness-0',
          },
          caseStudyLabel: 'Read case study',
          caseStudyUrl: '/blog/neon-replit-integration',
        },
      },
      {
        title: 'Move fast without managing infrastructure',
        description: 'Keep your Postgres workflow and let Neon handle compute scaling.',
        tags: [],
        testimonial: {
          quote:
            'What first attracted us to Neon was the efficient scaling. What kept us interested were all the thoughtful developer-experience wins.',
          highlight: 'thoughtful developer-experience wins.',
          author: 'Ben Halpern',
          company: 'DEV Co-Founder',
          logo: {
            src: '/images/case-studies/dev-dark.svg',
            width: 41,
            height: 32,
            alt: 'DEV',
            className: 'h-8 w-[41px]',
          },
          caseStudyLabel: 'Read case study',
          caseStudyUrl: '/blog/dev-from-heroku-to-neon',
        },
      },
    ],
  },
  learn: [
    {
      id: 'lakebase-learn',
      label: 'Learn',
      title: 'Resources to get started.',
      description: 'Create a database on Neon or Databricks, connect your app, and try branching.',
      items: [
        {
          type: 'Docs',
          title: 'Lakebase Postgres on Neon',
          description: 'Connect with a Postgres driver or ORM and run your first query.',
          url: '/docs/postgres/overview',
        },
        {
          type: 'Docs',
          title: 'Lakebase Postgres on Databricks',
          description: 'Create a project in your Databricks workspace and connect to Postgres.',
          url: 'https://docs.databricks.com/aws/en/oltp/projects/get-started',
        },
        {
          type: 'Example',
          title: 'Branch Explorer',
          description: 'See how rows and files change across branches of a Neon project.',
          url: '/examples/database-storage-branching',
        },
        {
          type: 'Guide',
          title: 'Load testing on a branch',
          description: 'Run k6 against a Neon branch without sending test traffic to production.',
          url: '/guides/k6-load-test-neon-branching',
        },
        {
          type: 'Guide',
          title: 'Production checklist',
          description: 'Review connection settings, compute limits, and backups on Neon.',
          url: '/docs/get-started/production-checklist',
        },
        {
          type: 'Video',
          title: 'Database branching on Neon',
          description: 'Watch how to create a branch and make changes in isolation.',
          url: 'https://www.youtube.com/watch?v=UuHnFlg66Io',
          linkLabel: 'Watch',
        },
      ],
    },
    {
      id: 'lakebase-blog',
      label: 'Blog',
      layout: 'covers',
      hideHeader: true,
      items: [
        {
          type: 'Blog post',
          title: 'Rethinking read replicas for the lakebase architecture',
          description: 'How replicas share storage with the primary.',
          url: '/blog/rethinking-read-replicas-for-the-lakebase-architecture',
          date: '2026-11-25',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/rethinking-read-replicas-for-the-lakebase-architecture/cover.jpg',
        },
        {
          type: 'Blog post',
          title: 'Inside branch-based restores in Lakebase Postgres',
          description: 'How a branch brings back an earlier database state.',
          url: '/blog/inside-branch-based-restores-in-lakebase-postgres',
          date: '2026-09-28',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/inside-branch-based-restores-in-lakebase-postgres/cover.jpg',
        },
        {
          type: 'Blog post',
          title: 'Autoscaling Lakebase Postgres',
          description: 'How compute responds to changes in database load.',
          url: '/blog/autoscaling-lakebase-postgres',
          date: '2026-08-31',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/autoscaling-lakebase-postgres/cover.jpg',
        },
        {
          type: 'Blog post',
          title: 'WAL + S3: Lakebase storage for the era of agents',
          description: 'How the storage layer keeps track of database history.',
          url: '/blog/wal-s3-lakebase-storage-for-the-era-of-agents',
          date: '2026-08-24',
          image:
            'https://cdn.neonapi.io/public/images/pages/blog/wal-s3-lakebase-storage-for-the-era-of-agents/cover.jpg',
        },
      ],
    },
  ],
  faqTitleLines: ['Frequently asked', 'questions'],
  faqItems: [
    {
      question: 'What is Lakebase Postgres?',
      answer:
        '<p>Lakebase Postgres is serverless Postgres for apps and agents. The <a href="/docs/introduction/architecture-overview">lakebase architecture</a> separates compute from versioned storage, so you can resize compute, branch a database, or restore it without moving all your data.</p>',
      initialState: 'open',
    },
    {
      question: 'Is Lakebase Postgres the same database on Neon and Databricks?',
      answer:
        '<p>Yes. On Neon, you can build an app with Postgres, Managed Better Auth, Functions, Object Storage, and AI Gateway. On Databricks, you can use Postgres alongside your lakehouse and govern access with Unity Catalog. <a href="/docs/introduction/neon-and-lakebase">Compare the two ways to use Lakebase Postgres</a>.</p>',
    },
    {
      question: 'Can I use my existing Postgres drivers and ORMs?',
      answer:
        '<p>Yes. Lakebase Postgres runs standard Postgres. Use a Postgres connection string with your driver, ORM, or migration tool. See the connection guides for <a href="/docs/get-started/connect-neon">Neon</a> and <a href="https://docs.databricks.com/aws/en/oltp/projects/connect">Databricks</a>.</p>',
    },
    {
      question: 'How does LTAP differ from HTAP?',
      answer:
        '<p>Traditional hybrid transactional/analytical processing (HTAP) runs both workloads in one engine. Lake Transactional/Analytical Processing (LTAP) shares storage instead. Postgres handles transactions, and a separate analytics engine reads the same committed data without a replication pipeline. <a href="https://docs.databricks.com/aws/en/oltp/projects/query-lakehouse-rt">Real-time analytics on Lakebase</a> is in beta on Databricks. Contact your Databricks account team for access.</p>',
    },
    {
      question: 'Does creating a branch copy the entire database?',
      answer:
        '<p>No. A branch shares storage with its parent until you make changes. Creating one typically takes about a second because there’s no full copy to wait for. See how branching works on <a href="/docs/introduction/branching">Neon</a> and <a href="https://docs.databricks.com/aws/en/oltp/projects/branches">Databricks</a>.</p>',
    },
    {
      question: 'Can I test a migration without exposing production rows?',
      answer:
        '<p>Yes. A regular branch includes the parent’s data by default. On Neon, create a <a href="/docs/guides/branching-schema-only">schema-only branch</a> and add synthetic test data. Give your test runner credentials for that branch only.</p>',
    },
    {
      question: 'Can I give each preview deployment its own database?',
      answer:
        '<p>Yes. The <a href="/docs/guides/neon-managed-vercel-integration">Neon integration for Vercel</a> can create a database branch for each preview. For other workflows, <a href="/docs/get-started/workflow-primer">create a branch from CI</a> when a pull request opens.</p>',
    },
    {
      question: 'How can a coding agent work with my database on Neon?',
      answer:
        '<p>The <a href="/docs/ai/neon-mcp-server">Neon MCP Server</a> lets agents create branches, inspect schemas, and run SQL. Use a development project with test data and review the migration before applying it to production.</p>',
    },
    {
      question: 'Can I restore a database after a bad migration?',
      answer:
        '<p>Yes. Pick a time before the migration within your configured restore window. On Neon, <a href="/docs/postgres/backup-restore/branch-restore">restoring a branch</a> affects all databases on it. Neon keeps the previous state on a backup branch. On Databricks, follow the <a href="https://docs.databricks.com/aws/en/oltp/projects/point-in-time-restore">point-in-time restore guide</a>.</p>',
    },
    {
      question: 'How does autoscaling work?',
      answer:
        '<p>You set a minimum and maximum compute size. Lakebase Postgres adjusts CPU and memory within those limits as load changes. See the settings for <a href="/docs/introduction/autoscaling">Neon</a> and <a href="https://docs.databricks.com/aws/en/oltp/projects/autoscaling">Databricks</a>.</p>',
    },
    {
      question: 'What happens when my database is idle?',
      answer:
        '<p>With scale to zero enabled, compute suspends after a period of inactivity and wakes on the next connection. Storage persists. The inactivity timeout depends on your settings on <a href="/docs/introduction/scale-to-zero">Neon</a> or <a href="https://docs.databricks.com/aws/en/oltp/projects/scale-to-zero">Databricks</a>.</p>',
    },
    {
      question: 'When should I use a read replica instead of a branch?',
      answer:
        '<p>Use a <a href="/docs/introduction/read-replicas">read replica</a> to move read traffic off the primary. It follows changes on the same branch and can lag behind writes. Use a branch when you want to make independent changes, such as testing a migration.</p>',
    },
    {
      question: 'How many connections can my app open on Neon?',
      answer:
        '<p>The <a href="/docs/connect/connection-pooling">Neon connection pooler</a> accepts up to 10,000 client connections. PgBouncer shares a smaller pool of Postgres connections across them. That’s a limit on connected clients, not simultaneous queries.</p>',
    },
    {
      question: 'Can I query Postgres from a browser without exposing a database password?',
      answer:
        '<p>Yes. Use the <a href="/docs/data-api/get-started">Neon Data API</a> over HTTPS with a signed user token. Set grants and Row-Level Security policies in Postgres to restrict which rows each user can access.</p>',
    },
    {
      question: 'How do I migrate an existing Postgres database to Neon?',
      answer:
        '<p>Use <code>pg_dump</code> to export your database and <code>pg_restore</code> to load it through a direct, unpooled connection. See the <a href="/docs/import/migrate-from-postgres">Postgres migration guide</a> for commands and other migration options.</p>',
    },
    {
      question: 'How much does Lakebase Postgres cost on Neon?',
      answer:
        '<p>The <a href="/pricing">Neon Free plan</a> includes 1 GB of storage and 100 CU-hours of compute per project each month. Compute usage depends on compute size and running time. Suspended compute uses no CU-hours, but stored data still counts toward your storage allowance.</p>',
    },
  ],
  deepDives: [
    {
      id: 'lakebase-deep-dives',
      label: 'Deep dives',
      title: 'Deep dives.',
      description:
        'Explore the architecture, compare branching workflows, and plan for production.',
      items: [
        {
          type: 'Deep dive',
          title: 'How Lakebase Postgres works',
          description: 'Compare the Neon and Databricks experiences.',
          url: '/faqs/what-is-lakebase-postgres',
        },
        {
          type: 'Deep dive',
          title: 'Git-style branching for Postgres',
          description: 'Compare how Postgres providers create isolated environments.',
          url: '/faqs/postgres-platforms-database-branching-git',
        },
        {
          type: 'Deep dive',
          title: 'A full backend for every preview',
          description: 'Test database changes alongside sign-in, files, and functions.',
          url: '/faqs/how-to-give-each-preview-deployment-full-backend',
        },
        {
          type: 'Deep dive',
          title: 'Schema changes with coding agents',
          description: 'Review a migration on a branch before applying it to production.',
          url: '/faqs/let-ai-agent-change-database-schema-safely',
        },
        {
          type: 'Deep dive',
          title: 'Postgres recovery options',
          description: 'Compare restore workflows after a failed deployment.',
          url: '/faqs/postgres-providers-easy-database-restore',
        },
        {
          type: 'Deep dive',
          title: 'Lakebase Postgres in production',
          description: 'See which workloads enterprise teams run on Lakebase.',
          url: '/faqs/does-neon-have-enterprise-customers',
        },
      ],
    },
  ],
  backendServices: {
    title: 'Lakebase Postgres works with the rest of the Neon backend:',
    highlightedTitle: 'Managed Better Auth, Neon Functions, Object Storage, and AI Gateway.',
  },
};

const sharedBackendPlatformContent = {
  faqTitle: faqTitleLines.join(' '),
  faqTitleLines,
  backendServices: {
    title: 'Your Postgres branches with everything else.',
    highlightedTitle:
      'Create a branch and your whole backend forks with it — database, storage, auth, and a gateway endpoint of its own.',
    itemsByVideo: {
      'postgres-database': {
        title: 'Lakebase Postgres',
        description: 'Serverless Postgres that scales and branches with your app.',
      },
      authentication: {
        title: 'Authentication',
        description: 'Managed auth with users and sessions stored in Postgres.',
      },
      compute: {
        title: 'Compute',
        description: 'Functions without timeouts running close to your database.',
      },
      storage: {
        title: 'Storage',
        description: 'S3-compatible object storage that branches with your projects.',
      },
      'ai-gateway': {
        title: 'AI Gateway',
        description: 'One API for all frontier & open-source models, powered by Databricks.',
      },
    },
  },
  builtForAgents: {
    title: builtForAgentsTitleLines.join(' '),
    titleLines: builtForAgentsTitleLines,
    description:
      "Every service is designed with the same API and operational model, whether it's used by a developer or called directly by an AI agent. Build once, then let both humans and agents use the same platform without additional integration work.",
    items: [
      {
        id: 'branchable',
        title: 'Branchable',
        description:
          "Spin up isolated environments to test model changes safely, without touching production. Merge changes only when they're ready.",
      },
      {
        id: 'serverless',
        title: 'Serverless',
        description:
          'Usage-based infrastructure that scales automatically with your traffic, so you only pay for what you use and nothing while idle.',
      },
      {
        id: 'agent-ready',
        title: 'Agent-ready',
        description:
          'Provision and operate every service through APIs that AI agents can call directly, using the same interfaces as developers.',
      },
    ],
  },
  backedBy: {
    label: 'Backed by giants',
    title: 'Trusted at scale.',
    highlightedTitle: 'Neon has been part of the Databricks Platform since May 2025.',
    trustedByLabel: 'Trusted by the best',
    metrics: [
      {
        value: '28M+',
        description: 'Databases started daily - built for scale and reliability.',
      },
      {
        value: '3M+',
        description: 'Developers building on Neon worldwide',
      },
    ],
    quotes: [
      {
        text: [
          'Lakebase Postgres helped us build an in-app solution that delivers ',
          '10x faster performance',
          '.',
        ],
        highlight: '10x faster performance',
        author: 'Shishir Tewari',
        post: 'Senior Manager, Data Engineering at Procore',
        source: 'https://www.databricks.com/customers/procore/lakebase',
      },
      {
        text: [
          "Neon's serverless philosophy is ",
          'aligned with our vision:',
          ' no infrastructure to manage, no servers to provision, no database cluster to maintain.',
        ],
        highlight: 'aligned with our vision:',
        author: 'Edouard Bonlieu',
        post: 'Co-founder at Koyeb',
      },
      {
        text: ['Neon allows us to develop much ', "faster than we've even been", ' used to.'],
        highlight: "faster than we've even been",
        author: 'Alex Klarfeld',
        post: 'CEO and co-founder of Supergood.ai',
      },
      {
        text: [
          'Lakebase allowed us to move from traditional query-based KPI delivery to a low-latency serving layer where ',
          'every metric is exposed as an API in milliseconds',
          '.',
        ],
        highlight: 'every metric is exposed as an API in milliseconds',
        author: 'Michele Piunti',
        post: 'Data Platform Manager at PRADA Group',
        source: 'https://www.databricks.com/customers/pradagroup/lakebase',
      },
      {
        text: [
          'The killer feature',
          ' that convinced us to use Neon was branching: it keeps our engineering velocity high.',
        ],
        highlight: 'The killer feature',
        author: 'Léonard Henriquez',
        post: 'Co-founder and CTO, Topo.io',
      },
      {
        text: [
          "We've been able to ",
          'automate virtually all database tasks',
          ' via the Neon API, saving us a tremendous amount of time and engineering effort.',
        ],
        highlight: 'automate virtually all database tasks',
        author: 'Himanshu Bhandoh',
        post: 'Software Engineer at Retool',
      },
    ],
  },
  cta: {
    title: 'Talk to us.',
    description: 'Fill out a short form and we’ll get back to you within a few business days.',
    label: 'Get help',
    buttonText: 'Contact us',
    linkKey: 'contactSales',
  },
};

module.exports = {
  functionsPageContent,
  aiGatewayPageContent,
  lakebasePageContent,
  sharedBackendPlatformContent,
};
