const scenarios = [
  {
    id: 'side-project',
    name: 'Side project or MVP',
    load: 'Low load',
    cu: 140,
    storage: 1,
    description:
      'An app with its first users, used a few hours a day. Users sign in, upload files, and a few webhooks run in the background.',
    architecture:
      'One project with a production branch that scales to zero when idle, plus short-lived preview branches.',
    specs: [
      {
        label: 'Database',
        value:
          'One Postgres database, 1 GB. Active about 9 hours a day, mostly at 0.25 to 1 CU (≈1 to 4 GB RAM), peaking at 2 CU (≈8 GB RAM). Scales to zero when idle: 140 CU-hours a month.',
      },
      { label: 'Users', value: '1,000 monthly active users, with email and social sign-in.' },
      { label: 'Files', value: '2 GB stored in Object Storage.' },
      { label: 'Functions', value: '100,000 API and webhook calls a month, about 0.25 s each.' },
      { label: 'Egress', value: '10 GB a month.' },
      { label: 'Branches', value: 'Production, plus preview branches that live a few hours.' },
    ],
    functions: '100k API calls of 0.25 s: about 2 active and 5 waiting Capacity-Hours',
    launch: { database: 15.19, objectStorage: 0.05, functions: 0.39, egress: 0, total: 16 },
    scale: null,
  },
  {
    id: 'saas',
    name: 'SaaS with paying users',
    load: 'Intermittent load',
    cu: 190,
    storage: 5,
    description:
      'A small B2B SaaS with steady traffic during the day and background jobs at night. The production database stays on around the clock.',
    architecture:
      'One project with an always-on production branch, plus a staging branch kept all month that scales to zero when nobody is testing.',
    specs: [
      {
        label: 'Database',
        value:
          'One Postgres database, 5 GB. Always on (730 hours a month), mostly at 0.25 CU (≈1 GB RAM), with short bursts to 0.5 CU (≈2 GB RAM): 190 CU-hours a month.',
      },
      { label: 'Users', value: '10,000 monthly active users.' },
      { label: 'Files', value: '25 GB stored in Object Storage.' },
      {
        label: 'Functions',
        value: '1 million API calls and background jobs a month, about 0.25 s each.',
      },
      { label: 'Egress', value: '50 GB a month.' },
      {
        label: 'Branches',
        value: 'Production, plus one staging branch kept all month, used about 30 minutes a day.',
      },
    ],
    functions: '1M API calls of 0.25 s: about 21 active and 49 waiting Capacity-Hours',
    launch: { database: 21.89, objectStorage: 0.58, functions: 3.9, egress: 0, total: 26 },
    scale: null,
  },
  {
    id: 'agent-app',
    name: 'AI agent app, a backend per user',
    load: 'Medium load',
    cu: 720,
    storage: 10,
    description:
      "An AI agent app where each user's agent deploys its own isolated backend (memory, tool results, and files).",
    architecture:
      'One project per creator. Each of the 100 backends has its own Postgres compute that scales to zero when idle. Functions run the agent loop. Usage and prices cover all 100 projects.',
    specs: [
      {
        label: 'Database',
        value:
          '100 separate Postgres databases, 100 MB each (10 GB in total). Each one is active about an hour a day at 0.25 CU (≈1 GB RAM) and idle the rest: 720 CU-hours a month in total.',
      },
      {
        label: 'Users',
        value: '100 creators serving 5,000 monthly active users across all projects.',
      },
      { label: 'Files', value: '50 GB stored in Object Storage.' },
      {
        label: 'Functions',
        value:
          '50,000 agent runs a month of about 20 s each (mostly waiting on model APIs), plus 1 million API calls of about 0.25 s.',
      },
      { label: 'Egress', value: '200 GB a month.' },
      {
        label: 'Branches',
        value:
          'Production, plus one dev branch per project (100 in total) kept all month for versioning, idle most of the time.',
      },
    ],
    functions:
      '50k agent runs of 20 s and 1M API calls of 0.25 s: about 49 active and 299 waiting Capacity-Hours',
    launch: { database: 79.82, objectStorage: 1.15, functions: 12.96, egress: 0, total: 94 },
    scale: { database: 163.34, objectStorage: 1.15, functions: 15.42, egress: 0, total: 180 },
  },
  {
    id: 'production-saas',
    name: 'Production SaaS at scale',
    load: 'High load',
    cu: 3000,
    storage: 500,
    description:
      'A production app with sustained traffic all day, a growing user base, and a team shipping changes through pull requests.',
    architecture:
      'One project with an autoscaling production branch, a staging branch kept all month, and a preview branch for each open pull request.',
    specs: [
      {
        label: 'Database',
        value:
          'One Postgres database, 500 GB. Always on, autoscaling from 3 to 7 CU (≈12 to 28 GB RAM) and averaging about 4 CU (≈16 GB RAM): 3,000 CU-hours a month.',
      },
      { label: 'Users', value: '250,000 monthly active users on Managed Better Auth.' },
      { label: 'Files', value: '1 TB stored in Object Storage.' },
      { label: 'Functions', value: '10 million API calls a month, about 0.25 s each.' },
      { label: 'Egress', value: '750 GB a month.' },
      {
        label: 'Branches',
        value:
          'Production, one staging branch kept all month, and about 2 preview branches open at any time.',
      },
    ],
    functions: '10M API calls of 0.25 s: about 208 active and 486 waiting Capacity-Hours',
    launch: { database: 493, objectStorage: 23, functions: 38.99, egress: 22.5, total: 577 },
    scale: { database: 841, objectStorage: 23, functions: 45.58, egress: 22.5, total: 932 },
  },
  {
    id: 'platform',
    name: 'High-traffic platform',
    load: 'XL load',
    cu: 6000,
    storage: 1000,
    description:
      'A consumer platform with a 1 TB database, heavy file traffic, and a busy API, with compliance and SLA needs.',
    architecture:
      'One project on Scale with an autoscaling production branch, a staging branch kept all month, and a preview branch for each open pull request.',
    specs: [
      {
        label: 'Database',
        value:
          'One Postgres database, 1 TB. Always on, autoscaling from 6 to 14 CU (≈24 to 56 GB RAM) and averaging about 8 CU (≈32 GB RAM): 6,000 CU-hours a month.',
      },
      { label: 'Users', value: '750,000 monthly active users on Managed Better Auth.' },
      { label: 'Files', value: '3 TB stored in Object Storage.' },
      { label: 'Functions', value: '50 million API calls a month, about 0.25 s each.' },
      { label: 'Egress', value: '1 TB a month.' },
      {
        label: 'Branches',
        value:
          'Production, one staging branch kept all month, and about 2 preview branches open at any time.',
      },
    ],
    functions: '50M API calls of 0.25 s: about 1,042 active and 2,431 waiting Capacity-Hours',
    launch: null,
    scale: { database: 1682, objectStorage: 69, functions: 227.92, egress: 45, total: 2024 },
  },
];

export default scenarios;
