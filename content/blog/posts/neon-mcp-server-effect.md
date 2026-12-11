---
title: 'We moved the Neon MCP server to Effect'
description: >-
  We moved the Neon MCP server to Effect v4. It helped us find two critical OAuth
  bugs and gave us named errors and real-database tests at no measurable compute
  cost.
excerpt: >-
  Effect is popping off among TypeScript developers. We moved the Neon MCP
  server to Effect v4 to see what it would fix, improve and help us spot in a
  production service.
date: '2026-12-15T09:00:00'
updatedOn: '2026-12-15T09:00:00'
draft: true
category: engineering
categories:
  - engineering
authors:
  - andre-landgraf
cover:
  image: 'https://cdn.neonapi.io/public/images/pages/blog/neon-mcp-server-effect/cover.jpg'
  alt: >-
    Blog cover on a blue background with the Neon logo, the headline "We moved
    the Neon MCP server to Effect" on dark bars and a silver suitcase with two
    labels, "typed errors" and "87 → 26 mocks".
isFeatured: false
seo:
  title: 'We moved the Neon MCP server to Effect - Neon'
  description: >-
    We moved the Neon MCP server to Effect v4. It helped us find two critical OAuth
    bugs and gave us named errors and real-database tests at no measurable compute
    cost.
  keywords: []
  noindex: false
  ogTitle: 'We moved the Neon MCP server to Effect - Neon'
  ogDescription: >-
    We moved the Neon MCP server to Effect v4. It helped us find two critical OAuth
    bugs and gave us named errors and real-database tests at no measurable compute
    cost.
  image: 'https://cdn.neonapi.io/public/images/pages/blog/neon-mcp-server-effect/social.jpg'
---

Effect is really popping off on X right now. Over the past few months, more and more of the people I follow for TypeScript and agent takes have started speaking highly of it.

