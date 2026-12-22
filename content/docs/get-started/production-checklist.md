---
title: Getting ready for production
subtitle: 'Guidelines to optimize price, performance, and reliability'
summary: >-
  A production readiness checklist for Lakebase Postgres on Neon covering plan selection,
  spending limits, region placement, autoscaling limits, branch protection, and connection
  pooling. Use this page when moving a Neon project out of development. It
  covers scale-to-zero tradeoffs, instant restore history windows, snapshot
  schedules, IP Allow, pg_stat_statements for query monitoring, and metric
  exports to Datadog, Grafana, or any OTEL-compatible platform.
enableTableOfContents: true
redirectFrom:
  - /docs/get-started-with-neon/production-checklist
updatedOn: '2026-12-03T15:15:27.352Z'
---

<CheckList title="Production checklist">

<CheckItem title="1. Use a paid plan for production workloads" href="#use-a-paid-plan-for-production-workloads">
  Paid plans are usage-based, so your app won't stop or be limited as it grows. The Free plan includes compute hour limits, making it better suited for prototyping.
</CheckItem>
<CheckItem title="2. Use spending limits for notifications only in production" href="#use-spending-limits-for-notifications-only-in-production">
  Suspension is designed for development and test organizations. In production, a reached spending limit takes your databases, Functions, and Object Storage offline, so use notifications only.
</CheckItem>
<CheckItem title="3. Choose a region close to your application" href="#choose-a-region-close-to-your-application">
  Deploy your Neon project in the nearest available region to your application to minimize network latency.
</CheckItem>
<CheckItem title="4. Keep your production branch as the default" href="#keep-your-production-branch-as-the-default-root-branch">
  Your production branch should be a root branch set as the default to ensure compute availability, enable snapshots, and simplify billing.
</CheckItem>
<CheckItem title="5. Protect your production branch" href="#protect-your-production-branch">
  Mark production branches as protected to prevent accidental resets or destructive operations.
</CheckItem>
<CheckItem title="6. Enable autoscaling and set appropriate limits" href="#enable-autoscaling-and-set-appropriate-limits">
  Autoscaling lets your database handle traffic spikes automatically. Set limits that balance performance with cost.
</CheckItem>
<CheckItem title="7. Decide whether scale-to-zero is acceptable" href="#decide-whether-scale-to-zero-is-acceptable">
  Scale-to-zero is great for development and bursty usage. For production, disable it if you need consistently low latency.
</CheckItem>
<CheckItem title="8. Test connection retries using the Neon API" href="#test-connection-retries-using-the-neon-api">
  Brief disconnects can happen during scaling or maintenance. Verify your application reconnects automatically.
</CheckItem>
<CheckItem title="9. Size the history window for instant restore" href="#size-the-history-window-for-instant-restore">
  On paid plans, Neon keeps 1 day of change history by default for **instant restore**. Increasing the history window gives more recovery depth, with storage tradeoffs.
</CheckItem>
<CheckItem title="10. Consider snapshot schedules" href="#consider-snapshot-schedules">
  Snapshot schedules provide consistent backups for point-in-time restore, independently of your history window.
</CheckItem>
<CheckItem title="11. Test your restore workflow" href="#test-your-restore-workflow">
  Plan whether you'll restore in place or from a snapshot, and how your application will switch if needed.
</CheckItem>
<CheckItem title="12. Clean up your branches regularly" href="#clean-up-your-branches-regularly">
  Set branch expiration times and add cleanup logic to automated workflows to avoid unnecessary storage costs.
</CheckItem>
<CheckItem title="13. Use pooled connections where they make sense" href="#use-pooled-connections-where-they-make-sense">
  Connection pooling improves concurrency for web and serverless apps, but may not be appropriate for migrations or long-running tasks.
</CheckItem>
<CheckItem title="14. Restrict access to production data" href="#restrict-access-to-production-data">
  Limit database access to trusted sources using IP Allow to reduce the risk of unauthorized changes.
</CheckItem>
<CheckItem title="15. Install pg_stat_statements" href="#install-pgstatstatements">
  Query execution times and frequency yourself with SQL or `neon inspect`. The Console's Query performance view works without it.
</CheckItem>
<CheckItem title="16. Integrate with your existing observability stack" href="#integrate-with-your-existing-observability-stack">
  Export Neon metrics to Datadog, Grafana, or any OTEL-compatible platform to monitor usage and capacity alongside your existing systems.
</CheckItem>

</CheckList>

<Steps>

## Use a paid plan for production workloads

Neon's paid plans are fully usage-based, which means your database is never subject to fixed limits that can stop your application as traffic grows. You pay for the compute and storage you use each month, without minimums.

The Free plan is designed to support experimentation and prototyping and includes compute hour limits. It should be avoided for production workloads where uninterrupted availability matters.

If you need technical support beyond billing, the Scale plan includes standard support from Neon's support team.

Keep reading: [Neon plans](/docs/introduction/plans)

## Use spending limits for notifications only in production

