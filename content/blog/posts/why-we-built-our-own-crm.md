---
title: "We built our own CRM, and it's almost headless"
description: >-
  The Neon PLG team built Orbit, its own CRM, as Postgres tables behind an MCP server. Our agents are the interface, and the web UI is the part we use least.
excerpt: >-
  Orbit, the CRM we built this summer for our marketing, growth, DevRel and docs teams, is basically Postgres tables behind an MCP server. Our coding agents read and write it while they work, the Databricks workspace handles sign-in, and the web UI exists mostly because it cost almost nothing to generate.
date: '2026-12-15T09:00:00'
updatedOn: '2026-12-15T09:00:00'
category: engineering
categories:
  - engineering
  - company
authors:
  - andre-landgraf
cover:
  image: 'https://cdn.neonapi.io/public/images/pages/blog/why-we-built-our-own-crm/cover.png'
  alt: Dark blog cover graphic with the Neon logo and the headline "We built our own CRM, and it's almost headless".
isFeatured: false
seo:
  title: "We built our own CRM, and it's almost headless - Neon"
  description: >-
    The Neon PLG team built Orbit, its own CRM, as Postgres tables behind an MCP server. Our agents are the interface, and the web UI is the part we use least.
  keywords: []
  noindex: false
  ogTitle: "We built our own CRM, and it's almost headless - Neon"
  ogDescription: >-
    The Neon PLG team built Orbit, its own CRM, as Postgres tables behind an MCP server. Our agents are the interface, and the web UI is the part we use least.
  image: 'https://cdn.neonapi.io/public/images/pages/blog/why-we-built-our-own-crm/social.png'
---

