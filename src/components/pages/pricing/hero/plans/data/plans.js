import BACKEND_PRICING from 'constants/backend-pricing';
import LINKS from 'constants/links';

const { objectStorage, functions } = BACKEND_PRICING;

const realtimeFeature = {
  title: 'Realtime (Beta)',
  info: '<p>Free during beta</p><p>Database compute and egress are billed as usual</p>',
  moreLink: { text: 'Read more', href: LINKS.realtime },
};

export default [
  {
    planId: 'free',
    type: 'Free',
    title: '$0',
    subtitle: 'Build and learn free with no time limits and no credit card required.',
    price: 0,
    features: {
      database: {
        title: 'Lakebase Postgres',
        features: [
          {
            title: '100 projects',
            info: '<p>A project is a top-level container<br/> for your database environment.</p>',
            moreLink: { text: 'Read more', href: '#what-is-a-project' },
          },
          {
            title: '100 CU-hrs monthly per project',
            info: '<p>CU-hour = CU x active hours</p><p>1 CU ≈ 4 GB RAM</p>',
            moreLink: { text: 'Read more', href: '#compute-usage' },
          },
          {
            title: '1 GB of storage per project',
          },
          {
            title: '5 GB of egress per project',
            info: '<p>Each project gets its own 5 GB per month.</p><p>There is no account-wide egress total.</p>',
            moreLink: { text: 'Read more', href: '#egress' },
          },
          {
            title: 'Sizes up to 2 CU (8 GB RAM)',
          },
          {
            title: 'Unlimited team members',
          },
        ],
      },
      other: {
        title: 'Backend',
        features: [
          { title: 'Managed Better Auth', info: 'Up to 60k MAUs per project' },
          {
            title: `${objectStorage.freeAllowanceGb} GB of Object Storage`,
            info: '<p>5 GB per project included</p>',
          },
          {
            title: 'Functions',
            info: `<p>${functions.free.activeCapacityHours} active capacity-hours per project per month</p><p>${functions.free.waitingCapacityHours} waiting capacity-hours per project per month</p><p>${functions.free.invocations} invocations per project per month</p>`,
          },
          {
            title: 'AI Gateway',
            info: '<p>Add a card and buy prepaid credits. Your plan stays Free.</p><p>Pricing matches model provider list prices (no markup).</p>',
            moreLink: {
              text: 'Full list here',
              href: '/docs/ai-gateway/overview#available-models',
            },
          },
          { ...realtimeFeature, info: '<p>Free during beta</p>' },
        ],
      },
    },
    button: {
      url: LINKS.signup,
      text: 'Try Neon',
      event: 'Hero Free Tier Panel',
    },
  },
  {
    planId: 'launch',
    type: 'Launch',
    title: 'Usage-based',
    highlighted: true,
    hasDynamicPricing: true,
    computeRate: 0.106,
    storageRate: 0.35,
    features: {
      database: {
        title: 'Lakebase Postgres',
        features: [
          {
            title: '100 projects',
            info: '<p>A project is a top-level container<br/> for your database environment.</p>',
            moreLink: { text: 'Read more', href: '#what-is-a-project' },
          },
          {
            title: '$0.106 per CU-hr',
            info: '<p>CU-hour = CU x active hours</p><p>1 CU ≈ 4 GB RAM</p>',
            moreLink: { text: 'Read more', href: '#compute-usage' },
          },
          {
            title: '$0.35 per GB-month',
          },
          {
            title: '500 GB of egress per project',
            info: '<p>Then $0.09/GB. Each project gets its own 500 GB per month.</p>',
            moreLink: { text: 'Read more', href: '#egress' },
          },
          { title: 'Sizes up to 16 CU (64 GB RAM)' },
          { title: '3-day metrics/logs in UI' },
        ],
      },
      other: {
        title: 'Backend',
        features: [
          { title: 'Managed Better Auth', info: 'Up to 1M MAUs per project' },
          {
            title: 'Object Storage',
            info: `<p>$${objectStorage.storageRatePerGbMonth} per GB-month</p>`,
          },
          {
            title: 'Functions',
            info: `<p>$${functions.launch.activeCapacityHourRate} per active capacity-hour</p><p>$${functions.launch.waitingCapacityHourRate} per waiting capacity-hour</p><p>$${functions.launch.invocationRatePerMillion} per million invocations</p>`,
          },
          {
            title: 'AI Gateway',
            info: 'Pricing matches model provider list prices (no markup). Billed as prepaid credits.',
            moreLink: {
              text: 'Full list here',
              href: '/docs/ai-gateway/overview#available-models',
            },
          },
          realtimeFeature,
        ],
      },
    },
    button: {
      url: `${LINKS.console}/app/billing#plans`,
      text: 'Get started',
      theme: 'primary',
      event: 'Hero Launch Panel',
    },
  },
  {
    planId: 'scale',
    type: 'Scale',
    title: 'Usage-based',
    hasDynamicPricing: true,
    computeRate: 0.222,
    storageRate: 0.35,
    features: {
      database: {
        title: 'Lakebase Postgres',
        features: [
          {
            title: '1,000+ projects',
            info: '<p>A project is a top-level container<br/> for your database environment.</p>',
            moreLink: { text: 'Read more', href: '#what-is-a-project' },
          },
          {
            title: '$0.222 per CU-hr',
            info: '<p>CU-hour = CU x active hours</p><p>1 CU ≈ 4 GB RAM</p>',
            moreLink: { text: 'Read more', href: '#compute-usage' },
          },
          {
            title: '$0.35 per GB-month',
          },
          {
            title: '500 GB of egress per project',
            info: '<p>Then $0.09/GB. Each project gets its own 500 GB per month.</p>',
            moreLink: { text: 'Read more', href: '#egress' },
          },
          { title: 'Sizes up to 56 CU (224 GB RAM)' },
          { title: 'SLAs, HIPAA, private network' },
        ],
      },
      other: {
        title: 'Backend',
        features: [
          { title: 'Managed Better Auth', info: 'Up to 1M MAUs per project' },
          {
            title: 'Object Storage',
            info: `<p>$${objectStorage.storageRatePerGbMonth} per GB-month</p>`,
          },
          {
            title: 'Functions',
            info: `<p>$${functions.scale.activeCapacityHourRate} per active capacity-hour</p><p>$${functions.scale.waitingCapacityHourRate} per waiting capacity-hour</p><p>$${functions.scale.invocationRatePerMillion} per million invocations</p>`,
          },
          {
            title: 'AI Gateway',
            info: 'Pricing matches model provider list prices (no markup). Billed as prepaid credits.',
            moreLink: {
              text: 'Full list here',
              href: '/docs/ai-gateway/overview#available-models',
            },
          },
          realtimeFeature,
        ],
      },
    },
    button: {
      url: `${LINKS.console}/app/billing#plans`,
      text: 'Get started',
      theme: 'primary',
      event: 'Hero Scale Panel',
    },
  },
];
