import LINKS from './links';

export const DEFAULT_IMAGE_PATH = '/images/social-previews/index.jpg?updated=2026-05-27';

export default {
  index: {
    title: 'Neon — Postgres backends for apps and agents',
    description:
      'The backend for apps and agents. Build with Lakebase Postgres, Auth, Functions, Storage, and an AI Gateway: instant, branchable, serverless.',
    pathname: '',
    markdownPath: '/index.md',
  },
  about: {
    title: 'About Neon: The Team Building the Backend for Apps and Agents',
    description:
      'Neon builds Lakebase Postgres and the backend for apps and agents. The team includes Postgres contributors, and Neon is part of Databricks.',
    pathname: '',
  },
  aiGateway: {
    title: 'AI Gateway: one API key for OpenAI, Anthropic, and Gemini | Neon',
    description:
      'Neon AI Gateway is an AI gateway built on your Neon backend: one API key for OpenAI, Anthropic, Gemini, and open-weight models, with no markup and one bill.',
    pathname: LINKS.aiGateway,
    markdownPath: `${LINKS.aiGateway}.md`,
  },
  aiGatewayGemini4Neon: {
    title: 'Gemini 4 Neon on Neon AI Gateway | Neon',
    description:
      "Call Google's Gemini 4 Neon from your Neon backend with one credential and no markup. 1M-token context, text, image, video, audio, and PDF input, on the OpenAI-compatible and native Gemini endpoints.",
    pathname: LINKS.aiGatewayGemini4Neon,
  },
  lakebase: {
    title: 'Lakebase Postgres: serverless Postgres on Neon and Databricks',
    description:
      'Build apps with serverless Postgres, instant branching, and autoscaling. See how LTAP runs transactions and real-time analytics on one copy of your data.',
    pathname: LINKS.lakebase,
    markdownPath: `${LINKS.lakebase}.md`,
  },
  aboutUs: {
    title: 'About Neon: The Team Building the Backend for Apps and Agents',
    description:
      'Neon builds Lakebase Postgres and the backend for apps and agents. The team includes Postgres contributors, and Neon is part of Databricks.',
    pathname: LINKS.aboutUs,
  },
  blog: {
    title: 'Neon Blog: Postgres, Backends for Agents, and Product Updates',
    description:
      'Engineering deep dives, product launches, and customer stories from the Neon team, covering Lakebase Postgres, branching, Managed Better Auth, Functions, Object Storage, and AI Gateway.',
    imagePath: '/images/social-previews/blog.jpg',
    pathname: LINKS.blog,
  },
  guides: {
    title: 'Neon Guides: Use Neon With Your Framework, ORM, and Tools',
    description:
      'Step-by-step guides for building with Neon: connect from frameworks and ORMs, add auth, run migrations, deploy functions, and integrate with third-party services.',
    pathname: LINKS.guides,
  },
  faqs: {
    title: 'Neon FAQs: Postgres, Auth, Storage, Functions, and AI Gateway',
    description:
      'Answers to common questions about building on Neon: Lakebase Postgres, Managed Better Auth, Object Storage, Functions, and AI Gateway, plus pricing, plans, and how Neon compares.',
    pathname: LINKS.faqs,
  },
  caseStudies: {
    title: 'Neon Case Studies: How Retool, Replit, and Others Build on the Neon Backend',
    description:
      'Customer stories from teams running on Neon, from Retool managing 300,000+ Postgres databases with one engineer to Replit provisioning a database for every app its agent builds.',
    pathname: LINKS.caseStudies,
    imagePath: '/images/social-previews/case-studies.jpg',
  },
  claimableNeon: {
    title: 'Claimable Neon for agents — Neon',
    description:
      'Let agents provision a temporary Neon project (Lakebase Postgres, Data API, and Managed Better Auth) before a human creates a Neon account.',
    pathname: LINKS.claimableNeon,
  },
  onboardAgentSetup: {
    title: 'Set up your agent for Neon',
    description: 'Paste this prompt into your coding agent to set it up to work with Neon.',
    pathname: LINKS.onboardAgentSetup,
    robotsNoindex: 'noindex',
  },
  functions: {
    title: 'Neon Functions: serverless compute next to Postgres | Neon',
    description:
      'Host APIs, long-running AI agents, and webhooks next to Postgres. Call Neon Functions over HTTP, on a cron schedule, or when a file lands in Object Storage.',
    pathname: LINKS.functions,
    markdownPath: `${LINKS.functions}.md`,
  },
  functionsTemplates: {
    title: 'Neon Function Registry: Templates for Neon Functions',
    description:
      "Open-source function templates, built with tools like Vercel's Chat SDK, Mastra, and TanStack AI, that you or your agent add to a Neon project with one command and start from working code.",
    pathname: LINKS.functionsTemplates,
  },
  examples: {
    title: 'Neon example apps: live demos and source code',
    description:
      'Example apps built on Neon. Try live demos and read the code for Lakebase Postgres, Functions, Object Storage, AI Gateway, Auth and Realtime.',
    pathname: LINKS.examples,
  },
  auth: {
    title: 'Managed Better Auth: sign-in that branches with Postgres | Neon',
    description:
      'Neon runs Better Auth for you. Test sign-in and OAuth on Postgres branches with their own users and sessions. Free for up to 60,000 monthly active users per project.',
    pathname: LINKS.authPage,
    markdownPath: '/md/auth-page.md',
  },
  objectStorage: {
    title: 'Neon Object Storage: S3-compatible storage that branches | Neon',
    description:
      'Neon Object Storage is S3-compatible file storage built into the Neon backend. Buckets branch copy-on-write with Lakebase Postgres, with no AWS account needed.',
    pathname: LINKS.objectStorage,
    markdownPath: `${LINKS.objectStorage}.md`,
  },
  realtime: {
    title: 'Neon Realtime: live SQL queries inside Postgres | Neon',
    description:
      'Neon Realtime turns any SQL query into a live query in Lakebase Postgres. Results update as data changes, joins included, with no separate realtime service.',
    pathname: LINKS.realtimePage,
    markdownPath: `${LINKS.realtimePage}.md`,
    imagePath: '/images/social-previews/realtime.jpg',
  },
  mcpServerStats: {
    title: 'Neon MCP leaderboard: which AI agents use Neon',
    description:
      'Which AI clients and tools active users of the Neon MCP server use each week, including Codex, Claude, ChatGPT, and Cursor.',
    pathname: LINKS.mcpServerStats,
  },
  contactSales: {
    title: 'Contact Neon Sales: Enterprise Plans, Migrations, and Agent Platforms',
    description:
      'Talk to the Neon team about enterprise plans, multi-TB migrations, pricing for agent platforms and database fleets, and compliance requirements such as HIPAA.',
    pathname: LINKS.contactSales,
  },
  useCases: {
    title: 'Neon Use Cases: Full-Stack Apps, Agents, Platforms, Branching, and More',
    description:
      'How teams use Neon: full-stack apps deployed by coding agents, backends for app-generation agents, isolated Postgres for every platform user, a branch per pull request and preview, autoscaling for bursty workloads, and instant restores for multi-TB databases.',
    pathname: LINKS.useCases,
  },
  partners: {
    title: 'Accelerate your business with Neon partnership — Neon',
    description: 'Bring familiar, reliable and scalable Postgres experience to your customers.',
    imagePath: '/images/social-previews/partners.jpg',
    pathname: LINKS.partners,
  },
  pingThing: {
    pathname: LINKS.pingThing,
    robotsNoindex: 'noindex',
  },
  pricing: {
    title: 'Neon Pricing: 100 Free Projects and Monthly Backend Cost Examples',
    description:
      'Neon has no monthly minimum or per-project fee. Example backend costs: $16/month for a side project on Launch. A SaaS with 250,000 monthly active users costs about $577/month on Launch or $932/month on Scale.',
    imagePath: '/images/social-previews/pricing.jpg',
    pathname: LINKS.pricing,
  },
  report: {
    title: 'Impact of Postgres restores survey',
    description:
      'We asked 50 developers managing production Postgres about recovery times and their business impact.',
    pathname: LINKS.restoresSurvey,
    imagePath: '/images/social-previews/report.jpg',
  },
  branching: {
    title: 'Postgres Branching Workflows: Copy a Database in a Second | Neon',
    description:
      'Neon branches copy a Postgres database in about a second at any size, without duplicating storage. Give every developer, pull request, preview, and test run its own branch, and restore to any point in time.',
    imagePath: '/images/social-previews/branching.jpg',
    pathname: LINKS.branching,
    type: 'article',
  },
  storage: {
    title: 'Lakebase Postgres Storage: Bottomless, Copy-on-Write Database Storage',
    description:
      'How Lakebase Postgres separates database storage from compute. Data lives in cloud object storage with copy-on-write history, so you pay for what you store, branch multi-TB databases in seconds, and restore to any point.',
    pathname: LINKS.storage,
  },
  faster: {
    title: 'Faster on Neon: Open Source Demos and Customers Shipping Fast Apps',
    description:
      "Fast apps built on Neon: NextFaster's 400 ms initial page load, Retool's 300,000+ databases managed by one engineer, and Magic Circle's 2M+ game sessions, plus a latency calculator for your stack.",
    pathname: LINKS.faster,
  },
  security: {
    title: 'Neon Security and Compliance: SOC 2 Type II, ISO 27001, GDPR, HIPAA',
    description:
      'Neon is SOC 2 Type II, ISO 27001, and ISO 27701 certified and supports GDPR, CCPA, and HIPAA. Review encryption, access controls, sub-processors, and the Trust Center.',
    imagePath: '/images/social-previews/security.jpg',
    pathname: LINKS.security,
  },
  softwareFactory: {
    title: 'How to build a software factory with AI coding agents | Neon',
    description:
      'Build an AI software factory on Neon. Turn GitHub issues into pull requests with a working template, or give each coding agent an isolated Postgres branch.',
    openGraphTitle: 'Build a software factory with AI coding agents on Neon',
    openGraphDescription:
      'See how Neon teams run software factories. Start with a working GitHub and Sentry template or use the starter prompt to build a branch-per-request workflow.',
    imagePath:
      'https://cdn.neonapi.io/public/images/pages/blog/build-your-first-software-factory/social.png',
    pathname: LINKS.softwareFactory,
    markdownPath: `${LINKS.softwareFactory}.md`,
  },
  startups: {
    title: 'Neon Credits for Startups',
    description:
      'Apply to the Databricks Startup Program and get up to $200K in Neon and Databricks credits. For self-funded and venture-backed startups, including startup accelerator programs.',
    pathname: LINKS.startups,
  },
  tools: {
    title: 'Postgres Upgrade Assessment and Migration Assistant | Neon',
    description:
      'Plan a Postgres major version upgrade or migration: see what changes between versions, catch compatibility issues before you upgrade, and pick the right migration method for your database.',
    pathname: LINKS.tools,
  },
  autoscalingReport: {
    title: 'Neon Autoscaling Report: 2.4x Less Compute for Production Postgres',
    description:
      'What autoscaling does across production databases on Neon: 2.4x less compute and 50% lower cost than provisioning for peak, 4x less compute for read replicas, and 7.5x lower cost for small scale-to-zero workloads.',
    imagePath: '/images/social-previews/compute-autoscaling-report.jpg',
    pathname: LINKS.autoscalingReport,
  },
  error: {
    title: 'Page Is Broken — Neon',
  },
  404: {
    title: 'Page Not Found — Neon',
  },
};

export const getBlogCategoryDescription = (category) => {
  switch (category) {
    case 'company':
      return 'Stay updated on the latest Neon company news and partnership announcements. Explore our blog posts for valuable insights and stay ahead in the world of serverless Postgres.';
    case 'engineering':
      return 'Dive into the technical depths of Neon serverless Postgres. Optimize performance, scalability, and reliability. Explore our cutting-edge approach.';
    case 'community':
      return 'Join the vibrant serverless Postgres community. Engage in discussions, tutorials, and success stories. Connect with developers and industry experts.';
    default:
      return 'Learn about Neon and how it can help you build better with Serverless Postgres by reading our blog posts.';
  }
};
