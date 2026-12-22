---
title: Querying consumption metrics
subtitle: Learn how to query project consumption metrics for usage-based plans using the
  Neon API
summary: >-
  The Neon consumption metrics API (/consumption_history/v2) returns project
  usage metrics for compute, storage, data transfer, extra branches,
  Functions, AI Gateway, and Object Storage, plus per-branch metrics. It is available on Launch, Scale, Agent,
  and Enterprise plans. Use the project endpoint for project totals and
  invoicing inputs; use the branch endpoint to attribute compute, storage, and
  Functions usage to individual branches, CI environments, or development
  workflows. Granularity options are hourly, daily, and monthly. Calls do not
  wake suspended compute endpoints.
redirectFrom:
  - /docs/guides/metrics-api
  - /docs/guides/partner-consumption-metrics
  - /docs/manage/orgs-api-consumption
enableTableOfContents: true
updatedOn: '2026-12-22T18:39:21.597Z'
---

Using the Neon API, you can query consumption metrics to track your resource usage. This page covers the project and branch metrics endpoints for usage-based plans. To monitor usage in the Console instead, see [Monitor billing and usage](/docs/introduction/monitor-usage).

| API                               | Endpoint                           | Description                                                                                                            | Plan availability                |
| --------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| **Project metrics (usage-based)** | `/consumption_history/v2/projects` | Returns project metrics for compute, storage, data transfer, extra branches, Functions, AI Gateway, and Object Storage | Launch, Scale, Agent, Enterprise |
| **Branch metrics**                | `/consumption_history/v2/branches` | Returns 17 project metrics broken down by branch, across one or more projects                                          | Launch, Scale, Agent, Enterprise |

<Admonition type="tip">
**Which API should I use?**

