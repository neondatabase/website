---
title: What is a software factory?
subtitle: A software factory is an agent pipeline that turns incoming requests into pull requests that engineers review and merge.
createdAt: '2026-12-07T00:00:00.000Z'
isDraft: false
updatedOn: '2026-12-07T14:41:29.683Z'
---

A software factory is an agent pipeline that turns incoming requests into pull requests. It accepts work from sources like Slack, GitHub issues, and alerts, then moves each request through planning, building, verification, and shipping. Engineers review the plan and approve the pull request before it merges.

An orchestrator tracks each request and decides which stage runs next. Agents can handle separate requests in parallel because each has its own worktree and database branch. The [guide to isolated coding agents](/guides/isolated-subagents-neon-branching) shows how to set up that isolation.

See [How to build a software factory](/software-factory) for the full workflow and a starter template.