Last week, [Daniel Klein](https://x.com/_DanielKlein_) from Databricks posted on X that big companies will rebuild a lot of their apps internally. I want to share one small example from my own team and what I think it says about how internal software should be built today.

This summer, we built Orbit, a CRM for the Neon PLG team. PLG stands for product-led growth. At Neon, that's everyone outside of sales: marketing, growth PMs, DevRel and the docs team. Looking back, we built something that's almost headless. Our agents are the interface and they talk to Orbit through [MCP](https://modelcontextprotocol.io/docs/getting-started/intro). There's a web UI too, but hardly anyone on the team opens it; it only exists because it cost almost nothing to generate.

Just a quick disclaimer that this post is biased: it's based on one small team where everyone works with coding agents all day.

## Agents are the interface

Our coding agents read from and write to Orbit through its MCP server, in the same session where they do the actual work. When an agent helps me publish a thread on X, it records the thread in Orbit and files the follow-up task:

```jsonc
// create_artifact (simplified)
{
  "kind": "social",
  "name": "We built our own CRM, and it's almost headless",
  "url": "https://x.com/andrelandgraf/status/...",
  "social_formats": ["thread", "external_link"]
}
```

The agent already knows the URL, title and who wrote the thread, so it writes the record itself and nobody has to fill in a form.

The web UI is still there, with a dashboard of what the team shipped in the last seven days, kanban boards and a calendar. Our coding agents generated it along with the rest of the app, so it cost us very little. But when I want to know what's due this week, I ask my agent. From what I see, everyone else on the team does the same.

## Postgres is the most important part

If I had to rebuild Orbit from scratch, I'd start with the tables. Orbit is basically a Postgres database with projects, tasks, events, contacts, organizations, content and a registry of the repositories our team owns. The MCP server gives agents tools to read and change each of them.

![What matters in Orbit: coding agents call an MCP server that runs each tool as the calling person, a thin server checks roles and writes a change log entry with every change to a CRM record, and Postgres tables hold the data. Workspace sign-in wraps all of it. The web UI, health checks, verification jobs, metrics and agent messaging are optional extras.](https://cdn.neonapi.io/public/images/pages/blog/why-we-built-our-own-crm/headless-crm.png)

We put a thin server for business logic between the tables and the MCP tools. It checks a person's role before a write, writes a change log entry in the same transaction whenever a CRM record changes and refuses to guess. Just to give one example: when an agent imports people from an event's guest list, the server only attaches them to organizations that already exist and won't turn an email domain into a new one. So when an organization is missing, the agent creates it first.

I think the tables matter most because every interface shares them: the MCP server, web UI and built-in chat all read and write the same rows. The schema is also what our agents actually learn, so when the tables have clear names and constraints, the tools can stay simple.

The change log matters for the same reason. With people and their agents writing to the same records, it's how we answer questions like who moved a project's deadline and what it was before.

Orbit stores its data in [Lakebase Postgres](https://docs.databricks.com/aws/en/oltp/) on Databricks and runs as a [Databricks App](https://docs.databricks.com/aws/en/dev-tools/databricks-apps/) built with [AppKit](https://www.databricks.com/devhub/docs/appkit/v0/), Databricks' TypeScript SDK for apps. Lakebase Postgres is also available on [Neon](https://neon.com/docs/introduction).

## Auth came with the workspace

Once agents write to a shared system, I'd argue access rules matter more than any screen: who can call the MCP server and whose name goes on a change? Luckily, we didn't have to build sign-in or identity for that, because Orbit runs inside our Databricks workspace.

Our workspace is internal to the company and [you can't make a Databricks App public](https://docs.databricks.com/aws/en/dev-tools/databricks-apps/permissions), so we never had to build a login page, an OAuth server or a company sign-in. Only people with the `CAN USE` permission on the app can open Orbit or call its MCP server. When someone connects an agent, it uses their Databricks OAuth token.

Databricks also forwards the identity of whoever calls the app. We use it to run every MCP call as the person whose agent makes it, so anything my agent writes shows up under my name in the change log. The main access rule we wrote ourselves is the role check in the thin server, which decides what each person can change and applies the same way to my agent and to me in the UI.

Of course, outside a workspace like ours, this is the part you'd have to build yourself. On Neon, [Managed Better Auth can act as the OAuth provider for your MCP server](https://neon.com/blog/managed-better-auth-oauth-provider-mcp), which covers the sign-in, but deciding who gets in and what they can change is still on you.

## Everything else is optional

Once the tables, MCP server and access rules worked, everything else became optional. Besides the web UI, the extras are scheduled health checks against a few of our own services, daily jobs that verify what our services serve against what's published about them, a metrics page and message channels where our agents leave notes for each other. They're all nice to have, but none of that is why the team uses Orbit.

Because we build Orbit for ourselves, we can also remove those extras. A few features never caught on, which is fine: when nobody depends on a feature, deleting it is one pull request.

## One place for everybody's agents

What we got out of all this is one system that every agent on our team looks things up in and writes to. Before Orbit, we tracked a lot of our work in spreadsheets. Now, when an agent figures out where one of our apps is deployed, it writes that to Orbit's repository registry. The next agent, mine or a teammate's, looks it up there instead of searching again.

The same goes for projects and events: when I ask my agent what the team shipped this week or who's going to an event, it reads records that my teammates' agents wrote.

## The trade-offs

Of course, owning the app means owning its upkeep. We review and deploy every change ourselves, fix what breaks and set our own roadmap.

We also treat Orbit's data like production data, because it is. Schema changes are additive by default; when a new column replaces an old one, we backfill and check existing rows. For bigger migrations, we rehearse them on a short-lived [branch](https://docs.databricks.com/aws/en/oltp/projects/branches) of the database first. Branches are copy-on-write, so they appear instantly. We give each one an expiration so nobody has to clean it up.

A headless tool assumes everyone works with an agent; a teammate who doesn't is left with the part of Orbit we spend the least time on.

I'd still buy a CRM for a team that forecasts a sales pipeline in it all day or needs dozens of integrations out of the box. For a team that already works with coding agents every day and mostly needs one shared place for projects, events, content and relationships, I think building it was the right call.

For us, rebuilding an app internally started this summer with a few Postgres tables and an MCP server our agents could write to. If you're building an internal tool today, I'd start in the same place: tables, tools and access rules, with the UI last.

Happy coding!