A [spending limit](/docs/introduction/spending-limits) can email your organization admins as spending grows and, optionally, suspend services when usage reaches the limit. Suspension is a good fit for development, test, and experimental organizations, where stopping work is better than an unexpected bill.

For production, turn suspension off and keep notifications only. When a limit with suspension is reached, Neon suspends Postgres compute, Functions, and Object Storage access across the whole organization, so your application stops serving requests until an admin raises the limit or the month resets. New limits suspend services by default, so check the setting on any limit you set for a production organization.

A spending limit applies to an entire organization. To use suspension for development without risking production, keep production projects in their own organization.

Keep reading: [Spending limits](/docs/introduction/spending-limits)

## Choose a region close to your application

Network latency is one of the most common contributors to database response time: even a well-tuned database will feel slow if it's geographically far from your application servers. When creating a Neon project, choose the region that is closest to where your application runs.

Keep reading: [Neon regions](/docs/introduction/regions)

## Keep your production branch as the default root branch

Your production database should run on a [root branch](/docs/reference/glossary#root-branch) that is set as the project's [default branch](/docs/reference/glossary#default-branch). Neon projects are configured this way by default. Using a root branch enables [snapshots](/docs/guides/backup-restore), provides simpler billing (based on actual data size rather than accumulated changes), and prevents accidental deletion.

Keep reading: [Manage branches](/docs/manage/branches)

## Protect your production branch

Neon makes it easy to branch, reset, and restore databases. In production, that power should be paired with explicit safeguards. Branch protection helps ensure that powerful features like restore, reset, and snapshot operations are used deliberately when applied to production data. This is especially important in teams or automated environments.

![Protect branch button](/docs/guides/ip_allow_set_as_protected.png)

Keep reading: [Protected branches](/docs/guides/protected-branches)

## Enable autoscaling and set appropriate limits

Neon autoscaling automatically adjusts compute resources based on your workload, allowing your database to absorb traffic spikes without manual intervention. For production workloads:

- **Minimum compute size**: Set a minimum high enough so your working set (frequently accessed data) can be fully cached in memory. This is important because Neon's [compute cache](/docs/reference/glossary#compute-cache) is tied to your compute size. When the compute scales down and the cache shrinks, frequently accessed data may be evicted and need to be reloaded from storage, which impacts performance.

- **Maximum compute size**: Set a maximum that provides enough extra capacity for traffic spikes. The maximum also determines your available local disk space, which is used for things like temporary files, complex queries, [pg_repack](/docs/extensions/pg_repack), and replication.

A safe minimum combined with a sufficiently high maximum will give you the best performance while avoiding unnecessary baseline cost.

![Autoscaling control](/docs/get-started/autoscaling_control.png)

Keep reading:

- [How to size your compute](/docs/manage/computes#how-to-size-your-compute)
- [Autoscaling configuration](/docs/introduction/autoscaling#configuring-autoscaling)
- [Monitor working set size](/docs/introduction/monitoring-page#working-set-size)
- [How the autoscaling algorithm works](/docs/guides/autoscaling-algorithm)

## Decide whether scale-to-zero is acceptable

Scale-to-zero allows Neon to suspend compute after a period of inactivity. This is a highly effective way to save costs in development environments and workloads with intermittent usage. For production workloads, the decision depends on your latency requirements.

If occasional cold starts are acceptable for your application (for example, for internal tools), leaving scale-to-zero enabled will be the most cost-effective choice.

Consider disabling scale-to-zero if:

- Your application requires consistently low latency
- Cold-start delays are unacceptable for user-facing requests
- You rely on long-lived sessions or in-memory state

Keep reading: [Scale to zero configuration](/docs/guides/scale-to-zero-guide)

## Test connection retries using the Neon API

In a serverless architecture, brief connection interruptions can occur during scaling events or maintenance. Most database drivers and connection pools already implement retry logic for transient failures, but rather than assuming this works, you should test it.

Our recommended approach:

- Use the Neon Console, CLI, or API to trigger a compute restart
- Observe how your application behaves during the restart
- Confirm that connections are re-established automatically without user-facing errors

```bash
curl --request POST \
     --url https://console.neon.tech/api/v2/projects/{project_id}/endpoints/{endpoint_id}/restart \
     --header 'accept: application/json' \
     --header "authorization: Bearer $NEON_API_KEY"
```

With the Neon CLI:

```bash
neon postgres computes restart <endpoint_id> --project-id <project_id>
```

Keep reading:

- [Restart a compute](/docs/manage/computes#restart-a-compute)
- [Build connection timeout handling into your application](/docs/connect/connection-latency#build-connection-timeout-handling-into-your-application)
- [Maintenance and updates overview](/docs/manage/maintenance-updates-overview)

## Size the history window for instant restore

**[Instant restore](/docs/postgres/backup-restore/branch-restore)** lets you roll a branch's database timeline back in time. How far back you can go depends on the **history window** you configure (under **Settings → Postgres**). On paid plans, the default history window is 1 day, which you can increase up to 7 days on Launch or 30 days on Scale.

A longer history window gives you more flexibility to recover from bugs discovered later or accidental data loss. However, longer windows retain more change history, which increases **History** usage on your bill. Choose a window that balances recovery needs with predictable storage costs.

Keep reading: [Storage and billing for instant restore](/docs/postgres/backup-restore/history-window#storage-and-billing)

## Consider snapshot schedules

Snapshot schedules provide regular, durable restore points taken daily, weekly, or monthly. While **[instant restore](/docs/postgres/backup-restore/branch-restore)** lets you roll back to any moment still inside your **history window**, snapshots capture stable points in time that you can return to later, ensuring that recovery points exist even if they fall outside your chosen history window.

Snapshot schedules are only available on [root branches](/docs/manage/branches#root-branch).

![Snapshot schedule](/docs/guides/backup_restore_ui.png)

Keep reading: [Snapshot schedules](/docs/guides/backup-restore#create-backup-schedules)

## Test your restore workflow

Don't wait for an incident to learn how restore works. Plan and test your recovery process in advance.

**Database restore** (Postgres + Managed Better Auth) uses Neon's built-in capabilities:

- [Instant branch restores](/docs/guides/backup-restore#instantly-restore-a-branch), where the existing branch is restored to a previous state
- [Restore from a snapshot into the same branch](/docs/guides/backup-restore#one-step-restore)
- [Restore from a snapshot into a new branch](/docs/guides/backup-restore#multi-step-restore)

Plan and test which restore method you will use for production incidents, how your application will switch connections if a new branch is created, and how you will validate restored data before resuming traffic.

## Clean up your branches regularly

Neon's branching makes it easy to create preview, test, and temporary environments. Over time, unused branches can accumulate and contribute to unnecessary storage usage. To keep costs and complexity under control:

- Set expiration times for preview and test branches
- Add explicit delete steps to automated branching workflows
- Periodically review and remove branches that are no longer in use

Keep reading:

- [Branch expiration](/docs/guides/branch-expiration)
- [Automate branching with GitHub Actions](/docs/guides/branching-github-actions)
- [Plans and billing](/docs/introduction/plans)

## Use pooled connections where they make sense

Connection pooling increases the number of concurrent clients your database can serve (up to 10,000) by reusing a smaller number of backend connections. This reduces connection overhead and improves performance in web and serverless applications.

However, pooled connections are not appropriate for all workloads. Avoid them for:

- Long-running database migrations
- Workloads that rely on session-level state
- Administrative tasks that require persistent connections (for example, `pg_dump`)
- Logical replication (CDC tools like Fivetran, Airbyte)

Keep reading: [Connection pooling](/docs/connect/connection-pooling)

## Restrict access to production data

Neon's IP Allow feature ensures that only trusted IP addresses can connect to your database, preventing unauthorized access and enhancing security. Combine an allowlist with protected branches for enhanced security. IP Allow restricts Postgres connections only: it doesn't protect the Data API, Realtime, Managed Better Auth, Object Storage, the AI Gateway, or Function URLs, and Realtime and Managed Better Auth also stop working while it's enabled. See [IP Allow and other Neon services](/docs/introduction/ip-allow#ip-allow-and-other-neon-services).

![IP Allow settings](/docs/get-started/ip_allow_settings.png)

Keep reading: [IP Allow](/docs/introduction/ip-allow)

For the full list of security controls to set up before production, see the [Security checklist](/docs/security/security-checklist).

## Install pg_stat_statements

The [pg_stat_statements extension](/docs/extensions/pg_stat_statements) tracks how often each query runs and how long it takes. The Console's [Query performance](/docs/introduction/monitor-query-performance) view shows this data without any setup. Install the extension in your database to query the statistics yourself with SQL or to use [`neon inspect`](/docs/cli/inspect):

```sql
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
```

The statistics gathered by this extension require little overhead and let you quickly access metrics like:

- [Most frequently executed queries](/docs/postgresql/query-performance#most-frequently-executed-queries)
- [Longest running queries](/docs/postgresql/query-performance#long-running-queries)
- [Queries that return the most rows](/docs/postgresql/query-performance#queries-that-return-the-most-rows)

You can also use the **Monitoring Dashboard** in the Neon Console to view live graphs for system and database metrics like CPU, RAM, and connections.

![Monitoring page connections graph](/docs/introduction/monitor_connections.png)

Keep reading:

- [Query performance](/docs/postgresql/query-performance)
- [Monitoring](/docs/introduction/monitoring)

## Integrate with your existing observability stack

If you already operate an observability platform, you can export Neon metrics and logs to monitor database behavior alongside the rest of your system. This helps you:

- Track connection counts and usage patterns
- Monitor compute and storage growth over time
- Correlate database behavior with application-level events

You can export to any OTLP-compatible platform, Datadog, or Grafana Cloud.

Keep reading:

- [OpenTelemetry export guide](/docs/guides/opentelemetry)
- [Datadog export guide](/docs/guides/datadog)
- [Grafana Cloud export guide](/docs/guides/grafana-cloud)

</Steps>

<NeedHelp/>
