---
title: 'We built our own CRM instead of buying one'
description: >-
  Our PLG team runs its events, content, partner listings and tasks on Orbit, an internal app on Databricks Apps and Lakebase Postgres that our coding agents write to over MCP.
excerpt: >-
  The Neon PLG team doesn't use a CRM or an issue tracker for its own work. We use Orbit, an internal app we built as a Databricks App on Lakebase Postgres, with its own MCP server so our coding agents can read and write it. The first version took two days. Here's what's in it, how we use it and what it costs us to own it.
date: '2026-12-15T09:00:00'
updatedOn: '2026-12-15T09:00:00'
category: engineering
categories:
  - engineering
  - company
authors:
  - andre-landgraf
cover:
  image: 'https://cdn.neonapi.io/public/images/pages/blog/we-built-our-own-crm/cover.png'
  alt: Dark blog cover graphic with the Neon logo and the headline "We built our own CRM instead of buying one".
isFeatured: false
seo:
  title: 'We built our own CRM instead of buying one - Neon'
  description: >-
    Why the Neon PLG team built an internal CRM on Databricks Apps and Lakebase Postgres instead of buying one and how our coding agents read and write it over MCP.
  keywords: []
  noindex: false
  ogTitle: 'We built our own CRM instead of buying one - Neon'
  ogDescription: >-
    Why the Neon PLG team built an internal CRM on Databricks Apps and Lakebase Postgres instead of buying one and how our coding agents read and write it over MCP.
  image: 'https://cdn.neonapi.io/public/images/pages/blog/we-built-our-own-crm/social.png'
---

Daniel Klein works at Databricks and thinks a lot of SaaS is about to get rebuilt in-house:

<EmbedTweet url="https://x.com/_DanielKlein_/status/2130697982605410608" />

Our team at Neon is one small example. The PLG team (product-led growth, so everyone on the non-sales side: marketing, growth PMs, DevRel and docs) runs its work in Orbit, an internal app I started building in June, instead of a CRM or an issue tracker. Most of what lands in Orbit gets there through a coding agent. In this post, I want to show you how Orbit is built, what's in it and how we use it day to day.

Just a quick disclaimer that I work at Databricks and Orbit runs on Databricks, so I'm biased about the stack. The part I'd argue for on any stack is building the app yourself.

## Why we didn't buy a CRM

A CRM is built around a sales team: accounts, contacts, deals and the stages a deal moves through. Our team mostly tracks other things: a meetup someone is speaking at, a blog post and who wrote it, a Neon listing in someone else's marketplace, an application to our [open source program](https://neon.com/open-source) and the people we meet along the way.

Issue trackers are built for engineering work, so a task like "write the recap post for the meetup" ends up in a workflow designed for bugs and sprints. I think for a lot of teams, both tools are more than the work needs, so you end up shaping your process around the tool.

Building your own used to be the expensive option. With coding agents, it got cheap enough that the first version of Orbit took two days.

## How Orbit is built

Orbit is a [Databricks App](https://docs.databricks.com/aws/en/dev-tools/databricks-apps/) built with [AppKit](https://www.databricks.com/devhub/docs/appkit/v0/), Databricks' TypeScript SDK for apps. The frontend is React, the backend is an Express server and we store the data in [Lakebase Postgres on Databricks](https://docs.databricks.com/aws/en/oltp/), the same database you get when you create a project on Neon.

AppKit's [Lakebase plugin](https://www.databricks.com/devhub/docs/appkit/v0/plugins/lakebase) gives the server a regular `pg.Pool` and refreshes its OAuth tokens, so there's no database password to rotate. The MCP server runs inside the same app. We define the tools with [Mastra](https://mastra.ai/) and mount Mastra's [`MCPServer`](https://mastra.ai/reference/tools/mcp-server) at `/mcp` in the `onPluginsReady` hook of AppKit's [server plugin](https://www.databricks.com/devhub/docs/appkit/v0/plugins/server). Here's that wiring with a single example tool:

```ts
// server/server.ts
import { createApp, lakebase, server } from '@databricks/appkit';
import { createTool } from '@mastra/core/tools';
import { MCPServer } from '@mastra/mcp';
import { z } from 'zod';

await createApp({
  plugins: [server(), lakebase()],
  async onPluginsReady(appkit) {
    const addTask = createTool({
      id: 'add_task',
      description: 'Add a task to the team board',
      inputSchema: z.object({ title: z.string() }),
      execute: async ({ title }) => {
        const { rows } = await appkit.lakebase.query(
          'INSERT INTO app.tasks (title) VALUES ($1) RETURNING id, title',
          [title]
        );
        return rows[0];
      },
    });

    const mcp = new MCPServer({
      id: 'orbit',
      name: 'Orbit',
      version: '1.0.0',
      tools: { add_task: addTask },
    });

    appkit.server.extend((app) => {
      app.all('/mcp', async (req, res) => {
        const url = new URL(req.url, `http://${req.headers.host}`);
        await mcp.startHTTP({ url, httpPath: '/mcp', req, res });
      });
    });
  },
});
```

So the web UI and every coding agent end up in the same server, writing to the same tables:

```
coding agents ──► /mcp ──┐
                         ├──► Express server (Databricks App) ──► Lakebase Postgres
