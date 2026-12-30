import BackendScenarios from 'components/pages/pricing/backend-scenarios';
import scenarios from 'components/pages/pricing/backend-scenarios/data/scenarios';
import formatUsd from 'components/pages/pricing/backend-scenarios/format-usd';
import Features from 'components/pages/pricing/features';
import Hero from 'components/pages/pricing/hero';
import Plans from 'components/pages/pricing/plans';
import CTANew from 'components/shared/cta-new';
import Faq from 'components/shared/faq/faq';
import Layout from 'components/shared/layout';
import Logos from 'components/shared/logos';
import VERCEL_URL from 'constants/base';
import LINKS from 'constants/links';
import SEO_DATA from 'constants/seo-data';
import getMetadata from 'utils/get-metadata';
import getPricingUpdatedOn from 'utils/get-pricing-updated-on';

const updatedOn = getPricingUpdatedOn();

export const metadata = getMetadata(SEO_DATA.pricing);

const logos = [
  'eqt',
  'openai',
  'outfront',
  'adobe',
  'genomics',
  'replit',
  'retool',
  'albertsons',
  'akqa',
  'vercel',
  'bcg',
  'wordware',
  'commure',
  'bitso',
  'framer',
];

const CU_CHARTS = {
  140: {
    file: '140-CU-Hours',
    text: 'scales to zero when idle and runs between 0.25 and 2 CU when active',
  },
  190: {
    file: '190-CU-Hours',
    text: 'has scale to zero disabled and stays near 0.25 CU (about 182.5 CU-hours is the always-on minimum)',
  },
  3000: { file: '3000-CU-Hours', text: 'is typical of a database scaling between 3 and 7 CU' },
  6000: { file: '6000-CU-Hours', text: 'is typical of a database scaling between 6 and 14 CU' },
};

const exampleAppAnswer = ({
  name,
  load,
  cu,
  storage,
  description,
  architecture,
  specs,
  functions,
  launch,
  scale,
}) => {
  const plan = launch || scale;
  const chart = CU_CHARTS[cu];
  return `
      <h3 class="mt-6 text-lg text-white font-semibold">${name} (${load})</h3>
      <p>${description}</p>
      <p><strong>Neon setup:</strong> ${architecture}</p>
      <p><strong>Usage:</strong></p>
      <ul>
        ${specs.map(({ label, value }) => `<li><strong>${label}:</strong> ${value}</li>`).join('')}
      </ul>
      <p><strong>Monthly cost on ${launch ? 'Launch' : 'Scale'}:</strong></p>
      <ul>
        <li><strong>Lakebase Postgres:</strong> ${cu.toLocaleString('en-US')} CU-hours and ${storage.toLocaleString('en-US')} GB of storage, ${formatUsd(plan.database)}.</li>
        <li><strong>Managed Better Auth:</strong> included.</li>
        <li><strong>Branches:</strong> $0. No per-branch fee within your plan's included branches; their compute is part of the CU-hours above.</li>
        <li><strong>Object Storage:</strong> ${formatUsd(plan.objectStorage)}.</li>
        <li><strong>Functions:</strong> ${functions}, ${formatUsd(plan.functions)}.</li>
        <li><strong>Egress:</strong> ${plan.egress ? `${formatUsd(plan.egress)} for transfer beyond the 500 GB included in the project` : 'within the 500 GB included per project, $0'}.</li>
        ${launch && scale ? `<li><strong>On Scale:</strong> Lakebase Postgres costs ${formatUsd(scale.database)} and Functions cost ${formatUsd(scale.functions)}. The other line items stay the same.</li>` : ''}
        <li><strong>Total:</strong> ${[launch && `${formatUsd(launch.total)}/month on Launch`, scale && `${formatUsd(scale.total)}/month on Scale`].filter(Boolean).join(', ')}.</li>
      </ul>
      ${
        chart
          ? `<img class="my-4" src="/images/pricing/${chart.file}.webp" alt="" width="640" height="221" loading="lazy" />
      <p>${cu.toLocaleString('en-US')} CU-hours a month ${chart.text}.</p>`
          : ''
      }`;
};

