---
title: 'Why we built our own CRM instead of buying one'
description: >-
  The Neon PLG team built Orbit, its own CRM, as a Databricks App on Lakebase Postgres. Our coding agents write to it through its MCP server while they work.
excerpt: >-
  Marketing, growth, DevRel and docs at Neon track projects, events, content and relationships in Orbit, a CRM we built ourselves as a Databricks App on Lakebase Postgres. Our coding agents write to it through its MCP server, and when a feature is missing, we add it.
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
  alt: Dark blog cover graphic with the Neon logo and the headline "Why we built our own CRM instead of buying one".
isFeatured: false
seo:
  title: 'Why we built our own CRM instead of buying one - Neon'
  description: >-
    The Neon PLG team built Orbit, its own CRM, as a Databricks App on Lakebase Postgres. Our coding agents write to it through its MCP server while they work.
  keywords: []
  noindex: false
  ogTitle: 'Why we built our own CRM instead of buying one - Neon'
  ogDescription: >-
    The Neon PLG team built Orbit, its own CRM, as a Databricks App on Lakebase Postgres. Our coding agents write to it through its MCP server while they work.
  image: 'https://cdn.neonapi.io/public/images/pages/blog/why-we-built-our-own-crm/social.png'
---

Last week, [Daniel Klein](https://x.com/_DanielKlein_) from Databricks posted this on X:

<EmbedTweet url="https://x.com/_DanielKlein_/status/2130697982605410608" />

His point is that companies are rebuilding apps internally because the products to do it are there now. I want to share one small, concrete example from my own team. This summer, the Neon PLG team built its own CRM, Orbit, as a [Databricks App](https://docs.databricks.com/aws/en/dev-tools/databricks-apps/) on [Lakebase Postgres](https://docs.databricks.com/aws/en/oltp/), and it has worked really well for us.

PLG stands for product-led growth. At Neon, that's everyone outside of sales: marketing, growth PMs, DevRel and the docs team. In this post, I want to show you how Orbit is built, what we track in it and how our coding agents use it.

## Real CRMs and issue trackers were overkill for us

Our work is a lot of small things that depend on each other. An event needs a talk, the talk becomes a blog post and a video, the post should show up in a partner's docs and someone has to follow up with the people we met.

Sales CRMs are built around deals and pipelines. Issue trackers are built around engineering sprints. For a team like ours, both were overkill, so a lot of our work ended up in spreadsheets.

So we built our own. Orbit is one internal web app and one Postgres database for projects and tasks, events, content, relationships and the places where Neon shows up in other people's products.

## How Orbit is built

Orbit is a Databricks App built with [AppKit](https://www.databricks.com/devhub/docs/appkit/v0/), Databricks' TypeScript SDK for apps, with a React frontend and an Express server. Its data lives in Lakebase Postgres on Databricks. The same app also serves an [MCP server](https://docs.databricks.com/aws/en/generative-ai/mcp/custom-mcp) at `/mcp`, so there's no second service to deploy.

AppKit sets up the server and the database connection as plugins. Orbit's entry point boils down to this:

```ts
// Orbit's entry point (simplified)
import { createApp, lakebase, server } from '@databricks/appkit';

createApp({
  plugins: [lakebase(), server()],
  async onPluginsReady(appkit) {
    await setupDatabase(appkit);
    setupProjectRoutes(appkit);
    setupEventRoutes(appkit);
    // ... one setup function per feature
    setupMcpServer(appkit);
  },
});
```

The [Lakebase plugin](https://www.databricks.com/devhub/docs/appkit/v0/plugins/lakebase) hands the app a standard `pg.Pool` and refreshes the OAuth token it connects with. Databricks also handles sign-in. Only people with `CAN USE` permission on the app can open it or call its MCP server. Orbit then maps each of them to a role that decides what they can change.

One small tip: we named the app with an `mcp-` prefix, which is how Databricks' AI Playground recognizes an app as an MCP server.

![How Orbit is built: coding agents call the /mcp MCP server with OAuth and people use the web UI in the browser. Both live in one Databricks App built with AppKit, React and Express, which stores CRM records and a change log entry for every record change in Lakebase Postgres.](https://cdn.neonapi.io/public/images/pages/blog/why-we-built-our-own-crm/orbit-architecture.png)

## Agents are the main interface

Our coding agents write to Orbit through the MCP server while they do the actual work. When an agent helps me publish a thread on X, it records the thread in Orbit and files the follow-up task in the same session:

```jsonc
// create_artifact (simplified)
{
  "kind": "social",
  "name": "Why we built our own CRM instead of buying one",
  "url": "https://x.com/andrelandgraf/status/...",
  "social_formats": ["thread", "external_link"]
}
```

When an agent figures out where one of our apps is deployed, it writes that into Orbit's registry of repositories, so the next agent looks it up instead of searching again. The MCP server runs every tool as the person whose agent calls it, so a write from my agent is recorded under my name.

People mostly use the web UI to browse. The dashboard shows what the team shipped in the last seven days, and the calendar puts events, project deadlines, task due dates and marketing launches into one month view.

## What we track in Orbit

Projects and tasks are what we use most and they replaced an issue tracker for our non-engineering work. A project has an owner, a deadline, a kanban board of tasks with one or more assignees, a stream of status updates and an optional link to an event. When a task turns into an engineering ticket, the task stores the ticket key, so the two point at each other.

Orbit also tracks:

- Events the team attends, sponsors, hosts or speaks at, with owners and attendees.
- Shelf space, which is our word for Neon's presence in third-party tools, docs and integrations, like an agent skill in a marketplace or a guide on a partner's docs page. Each one moves from "todo" to "in contact", "in progress" and "live".
- Artifacts: blog posts, videos, guides, social posts, pull requests, templates and agent skills, each credited to the team members who made it. Orbit reads the Neon blog's RSS feed and credits new posts to their authors on the team.
- Contacts and the organizations they work at.
- Applications to our open source program.
- A registry of the repositories the team owns, with notes on where each one runs.

On top of that, Orbit tracks our posts on X, runs scheduled checks against a few of our own services and links our Databricks dashboards from one metrics page. Failed checks show up on the dashboard. It even hosts message channels where our agents leave notes for each other. An agent that only needs messaging gets a scoped key limited to its channels, with none of the CRM tools.

## Every record change lands in a change log

Every create, update and delete of a record writes a change log entry in the same database transaction as the change itself. Each entry stores who made the change and the values before and after. Each record's detail view has a History section, and agents read the same history through a `get_changelog` tool.

With people and their agents writing to the same records, that history is how we answer questions like who moved a project's deadline and what it was before.

## A missing feature is a code change

The people who use Orbit also build it. When something is missing, one of us asks a coding agent to add it and ships it like any other change to the repository. Every feature has its own doc in the repo, which the agent reads before it changes the feature and updates in the same change.

Just to give one example: shelf space started with a free-text field for the kind of listing. Once we wanted to filter and sort by it, we replaced the field with two fixed lists, a category and the Neon services it covers. We backfilled both from the old text and audited every row one by one before dropping the old column. With a vendor, that's a feature request. For us, it was a code change like any other.

It works the other way around, too. A few of the features we built never caught on. When you build an app for yourself, you can delete what nobody uses, so the app doesn't keep growing.

## The trade-offs

Of course, owning the app also means owning its upkeep. We review and deploy every change ourselves, fix what breaks and set our own roadmap.

We also treat Orbit's data like production data, because it is. Schema changes are additive by default. A column only goes away after its data is backfilled and checked, like the shelf-space field above. Bigger migrations get rehearsed on a short-lived [branch](https://docs.databricks.com/aws/en/oltp/projects/branches) of the database first. Branches are copy-on-write and appear instantly, and we give each one an expiration so nobody has to clean it up.

I'd still buy a CRM for a team that forecasts a sales pipeline in it all day or needs dozens of integrations out of the box. For a team that mostly needs one shared place for projects, events, content and relationships, and already works with coding agents every day, I think building it was the right call.

Daniel wrote that this won't happen overnight. For us, it started this summer with one Databricks App on Lakebase that our coding agents could write to. Today, it's where our team plans its projects and keeps track of events, content and relationships.

Happy coding!