Dillon Mulroy ([@dillon_mulroy](https://x.com/dillon_mulroy)), who created the original [anti-slop](https://github.com/dmmulroy/anti-slop) lint rules for agent-written TypeScript, [wrote in September](https://x.com/dillon_mulroy/status/2094794450773934085) that he'll never start another TypeScript project without Effect. Matt Pocock ([@mattpocockuk](https://x.com/mattpocockuk)) had been skeptical of Effect for a long time. The same day, he [agreed with Dillon](https://x.com/mattpocockuk/status/2094856026470134082): "use Effect, not just TS" for backend code. When Effect v4 shipped a month later, Matt made the case for agents ([quoted in This Week in Effect](https://effect.website/blog/this-week-in-effect/138)):

> Effect feels insanely good to use with agents: - Typed errors/dependencies power up your type checking - DI makes designing good codebases easy - Built-ins for EVERYTHING, no agent creativity required An outrageous advantage for any non-frontend TS code

Rhys Sullivan ([@RhysSullivan](https://x.com/RhysSullivan)), who's building [Executor](https://github.com/UsefulSoftwareCo/executor) with Effect, [put it more bluntly](https://x.com/RhysSullivan/status/2109349584124449197): "basically every time i write typescript without effect i regret it and end up having to retcon that mistake".

Dex Horthy ([@dexhorthy](https://x.com/dexhorthy)) and Kyle Mistele ([@0xblacklight](https://x.com/0xblacklight)), the founders of HumanLayer (now at [Factory](https://factory.com/news/humanlayer)), have been open-sourcing Effect-native building blocks for software factories, like the [Fold](https://github.com/humanlayer/fold) agent core. Kyle also maintains a [fork of Dillon's anti-slop rules](https://github.com/K-Mistele/anti-slop) with a whole section for Effect code. We vendored it into the Neon MCP server, so shout-out to Dillon and Kyle! And swyx ([@swyx](https://x.com/swyx)) put effect-ts first on his list of ["magic words for better backend"](https://x.com/swyx/status/2128495811449491895).

We've been feeling the same pull at Neon. When Effect v4 shipped, we [announced `@neon/effect`](https://neon.com/blog/announcing-neon-effect), Effect bindings for our TypeScript SDK with typed errors, cancellable requests and Streams for paginated lists. The next step was to use Effect ourselves, so we moved the Neon MCP server onto Effect v4. In this post, I want to share what that move fixed, improved and helped us spot.

## Why try Effect on a real project

I was intrigued to try Effect on an actual big project. The [Neon MCP server](https://github.com/neondatabase/mcp-server-neon) ([mcp.neon.tech](https://mcp.neon.tech)) serves tens of thousands of daily active users and millions of tool calls. It's a big codebase and a service that keeps growing in scale.

It also runs its own OAuth server, which keeps every registered client and token in an OAuth store. What should client registration answer when that store is down? Until this migration, it answered 200 with credentials it never stored.

So I wanted to find out whether Effect could make a production service more production ready and what we'd fix, improve or spot along the way.

Opus 5.5 did most of the work. It sliced the migration into categories (tool calls, MCP endpoint, OAuth routes, OAuth store, configuration and error types) and decided to leave some parts out at first. Not everything is on Effect yet. Some code is still Promise-based behind Effect wrappers, such as the OAuth store's database tables and a few third-party clients.

I also didn't feel comfortable moving to Effect's own MCP server. It's still marked unstable and some things we already rely on aren't there yet. The big one: older MCP clients keep a session and on a serverless host their next request can land on a different instance than the one that started it. Effect's server keeps sessions in memory, so those requests would fail. Serving those clients without sessions is still an [open pull request](https://github.com/Effect-TS/effect/pull/10075).

## Errors and observability

Errors and observability is the category I was most curious about and I think it's where Effect paid off the most. Every Effect operation can carry its own span with `Effect.fn` or `Effect.withSpan`. The anti-slop Effect rules require one on service operations, so tracing came almost for free as the code moved. We provide Sentry as a layer and Effect failures reach it through one error reporter.

The bigger change is that failures have names. A store method now says in its signature how it can fail:

```ts
// mcp/oauth/oauth-store.ts
readonly findAuthorizationCode: (input: {
  readonly code: string;
}) => Effect.Effect<
  Option.Option<AuthorizationCode>,
  OAuthStoreUnavailable
>;
```

Each route catches those named errors in one place and decides which failures are the client's mistake and which are ours. Before, a failed store read or an upstream 5xx in the OAuth routes answered the right status code but only wrote a log line. Now they show up in Sentry as named errors like `OAuthStoreUnavailable` and `UpstreamOAuthFailed`. The same goes for tool calls: tool errors are tagged errors too and the code that turns them into tool results handles every tag, so adding a new error without handling it is a compile error ([#495](https://github.com/neondatabase/mcp-server-neon/pull/495)). With failures handled through tags, the server source also ended up with about a third as many `try` blocks per thousand lines.

## Testing

Effect's layers give us dependency injection, so our tests can run the services production runs. The OAuth route suites build the same layers the server uses, against a real Postgres test database on Neon:

```ts
// mcp/__tests__/helpers/oauth-app.ts
export const OAuthTestApp = Layer.mergeAll(OAuthRoutes, AppLayer);
```

When a test needs a different store, it swaps out that one service. Module mocks in our test suite fell from 87 to 26 while the test code grew by 60%. The integration suite more than doubled, from 275 to 560 tests. Test files that run against a real Neon Postgres database went from 8 to 29. The trade-off is time: the integration suite now takes about 6.5 minutes in CI, up from about 1.3.

Testing against the real store paid off right away. A test on the real store confirmed that authorization codes never expired, something the mocked tests had hidden because they passed a `Date` where the real store returns a string. Of course, a real test database would have caught that in Promise code too, but I think layers made moving the suites cheap enough that we actually did it.

## Finding bugs

Here's what turned up, split into bugs Effect helped us find and fixes Effect made easy.

### Found because of Effect

| Severity | Title                                              | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                | PRs                                                                                                                                                |
| -------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Critical | Failed OAuth store writes were reported as success | Keyv catches database errors on writes and returns `false`. The server never checked the result. With the OAuth database down, client registration answered 200 with credentials it never stored and a refresh could lose the rotated token pair while reporting success. The new Effect signature for writes declared `OAuthStoreUnavailable`, but the Keyv-backed implementation never failed.                                                                           | [#471](https://github.com/neondatabase/mcp-server-neon/pull/471) (found), [#474](https://github.com/neondatabase/mcp-server-neon/pull/474) (fixed) |
| Critical | Authorization codes never expired                  | `/callback` stored each code with a 10-minute expiry, but the store returned it as a string. Comparing a string with a `Date` is always false. From our first OAuth release in April 2025 until the fix, a code could be exchanged for tokens at any age. Codes stayed single-use and bound to their client and redirect URI. The link to Effect is indirect: it surfaced while we moved the OAuth storage onto Effect services and a test on the real store confirmed it. | [#491](https://github.com/neondatabase/mcp-server-neon/pull/491), [#493](https://github.com/neondatabase/mcp-server-neon/pull/493)                 |

### Fix made easy by Effect

| Severity | Title                                                         | Description                                                                                                                                                                                                                                                                               | PRs                                                                                                                                     |
| -------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Medium   | Cancellation reaches every request and reads retry            | A read-only tool that loses its connection to the Neon API now retries twice with jittered backoff while mutations are never resent. Cancelling a call interrupts its fiber, which aborts every upstream request in it, including the org lookup that manual signal threading had missed. | [#452](https://github.com/neondatabase/mcp-server-neon/pull/452), [neon-pkgs#1132](https://github.com/neondatabase/neon-pkgs/pull/1132) |
| Medium   | A dropped connection during API-key checks signed clients out | When the Neon API dropped the connection while the server verified an API key, the server answered 401, which sends OAuth clients back through sign-in. The check now retries twice before giving up, through `Effect.retry` on a jittered `Schedule`.                                    | [#453](https://github.com/neondatabase/mcp-server-neon/pull/453)                                                                        |
| Medium   | OAuth server failures never reached Sentry                    | A failed store read, an upstream 5xx or a bug in the OAuth routes answered the right status but only wrote a log line. Since the routes moved to Effect, each server failure reaches Sentry once as a named error such as `OAuthStoreUnavailable` or `UpstreamOAuthFailed`.               | [#471](https://github.com/neondatabase/mcp-server-neon/pull/471), [#473](https://github.com/neondatabase/mcp-server-neon/pull/473)      |
| Minor    | Registration bodies are capped at 16 KiB                      | One `MaxBodySize` setting caps both `content-length` and streamed bodies on the register route. The Promise version of a similar limit needed a hand-written reader loop with a byte counter.                                                                                             | [#502](https://github.com/neondatabase/mcp-server-neon/pull/502)                                                                        |

## Server performance

As far as we can measure, moving onto Effect cost nothing in compute. We checked after the first Effect slices shipped and again after the rest of the request path moved over. CPU per request stayed flat both times. For a change this big, I think that's still a great result.

What did change is how easy it is to hunt for performance issues. With spans on every Effect operation, we could see where time was actually going in production, ship small surgical changes one by one and measure each deploy right away to see if the speedup was real or just extra code:

| Change                                                                   | Metric                                | Before   | After          | PR                                                               |
| ------------------------------------------------------------------------ | ------------------------------------- | -------- | -------------- | ---------------------------------------------------------------- |
| Check API-key cache before the OAuth token table (1 database query vs 2) | `McpAuth.authenticate` p75            | 38.6 ms  | 24.3 ms (-37%) | [#529](https://github.com/neondatabase/mcp-server-neon/pull/529) |
| Compile each tool's AJV validator on its first call                      | Peak cold-start `POST /mcp` self-time | 1,811 ms | 943 ms (-48%)  | [#530](https://github.com/neondatabase/mcp-server-neon/pull/530) |
| Render the `/mcp` landing page Markdown on its first browser visit       | Cold-start active CPU p50             | 619 ms   | 602 ms (-3%)   | [#531](https://github.com/neondatabase/mcp-server-neon/pull/531) |
| Enable `keepAlive: true` on Sentry's Node transport                      | Hot function duration p50             | 64.8 ms  | 43.3 ms (-33%) | [#532](https://github.com/neondatabase/mcp-server-neon/pull/532) |

Across all four deploys, steady-state `POST /mcp` p50 dropped from 35.2 ms to 28.0 ms (and held around 26.7 ms over the next 14 hours). After the Sentry keep-alive change, post-response time on hot invocations fell from 32.7 ms to 12.4 ms (-62%). Some of these fixes didn't even touch Effect code, like the Sentry transport flag or lazy-rendering the landing page. Having consistent spans across the request path just made it obvious where to look and easy to check which changes actually mattered.

## What didn't go perfectly

### Promise code at the edges

Not everything being on Effect is the biggest downside. Where Effect code calls Promise code, we need adapters and for a while our Postgres connect retry ran an Effect schedule inside a Promise inside an Effect. The adapters are also where typed errors leak. `@neon/effect` recognized SDK errors with `instanceof`, so an error thrown by a second copy of `@neon/sdk` skipped the mapping and became a defect, Effect's word for a crash, instead of a typed error ([neon-pkgs#1131](https://github.com/neondatabase/neon-pkgs/pull/1131)). If you wrap Promise code, test what its errors turn into on the Effect side.

### Interruption by default

Effect stops a request's work when the client disconnects, which our Promise routes never did. That's what you want for a tool call nobody is waiting for anymore. A token refresh or revocation that stops halfway is a problem, though: the refresh can lose the new token pair and the revocation can leave a refresh token behind. We had to mark those parts as uninterruptible ([#471](https://github.com/neondatabase/mcp-server-neon/pull/471), [#473](https://github.com/neondatabase/mcp-server-neon/pull/473)). Decide early which work has to finish once it starts.

### Defaults to check

A few Effect defaults didn't match how our server already worked. Without an error reporter, a failing handler answers an empty 500 and reports nothing, so we registered one that forwards to Sentry. Effect's HTTP server span records request headers and the full URL, so we turned it off and kept Sentry's request span, which leaves both out ([#443](https://github.com/neondatabase/mcp-server-neon/pull/443)). Effect's router also matches `/api/MCP` and `/api//mcp`, so we had to keep both answering 404 like before ([#453](https://github.com/neondatabase/mcp-server-neon/pull/453)). Read the defaults of every Effect module you adopt.

### Caller mistakes counted as server failures

`@neon/tools/effect` failed a tool's span for every `NeonClientError` and our tools threw that error class for the caller's own mistakes too, like `get_doc` for a page that doesn't exist. Tracing counted those as server failures, which inflated failure rates with what are really 4xx outcomes. We gave caller mistakes their own error class, which keeps the span ok ([neon-pkgs#1148](https://github.com/neondatabase/neon-pkgs/pull/1148)). With typed errors, decide early which failures are yours and which are the caller's.

## Are we all moving to Rust?

I'm excited to dive deeper into Effect and curious where the next year takes us. Are we all going to move to Rust? Laravel just released [Laravel Rust](https://laravel.com/blog/introducing-laravel-for-rust), Laravel reimagined in Rust and built with heavy use of agents, arguing that strict compilers and strong guardrails matter more when humans read less of the code. Or are we staying with TypeScript?

I'm more and more convinced that if we stay with TypeScript, we'll stay with Effect. JavaScript to TypeScript to Effect looks like the obvious next step to me, because of what Effect gives agents (typed errors, declared dependencies and built-ins for retries, timeouts and cancellation) and because it helped us find two critical OAuth bugs in the Neon MCP server.

Happy coding!