const exampleAppsAnswer = `
      <p><strong>Each estimate covers the entire app for one month, across all projects and branches. Neon has no monthly minimum or per-project fee.</strong> We use 1 TB = 1,000 GB and round line items to the nearest cent and totals to the nearest dollar.</p>
      <p>We use these <a href="${LINKS.docs}/introduction/plans">published rates</a>:</p>
      <ul>
        <li><strong>Lakebase Postgres:</strong> CU-hours × $0.106 (Launch) or $0.222 (Scale), plus storage GB-months × $0.35. Add up compute size × hours running at each size. Suspended compute uses no CU-hours, but storage is still billed.</li>
        <li><strong>Managed Better Auth:</strong> included up to 1M monthly active users per project on paid plans.</li>
        <li><strong>Branches:</strong> $0 means no extra branch fee within the plan allowance (10 per project on Launch, 25 on Scale). The Postgres figures already include branch compute and billable storage.</li>
        <li><strong>Object Storage:</strong> GB-months × $0.023.</li>
        <li><strong>Functions:</strong> active Capacity-Hours × $0.10 (Launch) or $0.12 (Scale), plus waiting Capacity-Hours × $0.025 or $0.03, plus $0.60 per million invocations. API calls are modeled at 0.25 seconds and 30% CPU; agent runs at 20 seconds and 10% CPU.</li>
        <li><strong>Egress:</strong> add up public transfer from Postgres, Object Storage, and Functions in each project. Only the amount above 500 GB per project per month costs $0.09/GB. For example, the production SaaS pays (750 GB − 500 GB) × $0.09 = $22.50.</li>
      </ul>
      <p>Not included in these totals: instant restore history ($0.20/GB-month), snapshots ($0.09/GB-month), branches beyond those included in your plan ($1.50/branch-month), and AI Gateway usage, which is billed from prepaid credits at model provider list prices with no markup. Realtime is free during the beta.</p>
      <p>Here's what each example app uses and what it costs:</p>
      ${scenarios.map(exampleAppAnswer).join('')}
      <p>Your actual costs will vary based on:</p>
      <ul>
        <li>How much your database autoscales and how long it runs before scaling to zero</li>
        <li>Your data size, number of branches, and history window for instant restore</li>
        <li>How long your functions run and how much of that time is spent waiting on I/O</li>
        <li>How much data you store in Object Storage and transfer out</li>
      </ul>
      <p>Neon bills for actual usage, not estimates. Use these examples as reference points, then monitor your usage in the <a href="${LINKS.console}">Neon Console</a>. <a href="${LINKS.billing}">Learn more about how Neon billing works.</a></p>
    `;

const agentApp = scenarios.find(({ id }) => id === 'agent-app');
const productionSaas = scenarios.find(({ id }) => id === 'production-saas');