- For usage totals per project, use the [project metrics API](#request-overview). It's the only endpoint that returns all 12 project metrics, including snapshot storage, extra branches, and Functions metrics.
- To attribute usage to individual branches within a project, for example, to see which CI or development branches are driving compute, storage, or Functions usage, use the [branch metrics API](#branch-metrics).
- For legacy metrics on older plans, see the [legacy APIs](/docs/guides/consumption-metrics-legacy).

</Admonition>

<Admonition type="note" title="API reference: legacy and current endpoints">
In the [API reference](/docs/reference/api), two similarly named pages cover different paths. **Retrieve project consumption metrics (legacy plans)** is **`GET /consumption_history/projects`** and lists older metrics such as `active_time_seconds` and `compute_time_seconds`. **Retrieve project consumption metrics** (no "legacy plans" in the title) is **`GET /consumption_history/v2/projects`** and documents usage-based metrics, including snapshot storage and Functions metrics, in the **`metrics`** parameter. That page matches this guide; see **[Retrieve project consumption metrics](/docs/reference/api/consumption/get-consumption-history-per-project-v2)**.
</Admonition>

## Find your organization ID

Both endpoints return metrics for the projects in one organization, so every request needs an `org_id`, including requests made with an organization API key. To list the organizations you belong to and their plans, call `GET /users/me/organizations` with your personal API key:

```bash shouldWrap
curl --request GET \
     --url 'https://console.neon.tech/api/v2/users/me/organizations' \
     --header 'Accept: application/json' \
     --header "Authorization: Bearer $NEON_API_KEY" | jq '.organizations[] | {id, name, plan}'
```

```json
{
  "id": "org-morning-bread-81040908",
  "name": "Morning Bread Organization",
  "plan": "free"
}
{
  "id": "org-super-grass-41324851",
  "name": "Super Org Inc",
  "plan": "scale"
}
```

Use the `id` value as `org_id`. Organizations on the Free plan return `403 Forbidden` from these endpoints, and organizations you aren't a member of return `404 Not Found`. You can also copy the organization ID from the organization's **Settings** page in the Neon Console.

## Request overview

Retrieves consumption metrics for Launch, Scale, Agent, and Enterprise plan projects. Returns project usage metrics. History begins at the time of upgrade. Results are ordered by time in ascending order (oldest to newest). Issuing a call to this API does not wake a project's compute endpoint.

**Endpoint:**

```bash
GET https://console.neon.tech/api/v2/consumption_history/v2/projects
```

### Metrics

The response includes these usage metrics:

| Metric                                    | Raw unit              | Converted unit      | Description                                                                                                                                                                                                    |
| ----------------------------------------- | --------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `compute_unit_seconds`                    | CU-seconds            | CU-hours            | CPU time weighted by compute size                                                                                                                                                                              |
| `root_branch_bytes_month`                 | byte-months           | GB-months           | Storage consumed by root branches                                                                                                                                                                              |
| `child_branch_bytes_month`                | byte-months           | GB-months           | Storage consumed by child branches (delta from parent)                                                                                                                                                         |
| `instant_restore_bytes_month`             | byte-months           | GB-months           | Instant restore (PITR) history storage                                                                                                                                                                         |
| `snapshot_storage_bytes_month`            | byte-months           | GB-months           | Storage for [branch snapshots](/docs/guides/backup-restore): manual snapshots are full; scheduled snapshots are full for the first snapshot, then incremental (delta) for subsequent snapshots in the schedule |
| `public_network_transfer_bytes`           | bytes                 | GB                  | Data transfer over the public internet                                                                                                                                                                         |
| `private_network_transfer_bytes`          | bytes                 | GB                  | Data transfer over private networks (for example, AWS PrivateLink)                                                                                                                                             |
| `extra_branches_month`                    | branch-hours          | branch-months       | All child branches per hour (subtract plan allowance before billing)                                                                                                                                           |
| `functions_active_capacity_microseconds`  | capacity-microseconds | Capacity-Hours      | Time Functions spend actively using CPU                                                                                                                                                                        |
| `functions_waiting_capacity_microseconds` | capacity-microseconds | Capacity-Hours      | Time Functions spend waiting on I/O                                                                                                                                                                            |
| `functions_invocations`                   | invocations           | million invocations | Number of function calls                                                                                                                                                                                       |
| `functions_egress_bytes`                  | bytes                 | GB                  | Data sent by Functions                                                                                                                                                                                         |
| `ai_gateway_input_tokens`                 | tokens                | tokens              | Input tokens sent to models through the AI Gateway                                                                                                                                                             |
| `ai_gateway_output_tokens`                | tokens                | tokens              | Output tokens returned by models through the AI Gateway                                                                                                                                                        |
| `ai_gateway_total_tokens`                 | tokens                | tokens              | Input and output tokens combined                                                                                                                                                                               |
| `ai_gateway_cached_input_tokens`          | tokens                | tokens              | Input tokens read from the prompt cache                                                                                                                                                                        |
| `ai_gateway_cache_creation_tokens`        | tokens                | tokens              | Input tokens written to the prompt cache                                                                                                                                                                       |
| `ai_gateway_reasoning_tokens`             | tokens                | tokens              | Reasoning tokens used by reasoning models                                                                                                                                                                      |
| `object_storage_bytes_month`              | byte-months           | GB-months           | Object Storage used                                                                                                                                                                                            |
| `object_storage_network_transfer_bytes`   | bytes                 | GB                  | Data sent out of Object Storage                                                                                                                                                                                |

Use `snapshot_storage_bytes_month` for invoice-aligned, time-windowed snapshot storage reporting.

The four Functions metrics, the six AI Gateway metrics, and `object_storage_network_transfer_bytes` are available from both the project and branch endpoints. `object_storage_bytes_month` is available only from this endpoint.

By default, the AI Gateway metrics are token counts summed across all models, and they don't include cost. Model prices differ, so to bill AI usage per project or branch, you need the counts for each model. If your organization has per-model metrics enabled, set [`group_by=model`](#split-ai-gateway-metrics-by-model) to get them. Otherwise, combine these counts with your own record of which models each project or branch used. For current rates, see [AI Gateway pricing](/docs/introduction/plans#ai-gateway). For current Functions rates, see [Plans](/docs/introduction/plans#functions).

To convert these raw values into readable units and, where applicable, calculate costs, see [Usage and cost calculations](/docs/introduction/usage-calculations).

### Required parameters

- **`from`** (date-time, required): Start date-time for the consumption period in RFC 3339 format. The value is rounded according to the specified granularity. The earliest allowed value is March 1, 2024, at 00:00:00 UTC. Metrics are returned from when the account upgraded to an eligible plan, which may be later. The range must respect the granularity limits (hourly: last 168 hours; daily: last 60 days; monthly: last year).
- **`to`** (date-time, required): End date-time for the consumption period in RFC 3339 format. The value is rounded according to the specified granularity. The range must respect the same granularity limits as `from`.
- **`granularity`** (string, required): Granularity of consumption metrics. Hourly, daily, and monthly metrics are available for the last 168 hours, 60 days, and 1 year, respectively.
- **`org_id`** (string, required): Organization for which the project consumption metrics should be returned.
- **`metrics`** (array of strings, required): List of metrics to include in the response. Possible values: `compute_unit_seconds`, `root_branch_bytes_month`, `child_branch_bytes_month`, `instant_restore_bytes_month`, `snapshot_storage_bytes_month`, `public_network_transfer_bytes`, `private_network_transfer_bytes`, `extra_branches_month`, `functions_active_capacity_microseconds`, `functions_waiting_capacity_microseconds`, `functions_invocations`, `functions_egress_bytes`, `ai_gateway_input_tokens`, `ai_gateway_output_tokens`, `ai_gateway_total_tokens`, `ai_gateway_cached_input_tokens`, `ai_gateway_cache_creation_tokens`, `ai_gateway_reasoning_tokens`, `object_storage_bytes_month`, `object_storage_network_transfer_bytes`. Can be an array of parameter values or a comma-separated list in a single parameter value.

### Date format, range, and granularity

The API requires timestamps in RFC 3339 format (for example, `2024-06-30T15:30:00Z`), including date, time, and timezone; the `Z` indicates UTC. You can use a [timestamp converter](https://it-tools.tech/date-converter) to generate RFC 3339 formatted timestamps. The earliest allowed `from` value is March 1, 2024, at 00:00:00 UTC. Project metrics begin when the account upgrades to an eligible plan, which may be later.

When setting `from` and `to`, keep these limits in mind based on your chosen granularity:

| Granularity | Maximum time range      | Rounding behavior                |
| ----------- | ----------------------- | -------------------------------- |
| `hourly`    | Last 168 hours (7 days) | Rounds to the nearest hour       |
| `daily`     | Last 60 days            | Rounds to the start of the day   |
| `monthly`   | Last year               | Rounds to the start of the month |

Date-time values are automatically rounded according to the specified granularity. For example, `2024-03-15T15:30:00Z` with daily granularity becomes `2024-03-15T00:00:00Z`.

### Optional parameters

- **`project_ids`** (array of strings, 0-100 items): Filter to specific project IDs. If omitted, the response contains all projects. Can be an array of parameter values or a comma-separated list in a single parameter value.
- **`limit`** (integer, 1-100): Number of projects in the response. Default: `10`.
- **`cursor`** (string): Cursor value from the previous response to get the next batch of projects.
- **`group_by`** (string): Set to `model` to return each AI Gateway metric once per model. Every metric in `metrics` must be an `ai_gateway_*` metric. Available only to organizations that have per-model metrics enabled. See [Split AI Gateway metrics by model](#split-ai-gateway-metrics-by-model).

## Example request and response

Replace `$ORG_ID` and `$NEON_API_KEY` with your organization ID and API key, then run the following to retrieve daily metrics for a date range. With `granularity=daily`, the `from` and `to` values must fall within the last 60 days.

```bash shouldWrap
curl --request GET \
  --url "https://console.neon.tech/api/v2/consumption_history/v2/projects?from=2026-10-01T00:00:00Z&to=2026-10-06T00:00:00Z&granularity=daily&org_id=$ORG_ID&metrics=compute_unit_seconds,root_branch_bytes_month,child_branch_bytes_month,instant_restore_bytes_month,snapshot_storage_bytes_month,public_network_transfer_bytes,private_network_transfer_bytes,extra_branches_month,functions_active_capacity_microseconds,functions_waiting_capacity_microseconds,functions_invocations,functions_egress_bytes" \
  --header 'Accept: application/json' \
  --header "Authorization: Bearer $NEON_API_KEY" | jq
```

<Admonition type="note">
`snapshot_storage_bytes_month` reflects snapshot storage for billing over the selected time window. Manual snapshots are billed as full snapshots. Scheduled snapshots are billed as full snapshots for the first scheduled snapshot, then as incremental (delta) storage for subsequent scheduled snapshots.
</Admonition>

<details>
<summary>Response body</summary>

```json
{
  "projects": [
    {
      "project_id": "delicate-dawn-54854667",
      "periods": [
        {
          "period_id": "90c7f107-3fe7-4652-b1da-c61f71043128",
          "period_plan": "launch",
          "period_start": "2026-02-02T18:04:52Z",
          "consumption": [
            {
              "timeframe_start": "2026-02-04T00:00:00Z",
              "timeframe_end": "2026-02-05T00:00:00Z",
              "metrics": [
                {
                  "metric_name": "compute_unit_seconds",
                  "value": 84
                },
                {
                  "metric_name": "root_branch_bytes_month",
                  "value": 758513664
                },
                {
                  "metric_name": "instant_restore_bytes_month",
                  "value": 98344
                },
                {
                  "metric_name": "snapshot_storage_bytes_month",
                  "value": 0
                },
                {
                  "metric_name": "public_network_transfer_bytes",
                  "value": 1414
                }
              ]
            },
            {
              "timeframe_start": "2026-02-05T00:00:00Z",
              "timeframe_end": "2026-02-06T00:00:00Z",
              "metrics": [
                {
                  "metric_name": "compute_unit_seconds",
                  "value": 236
                },
                {
                  "metric_name": "root_branch_bytes_month",
                  "value": 758611968
                },
                {
                  "metric_name": "instant_restore_bytes_month",
                  "value": 983488
                },
                {
                  "metric_name": "snapshot_storage_bytes_month",
                  "value": 0
                },
                {
                  "metric_name": "public_network_transfer_bytes",
                  "value": 2184
                }
              ]
            }
          ]
        }
      ]
    }
  ],
  "pagination": {
    "cursor": "delicate-dawn-54854667"
  }
}
```

</details>

<Admonition type="tip">
You can also query individual metrics by specifying only the ones you need in the `metrics` parameter. Metrics with a value of zero for a given timeframe may be omitted from the response.
</Admonition>

For full API details including all parameters and response schema, see [Retrieve project consumption metrics](/docs/reference/api/consumption/get-consumption-history-per-project-v2). To build a request for a custom time range, use the prompt below with an AI assistant.

<CopyPrompt src="/prompts/consumption-api-prompt.md" description="Copy this prompt to have an AI assistant help you build the curl command for your desired time period." />

The following sections cover paging through many projects, polling behavior, and handling errors.

## Pagination

The project consumption metrics endpoint uses cursor-based pagination. The response includes a `pagination` object with a `cursor` value. Pass that value as-is; don't build it from project IDs. To get the next page, send another request with that `cursor` in the query string and the same `from`, `to`, `granularity`, `org_id`, and `metrics` as your first request.

Example request for the next page (using the `cursor` from the previous response):

```bash shouldWrap
curl --request GET \
     --url "https://console.neon.tech/api/v2/consumption_history/v2/projects?cursor=divine-tree-77657175&limit=10&from=2026-10-01T00%3A00%3A00Z&to=2026-10-06T00%3A00%3A00Z&granularity=daily&org_id=$ORG_ID&metrics=compute_unit_seconds,root_branch_bytes_month,child_branch_bytes_month,instant_restore_bytes_month,snapshot_storage_bytes_month,public_network_transfer_bytes,private_network_transfer_bytes,extra_branches_month,functions_active_capacity_microseconds,functions_waiting_capacity_microseconds,functions_invocations,functions_egress_bytes" \
     --header 'accept: application/json' \
     --header "authorization: Bearer $NEON_API_KEY"
```

In the URL above, the **`cursor`** parameter is `cursor=divine-tree-77657175`. Replace that value with the `cursor` from your previous response's `pagination` object.

## Consumption polling

Neon's consumption data is updated approximately every 15 minutes. A minimum interval of 15 minutes between API calls is recommended. For reporting or invoicing, you can pull usage data at that interval or choose your own; Neon does not dictate how often you poll or how you bill your users.

The consumption API endpoints share a single rate limiter of approximately 50 requests per minute per account. Neon uses a **token bucket** approach, which refills at a steady rate and allows short bursts within the bucket size, so the limit behaves like a sliding window rather than a fixed reset every minute. For more details, see [Token bucket](https://en.wikipedia.org/wiki/Token_bucket).

Calling the consumption APIs does not wake computes that have been suspended due to inactivity, so polling will not increase your consumption.

The [project metrics endpoint](#request-overview) on this page returns project usage metrics. The legacy APIs return different metrics that don't map to usage-based line items; see [Query consumption metrics (legacy)](/docs/guides/consumption-metrics-legacy) for those endpoints.

## Error responses

Common error responses you may encounter:

- **400 Bad Request**: The request is invalid. For example, `from` is before March 1, 2024, or the endpoint doesn't support a metric (such as `extra_branches_month` on the branch endpoint). A request with `group_by=model` also returns `400` when it includes a metric that isn't an AI Gateway metric, or when it reads AI Gateway metrics and your organization doesn't have per-model metrics enabled. See [Split AI Gateway metrics by model](#split-ai-gateway-metrics-by-model).
- **403 Forbidden**: This endpoint is not available for your plan. It is only supported with Launch, Scale, Agent, and Enterprise plan accounts.
- **404 Not Found**: Account is not a member of the organization specified by `org_id`.
- **406 Not Acceptable**: The specified date-time range is outside the boundaries of the specified granularity. Adjust your `from` and `to` values or select a different `granularity`.
- **429 Too Many Requests**: Too many requests. Wait before retrying.

## Build a usage dashboard

For a full example that uses this API to build a usage dashboard with Next.js (including charts, project filtering, and reporting), see [Building a Usage Dashboard with Neon's Consumption API](/guides/usage-dashboard-consumption-api). The guide includes a [sample application on GitHub](https://github.com/dhanushreddy291/neon-usage-dashboard) that you can clone and run to visualize your usage-based metrics.

## Branch metrics

The branch metrics endpoint returns per-branch consumption data across one or more projects. Use it when you need to see which branches within a project are driving usage, for example, attributing compute costs across CI branches, development environments, or feature branches.

**Endpoint:**

```bash
GET https://console.neon.tech/api/v2/consumption_history/v2/branches
```

### Metrics (#metrics-2)

17 of the 20 project metrics are available on this endpoint:

| Metric                                    | Description                                             |
| ----------------------------------------- | ------------------------------------------------------- |
| `compute_unit_seconds`                    | CPU time weighted by compute size                       |
| `root_branch_bytes_month`                 | Storage consumed by root branches                       |
| `child_branch_bytes_month`                | Storage consumed by child branches                      |
| `instant_restore_bytes_month`             | Instant restore (PITR) history storage                  |
| `public_network_transfer_bytes`           | Data transfer over the public internet                  |
| `private_network_transfer_bytes`          | Data transfer over private networks                     |
| `functions_active_capacity_microseconds`  | Time Functions spend actively using CPU                 |
| `functions_waiting_capacity_microseconds` | Time Functions spend waiting on I/O                     |
| `functions_invocations`                   | Number of function calls                                |
| `functions_egress_bytes`                  | Data sent by Functions                                  |
| `ai_gateway_input_tokens`                 | Input tokens sent to models through the AI Gateway      |
| `ai_gateway_output_tokens`                | Output tokens returned by models through the AI Gateway |
| `ai_gateway_total_tokens`                 | Input and output tokens combined                        |
| `ai_gateway_cached_input_tokens`          | Input tokens read from the prompt cache                 |
| `ai_gateway_cache_creation_tokens`        | Input tokens written to the prompt cache                |
| `ai_gateway_reasoning_tokens`             | Reasoning tokens used by reasoning models               |
| `object_storage_network_transfer_bytes`   | Data sent out of Object Storage                         |

`extra_branches_month`, `snapshot_storage_bytes_month`, and `object_storage_bytes_month` are not available on this endpoint. Use the [project metrics endpoint](#request-overview) for those.

### Required parameters (#required-parameters-2)

- **`project_ids`** (array of strings, 1-100, required): Projects to include. Unlike the project endpoint, `project_ids` is always required here.
- **`from`** (date-time, required): Start of the consumption period in RFC 3339 format.
- **`to`** (date-time, required): End of the consumption period in RFC 3339 format.
- **`granularity`** (string, required): `hourly`, `daily`, or `monthly`. Subject to the same window limits as the project endpoint.
- **`org_id`** (string, required): Organization ID.
- **`metrics`** (array of strings, required): One or more of the 17 supported metrics above.

### Optional parameters (#optional-parameters-2)

- **`branch_ids`** (array of strings, up to 100): Filter to specific branches. If omitted, all branches in the specified projects are returned.
- **`limit`** (integer, 1-1000): Branches per page. Default: 100.
- **`cursor`** (string): Pagination cursor from the previous response.
- **`group_by`** (string): Set to `model` to return each AI Gateway metric once per model. Every metric in `metrics` must be an `ai_gateway_*` metric. Available only to organizations that have per-model metrics enabled. See [Split AI Gateway metrics by model](#split-ai-gateway-metrics-by-model).

### Example request and response (#example-request-and-response-2)

```bash shouldWrap
curl --request GET \
  --url "https://console.neon.tech/api/v2/consumption_history/v2/branches?project_ids=$PROJECT_ID&org_id=$ORG_ID&from=2026-10-01T00:00:00Z&to=2026-10-06T00:00:00Z&granularity=daily&metrics=compute_unit_seconds,root_branch_bytes_month,child_branch_bytes_month" \
  --header "Authorization: Bearer $NEON_API_KEY" \
  --header 'Accept: application/json' | jq
```

<details>
<summary>Response body</summary>

```json
{
  "branches": [
    {
      "branch_id": "br-young-sky-a1b2c3d4",
      "project_id": "calm-night-03860858",
      "periods": [
        {
          "period_id": "7f3a1c2d-4e5f-6a7b-8c9d-0e1f2a3b4c5d",
          "period_plan": "launch",
          "period_start": "2026-05-01T00:00:00Z",
          "consumption": [
            {
              "timeframe_start": "2026-05-01T00:00:00Z",
              "timeframe_end": "2026-05-02T00:00:00Z",
              "metrics": [
                { "metric_name": "compute_unit_seconds", "value": 1440 },
                { "metric_name": "root_branch_bytes_month", "value": 875309056 },
                { "metric_name": "child_branch_bytes_month", "value": 0 }
              ]
            }
          ]
        }
      ]
    }
  ],
  "pagination": {
    "cursor": "br-young-sky-a1b2c3d4"
  }
}
```

</details>

For full API details, see [Retrieve branch consumption metrics](/docs/reference/api/consumption/get-consumption-history-per-branch-v2).

## Split AI Gateway metrics by model

<EarlyAccessProps feature_name="Per-model AI Gateway metrics" />

By default, each AI Gateway metric is one total across every model. To get one value per model, add `group_by=model` to a request on the project or branch endpoint. This only works for organizations that have per-model metrics enabled.

With `group_by=model`:

- Every metric in `metrics` must be an `ai_gateway_*` metric. Including any other metric returns `400 Bad Request` with the message `group_by=model needs only ai_gateway metrics`.
- Each metric appears once per model, and each value has a `model` field. The model name is the model's short id, as listed by [`GET /v1/models`](/docs/ai-gateway/models#list-available-models) (for example, `claude-sonnet-4-6`). Usage with no model name is reported as `unknown`.
- Adding up a metric's values across all models gives the same total you get without `group_by`.
- If your organization doesn't have per-model metrics enabled, a request that reads AI Gateway metrics returns `400 Bad Request` with the message `group_by is not available`.

Leave out `group_by` for the default response, which has no `model` field.

```bash shouldWrap
curl --request GET \
  --url "https://console.neon.tech/api/v2/consumption_history/v2/projects?from=2026-10-01T00:00:00Z&to=2026-10-02T00:00:00Z&granularity=daily&org_id=$ORG_ID&metrics=ai_gateway_input_tokens,ai_gateway_output_tokens&group_by=model" \
  --header 'Accept: application/json' \
  --header "Authorization: Bearer $NEON_API_KEY" | jq
```

<details>
<summary>Response body</summary>

```json
{
  "projects": [
    {
      "project_id": "delicate-dawn-54854667",
      "periods": [
        {
          "period_id": "90c7f107-3fe7-4652-b1da-c61f71043128",
          "period_plan": "launch",
          "period_start": "2026-02-02T18:04:52Z",
          "consumption": [
            {
              "timeframe_start": "2026-10-01T00:00:00Z",
              "timeframe_end": "2026-10-02T00:00:00Z",
              "metrics": [
                {
                  "metric_name": "ai_gateway_input_tokens",
                  "model": "claude-sonnet-4-6",
                  "value": 182400
                },
                {
                  "metric_name": "ai_gateway_input_tokens",
                  "model": "gpt-5-4-mini",
                  "value": 51200
                },
                {
                  "metric_name": "ai_gateway_output_tokens",
                  "model": "claude-sonnet-4-6",
                  "value": 24100
                },
                {
                  "metric_name": "ai_gateway_output_tokens",
                  "model": "gpt-5-4-mini",
                  "value": 9800
                }
              ]
            }
          ]
        }
      ]
    }
  ],
  "pagination": {
    "cursor": "delicate-dawn-54854667"
  }
}
```

</details>

The branch endpoint accepts the same parameter and adds the same `model` field to each value in its response.

<NeedHelp/>
