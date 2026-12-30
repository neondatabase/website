import LINKS from './links';

export default {
  header: [
    {
      text: 'Product',
      sections: [
        {
          title: 'Core Primitives',
          items: [
            {
              title: 'Lakebase Postgres',
              to: LINKS.lakebase,
              description: 'Serverless Postgres database',
            },
            {
              title: 'Object Storage',
              to: LINKS.objectStorage,
              description: 'S3-compatible storage that branches',
            },
            {
              title: 'Functions',
              to: LINKS.functions,
              description: 'Serverless compute next to your data',
            },
            {
              title: 'Realtime',
              to: LINKS.realtimePage,
              description: 'Live SQL queries and reactive DX',
            },
            {
              title: 'Managed Better Auth',
              to: LINKS.authPage,
              description: 'Authentication built into your database',
            },
            {
              title: 'AI Gateway',
              to: LINKS.aiGateway,
              description: 'One API for frontier and open-source models',
            },
          ],
        },
        {
          title: 'Features',
          items: [
            {
              title: 'Branching',
              to: LINKS.branchYourBackend,
              description: 'Branch your entire backend in seconds',
            },
            {
              title: 'Coding agent tools',
              to: LINKS.agentSetup,
              description: 'MCP server, CLI, and agent skills',
            },
            {
              title: 'Backend as code',
              to: LINKS.backendOverview,
              description: 'Define your backend in one TypeScript file',
            },
            {
              title: 'Autoscaling',
              to: LINKS.autoscaling,
              description: 'Scale with traffic and to zero when idle',
            },
            {
              title: 'Instant restore',
              to: LINKS.instantRestore,
              description: 'Restore Postgres to a point in time',
            },
            {
              title: 'The lakebase architecture',
              to: LINKS.architecture,
              description: 'How serverless Postgres works',
            },
          ],
        },
      ],
    },
    {
      text: 'Solutions',
      sections: [
        {
          title: 'Use cases',
          items: [
            {
              title: 'Full-stack apps',
              to: `${LINKS.useCases}/full-stack-apps`,
              description: 'Build apps with your coding agent',
            },
            {
              title: 'Branching workflows',
              to: `${LINKS.useCases}/branching-workflows`,
              description: 'A copy of production per PR & preview',
            },
            {
              title: 'Bursty workloads',
              to: `${LINKS.useCases}/bursty-workloads`,
              description: 'Autoscale with traffic & pay for what you use',
            },
            {
              title: 'Always-on Postgres',
              to: `${LINKS.useCases}/large-databases`,
              description: 'TB-size DBs that feel like GBs',
            },
            {
              title: 'Software factories',
              to: LINKS.softwareFactory,
              description: 'Turn issues into PRs with coding agents',
              tag: 'New',
            },
          ],
        },
        {
          title: 'Deploy at scale',
          variant: 'cards',
          items: [
            {
              title: 'Agents',
              to: `${LINKS.useCases}/ai-agents`,
              description: 'Backends for agent platforms & app builders',
              graphic: 'agents',
            },
            {
              title: 'Platforms',
              to: LINKS.platforms,
              description: 'Deploy isolated backends for your end users',
              graphic: 'platforms',
            },
          ],
          footerLink: {
            prompt: 'Moving a large database?',
            text: 'Get migration help',
            to: LINKS.migrationAssistance,
          },
        },
      ],
    },
    {
      text: 'Docs',
      to: LINKS.docs,
    },
    {
      text: 'Pricing',
      to: LINKS.pricing,
    },
    {
      text: 'Resources',
      sections: [
        {
          title: 'Learn',
          items: [
            {
              title: 'Blog',
              to: LINKS.blog,
              description: 'Technical posts & product updates',
            },
            {
              title: 'Case studies',
              to: LINKS.caseStudies,
              description: 'Explore customer stories',
            },
            {
              title: 'Changelog',
              to: LINKS.changelog,
              description: 'Product updates',
            },
            {
              title: 'Community',
              to: LINKS.discord,
              description: 'Connect on Discord',
            },
            {
              title: 'Example apps',
              to: LINKS.examples,
              description: 'Live demos and source code',
            },
            {
              title: 'Startups',
              to: LINKS.startups,
              description: 'Build with Neon',
            },
          ],
        },
        {
          title: 'Company',
          items: [
            {
              title: 'About us',
              to: LINKS.aboutUs,
              description: 'The company and the mission',
            },
            {
              title: 'Careers',
              to: LINKS.careers,
              description: 'Join the team',
            },
            {
              title: 'Contact sales',
              to: LINKS.contactSales,
              description: 'Contact sales team',
            },
            {
              title: 'Open source',
              to: LINKS.programsOpenSource,
              description: 'Sponsorships for maintainers',
            },
            {
              title: 'Security',
              to: LINKS.security,
              description: 'Compliance & privacy',
            },
            {
              title: 'Status',
              to: LINKS.status,
              description: 'Service status',
            },
          ],
        },
      ],
    },
  ],
  footer: [
    {
      heading: 'Company',
      items: [
        {
          text: 'About',
          to: LINKS.aboutUs,
        },
        {
          text: 'Blog',
          to: LINKS.blog,
        },
        {
          text: 'Careers',
          to: LINKS.careers,
        },
        {
          text: 'Contact Sales',
          to: LINKS.contactSales,
        },
        {
          text: 'Security',
          to: LINKS.security,
        },
      ],
    },
    {
      heading: 'Resources',
      items: [
        {
          text: 'Docs',
          to: LINKS.docs,
        },
        {
          text: 'Changelog',
          to: LINKS.changelog,
        },
        {
          text: 'Support',
          to: LINKS.support,
        },
        {
          text: 'Community Guides',
          to: LINKS.guides,
        },
        {
          text: 'Example Apps',
          to: LINKS.examples,
        },
        {
          text: 'FAQs',
          to: LINKS.faqs,
        },
        {
          text: 'PostgreSQL Tutorial',
          to: LINKS.postgresqltutorial,
        },
        {
          text: 'Startups',
          to: LINKS.startups,
        },
        {
          text: 'Gemini Neon',
          to: LINKS.aiGatewayGemini4Neon,
        },
      ],
    },
    {
      heading: 'Community',
      items: [
        {
          text: 'Discord',
          to: LINKS.discord,
          icon: 'discord-icon',
        },
        {
          text: 'GitHub',
          to: LINKS.github,
          icon: 'github-icon',
        },
        {
          text: 'X.com',
          to: LINKS.twitter,
          icon: 'x-icon',
        },
        {
          text: 'LinkedIn',
          to: LINKS.linkedin,
          icon: 'linkedin-icon',
        },
        {
          text: 'YouTube',
          to: LINKS.youtube,
          icon: 'youtube-icon',
        },
      ],
    },
    {
      heading: 'Compliance',
      items: [
        {
          text: 'CCPA',
          description: 'Compliant',
          to: LINKS.certCCPA,
        },
        {
          text: 'GDPR',
          description: 'Compliant',
          to: LINKS.certGDPR,
        },
        {
          text: 'ISO 27001',
          description: 'Certified',
          to: LINKS.certISO27001,
        },
        {
          text: 'ISO 27701',
          description: 'Certified',
          to: LINKS.certISO27701,
        },
        {
          text: 'SOC 2',
          description: 'Certified',
          to: LINKS.certSOC2,
        },
        {
          text: 'HIPAA',
          description: 'Compliant',
          to: LINKS.certHIPAA,
          links: [
            {
              text: 'Compliance Guide',
              to: LINKS.hipaaCompliance,
            },
            {
              text: 'Neon’s Sub Contractors',
              to: LINKS.hipaaContractors,
            },
          ],
        },
        {
          text: 'Trust Center',
          to: LINKS.trust,
        },
      ],
    },
  ],
};