const faqItems = [
  {
    question: 'What does Neon include besides Postgres?',
    id: 'does-neon-offer-a-backend',
    initialState: 'open',
    answer: `
      <p>Alongside <a href="${LINKS.lakebase}">Lakebase Postgres</a>, every Neon project can use <a href="${LINKS.authPage}">Managed Better Auth</a>, the <a href="${LINKS.dataApi}">Data API</a>, <a href="${LINKS.objectStorage}">Object Storage</a>, <a href="${LINKS.functions}">Functions</a>, <a href="${LINKS.aiGateway}">AI Gateway</a>, and <a href="${LINKS.realtime}">Realtime</a> (in beta). Together they form a backend that runs next to your database: Auth, Object Storage, Functions, and AI Gateway branch with it. Every service is available on every plan, including Free. On Free, AI Gateway needs a card and prepaid credits, and your plan stays Free.</p>
    `,
  },
  {
    question: 'What is a Neon project?',
    id: 'what-is-a-project',
    answer: `
      <p>A <a href="${LINKS.docs}/manage/projects">project</a> in Neon is the top-level container for your environment. Each project includes all branches, with your Postgres databases and (if you deploy them) your Object Storage buckets, Functions, Managed Better Auth endpoints, and AI Gateway access.</p>
    `,
  },
  {
    question: 'What is a CU?',
    answer: `
      <p>A CU (short for Compute Unit) is Neon's way of representing <strong>Postgres database compute size</strong>. Neon databases <a href="${LINKS.autoscaling}">autoscale</a>, and CUs define how much CPU and memory your database is using at any moment. Each CU allocates approximately 4 GB of RAM, along with associated CPU.</p>
    `,
  },
  {
    question: 'What is a CU-hour?',
    id: 'compute-usage',
    answer: `
      <p>A CU-hour is Neon's unit for measuring <strong>Postgres database compute usage</strong>. Because Neon databases scale to zero and autoscale, you're billed only for the database compute resources you actually use. In other words, your monthly database compute usage depends on:</p>
      <ul>
        <li>How many compute endpoints you're running</li>
        <li>How large your compute endpoints are (in CUs)</li>
        <li>How long they run (in hours)</li>
      </ul>
      <p>For a single compute, the calculation works like this:</p>
      <code>Monthly CU-hours = [average CU size] × [number of hours the compute runs in the month]</code>
      <code>Monthly compute cost = [monthly CU-hours] × [CU-hour price]</code>
      <p>The CU-hour price depends on your pricing plan:</p>
      <ul>
        <li>Launch plan: $0.106 per CU-hour</li>
        <li>Scale plan: $0.222 per CU-hour</li>
      </ul>
      <p>Remember that when your database is idle, compute can scale down to zero, so you don't consume CU-hours while it's not running. <a href="${LINKS.billing}">Learn more about Neon's billing.</a></p>
    `,
  },
  {
    question: 'What does 100 CU-hours per project give me on the Free plan?',
    answer: `
      <p>On the Free plan, each project gets 100 CU-hours of <strong>database compute</strong> per month, and compute automatically scales down to zero when idle. What this means in practice:</p>
      <ul>
        <li>You can create up to 100 projects, each with its own independent 100 CU-hour allowance</li>
        <li>CU-hours accrue while compute is running, including idle time before it scales to zero. Suspended compute uses no CU-hours</li>
        <li>Usage is typically spread across short bursts of activity, not continuous runtime</li>
      </ul>
      <p>A realistic example for a single project:</p>
      <ul>
        <li>The database runs at 0.25 CU, the default compute size for Free plan projects, for ~12 hours per day. It scales down to zero the rest of the time</li>
        <li>Over a month, this uses roughly 90 CU-hours (0.25 CU × 12 hours × 30 days), staying within the Free plan limits for that project</li>
        <li>At 0.25 CU, 100 CU-hours covers about 400 hours of active compute, more than half the hours in a month</li>
      </ul>
      <p>This model is designed to make it practical to have many small or intermittent databases (for development, demos, previews, or experiments) without being forced into an upgrade. <a href="${LINKS.blog}/why-so-many-projects-in-the-neon-free-plan">Learn more about our Free plan philosophy.</a></p>
    `,
  },
  {
    question: 'What happens when I hit Free plan limits?',
    id: 'free-plan-limits',
    answer: `
      <p>The Free plan is permanent, not a trial, and doesn't require a credit card. Most limits are per project, and none of them delete your data:</p>
      <ul>
        <li>If a project uses up its 100 CU-hours or 5 GB of network transfer for the month, its compute is suspended until the next billing period. Your other projects keep running, each with its own 100 CU-hours and 5 GB.</li>
        <li>If a project exceeds 1 GB of Postgres storage, or your projects exceed 20 GB in total, operations that increase storage fail until you free space</li>
        <li>Branch creation fails once a project has 10 branches</li>
      </ul>
      <p>Upgrading to a paid plan lifts these limits immediately. If you'd rather not upgrade yet and need more room, <a href="${LINKS.contactSales}">reach out to us</a> about credits. We're happy to support developers and startups.</p>
    `,
  },
  {
    question: 'Can I try Neon without signing up?',
    id: 'claimable-neon',
    answer: `
      <p>Yes. <a href="${LINKS.claimableNeon}">Claimable Neon</a> gives you, or an AI agent working for you, an instant Postgres project with no account and no credit card. Claim it to a Neon account within 72 hours to keep it. Unclaimed projects are capped at 100 MB of storage and 1 GB of network transfer. <a href="${LINKS.docs}/reference/claimable-neon">See the reference.</a></p>
    `,
  },
  {
    question: 'Does Neon pause Free plan projects when they are inactive?',
    id: 'free-plan-inactivity',
    answer: `
      <p>No. Neon doesn't pause Free projects for inactivity, and there's no restore step. When a database is idle, its compute <a href="${LINKS.docs}/introduction/scale-to-zero">scales to zero</a> after 5 minutes and starts again on the next query, typically within a few hundred milliseconds. Your project, data, and connection string stay the same.</p>
      <p>Compute is suspended only if a project uses up its monthly 100 CU-hours or 5 GB of network transfer. It resumes at the start of the next billing period, or as soon as you upgrade. If you hit these limits and need more room, <a href="${LINKS.contactSales}">reach out to us</a> about credits. We're happy to support developers and startups.</p>
    `,
  },
  {
    question: 'Do the backend services use my Free plan CU-hours?',
    id: 'backend-free-plan-cu-hours',
    answer: `
      <p>CU-hours measure Postgres database compute only. Object Storage and Functions have their own Free plan allowances, Managed Better Auth has its own MAU limit, and AI Gateway draws down prepaid credits you buy. The Data API and Realtime run queries against your database, so the database compute they use counts toward your CU-hours like any other query.</p>
    `,
  },
  {
    question: 'How are the example app costs calculated?',
    id: 'workload-cost-estimates',
    answer: exampleAppsAnswer,
  },
  {
    question: 'How do I compare backend costs across providers?',
    id: 'compare-backend-costs',
    answer: `
      <p>Compare the same workload and the same level of isolation. Include plan fees, compute credits, branch lifetimes, monthly active users, file storage, Functions, and egress. Check which allowances apply per project and which apply across the account.</p>
      <p>For example, the <a href="#agent-app">AI agent app</a> runs 100 isolated projects, each with a dev branch. At 0.25 CU for 28.8 hours per project, that's 100 × 0.25 × 28.8 = 720 CU-hours in total. Launch costs about ${formatUsd(agentApp.launch.total)}/month for all 100 backends (${formatUsd(agentApp.launch.total / 100)} per backend on average), excluding model usage. One shared database is a different setup.</p>
      <p>For an always-on instance, price the hours it's provisioned and state whether you sized it for average or peak load. For autoscaling, use actual CU-hours, not peak size × 730 hours.</p>
      <p>Match security, compliance, and uptime requirements. The <a href="#production-saas">production SaaS</a> with 250,000 monthly active users costs about ${formatUsd(productionSaas.launch.total)}/month on Launch or ${formatUsd(productionSaas.scale.total)}/month on Scale. Both include Auth at that volume. Choose Scale if you need an uptime SLA.</p>
    `,
  },
  {
    question: 'How are the backend services billed?',
    id: 'backend-billing',
    answer: `
      <p>Object Storage, Functions, and AI Gateway are billed separately from Postgres compute (CU-hours). Managed Better Auth, the Data API, and Realtime have no separate charge.</p>
      <p><strong>Managed Better Auth</strong> is included up to 60,000 MAU per project on Free and 1 million MAU per project on paid plans.</p>
      <p><strong>The Data API</strong> is included on every plan. The queries it runs use your database compute and count toward network transfer, like any other query.</p>
      <p><strong>Realtime</strong> is free during the beta. Database compute and network transfer it generates are billed as usual.</p>
      <p><strong>Object Storage</strong> is $0.023 per GB-month of stored volume. There's no per-operation charge. Egress counts toward your public network transfer allowance. The Free plan includes 5 GB of Object Storage per project.</p>
      <p><strong>Functions</strong> are billed for active compute, waiting compute, and invocations at the rates in the plan table. The Free plan includes 10 active capacity-hours, 400 waiting capacity-hours, and 1 million invocations per project per month.</p>
      <p><strong>AI Gateway</strong> is available on every plan, including Free. Pricing matches the model provider's list prices, with no markup, and draws down prepaid credits. On Free, add a card to buy credits. You don't need to upgrade. <a href="/docs/ai-gateway/prepaid-credits">Learn how prepaid credits work</a>, or see <a href="/docs/ai-gateway/overview#available-models">per-model rates</a>.</p>
    `,
  },
  {
    question: 'Can I use AI Gateway on the Free plan?',
    id: 'ai-gateway-free-plan',
    answer: `
      <p>Yes. Add a card on the <strong>Billing</strong> page in the Neon Console and buy prepaid AI Gateway credits ($5 minimum). Your organization stays on the Free plan, and the rest of your Free plan doesn't change. AI Gateway turns on after your first purchase, once a short account check finishes. Requests draw down your credits at the model provider's list prices, with no markup. <a href="/docs/ai-gateway/prepaid-credits">Learn how prepaid credits work.</a></p>
    `,
  },
  {
    question: 'How much network transfer (egress) is included?',
    id: 'egress',
    answer: `
      <p>Public network transfer is counted per project, not per account:</p>
      <ul>
        <li>Free plan: 5 GB per project per month, across up to 100 projects</li>
        <li>Launch and Scale: 500 GB per project per month, then $0.09 per GB</li>
      </ul>
      <p>There's no account-wide egress total. For example, 10 Free projects can each use 5 GB in the same month, and a project that uses up its 5 GB doesn't affect your other projects.</p>
      <p>Each project's allowance is shared by everything in it: Postgres, Object Storage, and Functions. Eligible startups can apply for up to $100k in credits through the <a href="${LINKS.startups}">Startup Program</a>. <a href="${LINKS.docs}/introduction/network-transfer">Learn how to reduce network transfer.</a></p>
    `,
  },
  {
    question: 'How do Neon costs scale as I add projects or traffic?',
    id: 'how-costs-scale',
    answer: `
      <p>With usage, not with instance size or project count. There's no per-project or per-database fee: each project pays for the compute it actually runs (CU-hours) and the storage it holds.</p>
      <ul>
        <li>Idle databases scale to zero, so you don't pay for compute while they're suspended. Storage is still billed.</li>
        <li>Autoscaling sizes compute to the load within the limits you set, so you don't pay for peak capacity all month.</li>
      </ul>
      <p>This makes Neon cost-efficient for many small databases, such as a database per tenant or per agent, and for intermittent or spiky workloads.</p>
    `,
  },
  {
    question: 'How much does a database per tenant or per agent cost on Neon?',
    id: 'database-per-tenant-cost',
    answer: `
      <p>Neon's pricing is built for this pattern. Each tenant gets its own project, an isolated Postgres database with its own compute, and there's no per-project or per-database fee:</p>
      <ul>
        <li><strong>Free plan:</strong> up to 100 projects at $0, each with its own 100 CU-hours and 1 GB of storage, enough to build and test a database-per-tenant app.</li>
        <li><strong>Launch and Scale:</strong> you pay only for the compute each tenant actually runs and the storage it holds. Idle tenant databases scale to zero, so inactive tenants don't add compute cost; storage is still billed. Launch includes 100 projects, and Scale includes 1,000, with more on request.</li>
      </ul>
      <p>For example, 100 tenant databases on Launch, each running at 0.25 CU for about an hour a day and storing 150 MB, use about 750 CU-hours and 15 GB of storage: roughly $85 a month for Postgres alone, or about $0.85 per tenant. The <a href="#agent-app">AI agent app example</a> models a different workload with Auth, files, and Functions.</p>
      <p>Platforms that provision databases for their users at scale can apply to the <a href="${LINKS.programsAgents}">Agent Plan</a>. For design guidance, see <a href="${LINKS.docs}/guides/multitenancy">Multitenancy with Neon</a>.</p>
    `,
  },
  {
    question: 'What does "no monthly minimum" mean on paid plans?',
    answer: `
      <p>Neon's paid plans don't require a minimum monthly spend or base fee. You're billed purely based on usage. If one month you barely use Neon, your bill might be just a few dollars.</p>
      <p>For example, if your databases are mostly idle that month, or you only run them briefly for development or testing, you'll only pay for the compute and storage actually consumed during that time. Remember that Neon databases scale to zero by default.</p>
    `,
  },
  {
    question: 'Are the Free plan quotas for database usage included in the paid plans?',
    answer: `
      <p>No. When you're on a paid plan, database usage starts metering from zero for both compute and storage. Free plan quotas don't apply once you upgrade. Instead, you're billed purely based on actual usage, at the rates of your paid plan.</p>
      <p>You should consider a paid plan if:</p>
      <ul>
        <li>You expect higher or more sustained usage than what's included per project on the Free plan</li>
        <li>You care about production guarantees, such as consistent availability, predictable performance, and never having your database paused due to usage limits</li>
      </ul>
      <p>If your usage fits comfortably within the Free plan and you're not running a production workload, there's no reason to upgrade. The Free plan is designed to be genuinely useful for development and prototyping. <a href="${LINKS.blog}/why-so-many-projects-in-the-neon-free-plan">Learn more about our Free plan philosophy.</a></p>
    `,
  },
  {
    question: 'How is Postgres database storage billed in Neon?',
    id: 'branches-and-storage',
    answer: `
      <p>In Neon, you don't provision or manage database storage in advance. It scales automatically and invisibly as your data grows. At the end of each month, you're billed for the database storage actually consumed per project, measured in GB-months.</p>
      <p>Neon bills storage usage using two separate metrics:</p>
      <p><strong>History storage (or instant restore storage)</strong></p>
      <p><strong>Instant restore</strong> relies on Neon retaining a history of database changes so you can restore a branch to a previous point in time, create branches from past states, run Time Travel queries, and more. How long that history is kept is controlled by the <strong>history window</strong> on <strong>Settings → Instant restore</strong> (1 day by default on paid plans). See <a href="${LINKS.docs}/postgres/backup-restore/history-window">History window</a>.</p>
      <p>On paid plans, Neon charges $0.20 per GB-month for write-ahead log (WAL) history retained on root branches. Child branches don't add instant restore charges. Database storage is billed separately.</p>
      <p>If you don't need deep recovery or long Time Travel, shorten the history window to reduce costs.</p>
      <p><strong>Database storage (root and child branches)</strong></p>
      <p>On paid plans, <a href="${LINKS.docs}/introduction/plans#storage">Postgres storage</a> costs $0.35 per GB-month:</p>
      <ul>
        <li>Root branches are billed for their actual data size.</li>
        <li>Child branches share data with their parent through copy-on-write. A new branch adds no storage charge. You pay for accumulated changes on the child branch, capped at its logical data size.</li>
      </ul>
      <p>To keep database storage costs low, keep child branches short-lived: set <a href="${LINKS.docs}/guides/branch-expiration">expiration times</a>, <a href="${LINKS.docs}/guides/reset-from-parent">reset them</a> frequently, or delete branches when they're no longer needed.</p>
    `,
  },
  {
    question: 'How are extra branches billed?',
    id: 'additional-branches-billing',
    answer: `
      <p>Each paid plan includes a set number of branches per project at no additional cost (10 branches per project on Launch, 25 branches per project on Scale). You can create and delete branches freely within that allowance:</p>
      <ul>
        <li>If the total number of concurrent branches in a project exceeds your plan's allowance, the extra branches are billed as branch-months, prorated hourly.</li>
        <li>The price is $1.50 per extra branch-month (≈ $0.002 per hour)</li>
        <li>You're only billed for branches that exceed your included limit, and only for the time they exist.</li>
      </ul>
      <p>Example: The Launch plan includes 10 branches per project. If you already have 10 branches but create 2 additional branches and keep them for 5 hours each, that'd be 10 extra branch-hours total: 10 × $0.002/hour = $0.02</p>
      <p><strong>How to avoid extra branch charges</strong></p>
      <ul>
        <li><a href="${LINKS.docs}/guides/branch-expiration">Use branch expiration.</a> Set automatic deletion times on temporary branches so they're cleaned up when no longer needed.</li>
        <li>Automate cleanup. Use the <a href="${LINKS.docs}/manage/branches#branching-with-the-neon-api">Neon API</a> or <a href="${LINKS.docs}/guides/branching-neon-cli">Neon CLI</a> to periodically delete unused branches and stay within your included allowance.</li>
      </ul>
    `,
  },
  {
    question: 'How can I control my Postgres database costs (compute and storage consumption)?',
    answer: `
      <p>Database compute is often the most variable part of a monthly bill. For Neon databases, the most effective way to control compute costs is to configure maximum autoscaling limits and scale-to-zero.</p>
      <p>Autoscaling limits act as a built-in cost ceiling: your database will never scale beyond the limit you set, even during traffic spikes. If you want to prioritize performance over costs in a particular compute endpoint (e.g. production), choose a higher limit. If you want to optimize for cost predictability, set a lower one. <a href="${LINKS.docs}/guides/autoscaling-guide#configure-autoscaling-defaults-for-your-project">Learn how to configure autoscaling limits.</a></p>
      <p>Another effective way to control database compute costs is to ensure scale to zero is enabled for all non-production branches. When a branch is idle, compute scales down automatically, so you don't pay for compute while it's idle. <a href="${LINKS.docs}/introduction/scale-to-zero">Learn about scale to zero.</a></p>
      <p>To manage database storage costs, regularly clean up unused branches, snapshots, and projects, and avoid retaining a large history window for instant restore if your use case does not require it. <a href="${LINKS.docs}/introduction/cost-optimization#storage-root-and-child-branches">Learn more about optimizing storage usage.</a></p>
    `,
  },
  {
    question: 'Can I set a spending limit?',
    id: 'spending-limit',
    answer: `
      <p>Yes, in three ways:</p>
      <ul>
        <li><a href="${LINKS.docs}/introduction/spending-notifications">Spending notifications</a> (Launch and Scale) email your organization at 80% and 100% of a monthly dollar threshold you set. They alert you but don't stop usage.</li>
        <li>Autoscaling limits cap the compute size each database can reach, which puts a ceiling on compute spend.</li>
        <li><a href="${LINKS.docs}/guides/consumption-limits">Consumption limits</a>, set per project with the Neon API, suspend compute when a project reaches a compute, storage, or data transfer quota.</li>
      </ul>
    `,
  },
  {
    question: 'Do you offer credits or programs for startups, agent platforms, or open source?',
    id: 'programs',
    answer: `
      <ul>
        <li><strong>Startups:</strong> early startups that have received venture funding can apply for up to $100k in credits through the <a href="${LINKS.startups}">Startup Program</a>.</li>
        <li><strong>Agent platforms:</strong> platforms that provision databases for their users can apply to the <a href="${LINKS.programsAgents}">Agent Plan</a>, with sponsored free-tier infrastructure and up to $25,000 in paid-tier credits.</li>
        <li><strong>Open source:</strong> the <a href="${LINKS.programs}/open-source">Open Source Program</a> offers monthly sponsorships for maintainers.</li>
        <li><strong>Migrations:</strong> teams moving a production database to Neon can <a href="${LINKS.migrationAssistance}">request migration assistance</a>. Qualifying migrations can get credits toward migration costs.</li>
      </ul>
    `,
  },
  {
    question: 'Can Neon help me migrate a large production database?',
    id: 'migration-assistance',
    answer: `
      <p>Yes. <a href="${LINKS.migrationAssistance}">Request migration assistance</a> with your current database and its size, and Neon sends a migration plan for that source. For larger migrations, the Neon team helps you plan the cutover and can offer credits toward the cost of running both databases while you move.</p>
      <p>Most production migrations use <a href="${LINKS.docs}/guides/logical-replication-guide">logical replication</a>, which keeps the source serving traffic until you switch over. Storage on paid plans grows with your data at $0.35 per GB-month, with no volume to provision.</p>
    `,
  },
];

const htmlToText = (html) =>
  html
    .replace(/<\/(p|li|h3)>/g, '$& ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      name: SEO_DATA.pricing.title,
      description: SEO_DATA.pricing.description,
      url: `${VERCEL_URL}${LINKS.pricing}`,
      dateModified: updatedOn,
      publisher: { '@type': 'Organization', name: 'Neon' },
    },
    {
      '@type': 'FAQPage',
      mainEntity: faqItems.map(({ question, answer }) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: htmlToText(answer) },
      })),
    },
  ],
};

const PricingPage = () => (
  <Layout>
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
    <Hero />
    <BackendScenarios />
    <Logos className="mt-[104px] md:mt-20" logos={logos} size="sm" />
    <Plans
      className="mt-[200px] scroll-mt-5 px-safe xl:mt-[184px] lg:mt-40 md:mt-[120px]"
      updatedOn={updatedOn}
    />
    <Features />
    <Faq items={faqItems} />
    <CTANew
      label="ASK AI"
      title="Still have questions? Ask our AI. <br class='xs:hidden' />"
      description="It knows Neon inside and out."
      buttonText="Get Answers"
      buttonType="aiHelper"
    />
  </Layout>
);

export default PricingPage;
