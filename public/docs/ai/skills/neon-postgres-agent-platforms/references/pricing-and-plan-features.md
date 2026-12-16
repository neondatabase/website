# Agent Plan limits, pricing and consumption

## Choose limits by organization

Use the [integration guide](https://neon.com/docs/guides/ai-agent-integration.md#project-limits-by-organization)
for per-project limits and [Agent vs Scale](https://neon.com/docs/introduction/agent-plan.md#agent-vs-scale)
for plan differences. Neon raises project limits incrementally as the fleet
grows. Check available capacity before a batch provision or transfer.

| Per project | Sponsored free organization | Paid Agent organization |
| --- | --- | --- |
| Branches | 10 | Up to 1,000 |
| Manual snapshots | 1 | 100 |
| Compute range | 0.25 to 2 CU | 0.25 to 16 CU |
| Instant restore history | 1 day | Up to 7 days |
| Minimum idle timeout | 5 minutes | 1 minute |

The paid Agent plan allows 5 root branches and up to 3 read replicas per
project. Fixed compute also tops out at 16 CU. Automated snapshot schedules
are available on request. On paid plans, scheduled snapshots don't count
against the manual limit. [Snapshot storage](https://neon.com/docs/ai/ai-database-versioning.md)
is billed separately.

Neon sponsors the free organization. Use the live [Agent pricing and program
benefits](https://neon.com/docs/introduction/agent-plan.md#pricing) for
paid rates, transfer allowances and credit amounts. General use credits are
for platforms that aren't already enrolled in the Neon Startup Program.

## Track consumption

Set [project quotas](https://neon.com/docs/guides/consumption-limits.md) in
`settings.quota` on creation or update. `active_time_seconds` counts time
running; `compute_time_seconds` also accounts for compute size.
`data_transfer_bytes` caps project egress per billing period.
`logical_size_bytes` caps each branch separately for its lifetime.
Alert tenants before they reach their limits.

For the paid fleet, query [consumption metrics](https://neon.com/docs/guides/consumption-metrics.md)
with `org_id`, `from`, `to`, `granularity` and `metrics`. Follow pagination
and use the units in the guide before multiplying by a rate.

- `GET /api/v2/consumption_history/v2/projects` returns billing-aligned
  project totals. The [consumption sample](MANAGEMENT_API_SAMPLES.md#consumption-api-v2)
  uses `consumption.perProjectV2`. Its defaults cover compute, storage,
  network transfer and extra branches. Request service metrics such as
  `functions_invocations`, `ai_gateway_total_tokens` or `object_storage_bytes_month`
  explicitly.
- `GET /api/v2/consumption_history/v2/branches` breaks usage down by branch.
  Supply `project_ids` for 1 to 100 projects. `extra_branches_month`,
  `snapshot_storage_bytes_month` and `object_storage_bytes_month` are
  project-only. See the [branch metrics list](https://neon.com/docs/guides/consumption-metrics.md#branch-metrics).

## Support and compliance

Use the shared support channel or your Neon representative for technical
issues, billing, custom rate limits, backup schedules and co-marketing.
For project limit increases, send the organization IDs, expected growth and
timeline to [agents@neon.tech](mailto:agents@neon.tech).

Confirm HIPAA eligibility and terms with your Neon representative. Follow
the [HIPAA requirements](https://neon.com/docs/security/hipaa.md), including
the Business Associate Agreement and organization and project settings,
before processing protected health information.
