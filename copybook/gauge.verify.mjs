// Every prompt the site shows, as an eval set on hosted Gauge, one per prompt id.
// A new prompt gets no eval until its id is added to `groups`.
// See https://copybook.dev/docs/guides/gauge.
import { defineEval } from '@copybook/cli';

// Renaming this criterion gives it a new id in every eval set, and rewording it
// starts a new revision of every eval set.
const criteria = [
  {
    name: 'Prompt outcome',
    rubric:
      'Execution evidence shows the agent completed the outcome the prompt asked for. Claims without matching tool, file, command, or HTTP evidence fail. Asking the user a blocking question and then stopping without a completed outcome fails unless the prompt required that question as the finish line.',
  },
];

// The llms notes are context for agents reading a docs page, not a task, so they
// have no journey.
const groups = [
  {
    journey: 'onboarding',
    tag: 'agent-setup',
    ids: [
      'website.docs.agent-setup',
      'website.prompts.agent-setup',
      'website.prompts.agent-setup-landing',
      'website.prompts.agent-skills-setup',
      'website.prompts.neon-backend',
      'website.prompts.postgres-landing',
    ],
  },
  {
    journey: 'onboarding',
    tag: 'framework-guide',
    ids: [
      'website.prompts.astro-serverless-prompt',
      'website.prompts.bun-prompt',
      'website.prompts.django-prompt',
      'website.prompts.dotnet-ef-prompt',
      'website.prompts.dotnet-prompt',
      'website.prompts.drizzle-prompt',
      'website.prompts.elixir-ecto-prompt',
      'website.prompts.elixir-prompt',
      'website.prompts.encore-prompt',
      'website.prompts.express-prompt',
      'website.prompts.golang-prompt',
      'website.prompts.hono-prompt',
      'website.prompts.java-prompt',
      'website.prompts.javascript-prompt',
      'website.prompts.kotlin-prompt',
      'website.prompts.kysely-prompt',
      'website.prompts.laravel-prompt',
      'website.prompts.medusajs-prompt',
      'website.prompts.micronaut-kotlin-prompt',
      'website.prompts.nestjs-prompt',
      'website.prompts.nextjs-prompt',
      'website.prompts.nuxt-neon-prompt',
      'website.prompts.phoenix-prompt',
      'website.prompts.prisma-prompt',
      'website.prompts.python-prompt',
      'website.prompts.quarkus-jdbc-prompt',
      'website.prompts.quarkus-reactive-prompt',
      'website.prompts.react-router-prompt',
      'website.prompts.redwood-sdk-prompt',
      'website.prompts.reflex-prompt',
      'website.prompts.remix-prompt',
      'website.prompts.ruby-on-rails-prompt',
      'website.prompts.rust-prompt',
      'website.prompts.serverless-driver-prompt',
      'website.prompts.solidstart-prompt',
      'website.prompts.sqlalchemy-prompt',
      'website.prompts.sveltekit-prompt',
      'website.prompts.symfony-prompt',
      'website.prompts.tanstack-start-prompt',
      'website.prompts.tortoise-orm-prompt',
      'website.prompts.typeorm-prompt',
    ],
  },
  {
    journey: 'activation-cross-sell',
    tag: 'product-landing',
    ids: [
      'website.prompts.ai-gateway-landing',
      'website.prompts.auth-landing',
      'website.prompts.functions-landing',
      'website.prompts.lakebase-search-landing',
      'website.prompts.object-storage-landing',
      'website.prompts.realtime-landing',
    ],
  },
  {
    journey: 'implementation',
    tag: 'guide',
    ids: [
      'website.prompts.clean-up-orphaned-s3-objects-neon-branching-prompt',
      'website.prompts.deploy-mcp-server-on-neon-functions-prompt',
      'website.prompts.discord-bot-on-neon-functions-prompt',
      'website.prompts.durable-workflow-on-neon-functions-prompt',
      'website.prompts.image-processing-api-neon-functions-prompt',
      'website.prompts.jev-content-moderation-prompt',
      'website.prompts.llm-proxy-neon-functions-prompt',
      'website.prompts.mastra-upstash-box-neon-prompt',
      'website.prompts.mcp-server-on-neon-functions-prompt',
      'website.prompts.neon-function-triggers-cron-and-object-storage-prompt',
      'website.prompts.neon-realtime',
      'website.prompts.rag-index-freshness-postgres-prompt',
      'website.prompts.sentry-neon-functions-prompt',
      'website.prompts.upstash-workflow-neon-functions-prompt',
    ],
  },
  {
    journey: 'product-workflows',
    tag: 'guide',
    ids: [
      'website.prompts.consumption-api-prompt',
      'website.prompts.neon-api-prompt',
      'website.prompts.neon-functions-github-actions-prompt',
    ],
  },
  {
    journey: 'maintenance',
    tag: 'guide',
    ids: [
      'website.prompts.connection-issues-prompt',
      'website.prompts.neon-realtime-migrate-from-convex',
      'website.prompts.neon-realtime-migrate-from-electric',
    ],
  },
  {
    tag: 'llms-note',
    ids: ['website.llms.platform-note', 'website.llms.skills-note'],
  },
];

export const gaugeEvals = groups.flatMap(({ ids, journey, tag }) =>
  ids.map((id) =>
    defineEval(id, {
      engine: 'gauge',
      agents: ['claude-code'],
      models: ['claude-opus-5-5'],
      criteria,
      tags: [tag],
      journey,
    })
  )
);