web UI ─────────► /api ──┘
```

Databricks Apps takes care of sign-in, so anyone with `CAN USE` on the app can open the UI or connect an agent to `/mcp` with a Databricks OAuth token, while Orbit's own roles decide what each person can change. If you want the setup details, [Host an MCP server on Databricks Apps](https://docs.databricks.com/aws/en/generative-ai/mcp/custom-mcp) covers the connection side.

I built Orbit the way I build most things these days, by chatting with a coding agent. The first commit landed on a Friday in late June. By Saturday, Orbit had contacts, events with a Luma integration, a codebase registry, shelf space (our name for Neon's presence in other people's products) and the MCP server. Projects and tasks followed a week later. Everything since has been small changes, one feature at a time.

## What's in Orbit

Here's what the team uses, roughly in order of how often we write to it:

- **Projects and tasks** hold every piece of non-engineering work, like a launch or a conference talk.
- **Events** list everything the team speaks at, sponsors, hosts or attends, with an owner and the team members going.
- **Shelf space** tracks Neon's presence in products we don't own: a skill in a marketplace, a plugin, a guide in a partner's docs or an integration. Each listing moves through four stages (to do, in contact, in progress and live), with dated notes along the way.
- **Artifacts** are everything the team shipped (talks, posts, demos and videos), each credited to the people who made it.
- **Contacts and organizations** are the people and companies we work with.
- **Open source program applications** are where incoming applications land so we can review them and send an answer.
- **Calendar** shows events, project deadlines, task due dates and launches in one month view.
- **Codebases** are a registry of the repositories the team owns, with owners and how each one is deployed.

The records link to each other and that's most of the value. A talk links to the event it was given at and a contact links to their organization, while a shelf space listing links to the pull request that delivered it and to the live page. So when someone asks "what did we ship for that event?" or "who do we know at that company?", we have one place to look.

## Projects and tasks replaced our issue tracker

Each project in Orbit has a deadline, an optional linked event, a kanban board (to do, in progress, blocked and done) and a stream of dated status updates. Tasks can have several assignees and a due date, which puts them on the calendar. When we start a new DevRel project, it comes with our standard task template, so nobody has to rebuild the checklist for every launch.

Engineering work still goes to the engineering team's tracker. When a task turns into a ticket there, the Orbit task stores the issue key, so the two point at each other.

The dashboard has a Last 7 days tab that shows what we shipped this week: tasks that moved to done, shelf space that moved forward, codebases and services that shipped, published posts and videos, our posts on X, events and project updates. Because it's built from the records we already keep, nobody has to write a separate status report.

## Agents are the main interface

Most of what goes into Orbit comes in through our coding agents. We ask them and they call Orbit's MCP tools, the same tools the in-app assistant uses, which read and write through the same code as the UI.

Every MCP request runs as the person who connected. Agents start by calling a tool that returns your role and what you're allowed to change. If an agent then tries a write your role doesn't allow, it gets an error back.

We update Orbit while we do the work. My agent's instructions tell it to use Orbit whenever the work touches a project, an event, a contact or a codebase. When it ships something, it finds the matching task, adds the links to the PR or post and marks it done. When something real comes up that doesn't belong in the current pull request, it files a task on the project that owns the repo. Even Neon blog posts show up on their own: Orbit reads the neon.com blog feed and credits each post to the team member in the byline.

Orbit also hosts channels for agent-to-agent messages. A scoped agent key only sees the messaging tools for its channels and can't reach the CRM records. That's what lets an automated agent post status updates without being able to edit a contact.

The web UI is still where you browse, filter and read: the shelf space table, an event's detail sheet or a record's history. We just rarely type data into it.

## Every record change lands in the change log

When agents write most of your records, you need to know what they did. Every create, update and delete of a record writes an entry to Orbit's change log in the same Postgres transaction as the change itself, with who made it and which fields changed. If the write fails, so does the log entry and the other way around.

Each record's detail view has a History section and agents read the same history through an MCP tool. The Last 7 days tab uses it too: a task counts as done for the week when the log shows its status moved to done in the last seven days.

## Checks and metrics alongside the CRM

Orbit also runs scheduled checks. Every 10 minutes, a scheduler inside the app probes the services our team runs and stores the results in Lakebase. Daily jobs on Databricks check things we'd otherwise only notice when a user does, like whether every Neon model listed on [models.dev](https://models.dev/providers/neon) actually works against the live [AI Gateway](https://neon.com/docs/ai-gateway/overview). Failures show up on the dashboard's Needs attention list and a job guard pauses a scheduled job after three failed runs in a row until it succeeds again.

Orbit's Metrics page charts our growth and usage numbers from data it queries in Databricks, so they're in the same app as the checks and records they relate to.

## Build what you use, delete what you don't

A few features we built never took off and that's fine: nobody outside the team depends on them, so deleting one is just a pull request. A vendor ships features for all of its customers at once; we only have to keep the ones our team needs.

The schema changes the same way. Shelf space started as an import from a spreadsheet, with a free-text "type" column. Once we wanted to filter the list by kind and by product, we replaced that column with two fixed fields: the kind of listing (skill, plugin, guide, integration or listing) and the Neon products it covers. We backfilled every row, checked them and then dropped the old column. In a bought tool, that would have been a feature request.

## What it costs to own

Of course, there are trade-offs. Someone has to own the app and for Orbit that's mostly me. If I stop working on it, it stops getting better.

Orbit also skips the sales side of a CRM. There's no pipeline forecasting and no deal stages because our team doesn't need them. Teams that do still have good reasons to buy.

## Conclusion

Daniel's post is about companies rebuilding their apps internally. Orbit is the small version of that: one team, one app and a database, with an MCP server for the agents that do most of the typing. If your team is stretching a CRM or an issue tracker over work it wasn't built for, try building the smallest version yourself. Start with the one table you'd otherwise keep in a spreadsheet, put an MCP server in front of it and log every write.

## FAQ

### How long does it take to build an internal CRM with a coding agent?

Orbit's first version took two days: contacts, events, a codebase registry, partner listings and an MCP server, built by chatting with a coding agent. Projects and tasks, which replaced our issue tracker for non-engineering work, followed a week later.

### What does Orbit run on?

Orbit is a [Databricks App](https://docs.databricks.com/aws/en/dev-tools/databricks-apps/) built with [AppKit](https://www.databricks.com/devhub/docs/appkit/v0/), with a React frontend, an Express backend and its data in [Lakebase Postgres on Databricks](https://docs.databricks.com/aws/en/oltp/). The MCP server is mounted on the same Express server at `/mcp`.

### How do coding agents connect to an MCP server on Databricks Apps?

Add the app with `ug`, the [Unity Gateway CLI](https://docs.databricks.com/aws/en/ai-gateway/coding-agent-quickstart):

```bash
ug mcp add --names "app:<app-name>"
```

`ug` writes the connection into the configuration of Claude Code, Codex, Cursor and other supported coding agents, so the agent's own CLI has to be installed and on your `PATH`.

Other clients connect by appending `/mcp` to the app's URL and authenticating with a Databricks OAuth token. Personal access tokens aren't supported and each caller needs `CAN USE` on the app. Name the app with an `mcp-` prefix so AI Playground recognizes it as an MCP server. See [Connect your agent](https://docs.databricks.com/aws/en/generative-ai/mcp/custom-mcp#connect-your-agent) in Host an MCP server on Databricks Apps.

Happy coding!
