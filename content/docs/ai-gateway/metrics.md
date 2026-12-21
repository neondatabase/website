---
title: AI Gateway metrics
subtitle: Query AI Gateway request, latency, and token metrics with PromQL
summary: >-
  AI Gateway counts the inference requests it receives on each branch, by
  model, with their latency, time to first byte, tokens, and generation time.
  Query these counters with PromQL through the branch's Prometheus-compatible
  telemetry API, using a Neon API key.
enableTableOfContents: true
updatedOn: '2026-12-21T13:28:48.006Z'
---

<Admonition type="note" title="Rolling out">
AI Gateway metrics are rolling out and may not be available for your project yet. Until they are, PromQL queries return no `ai_gateway` series.
</Admonition>

AI Gateway counts the inference requests on each branch. Query the counts with PromQL to see how many requests each model served, which ones failed and why, how long they took, and how many tokens they used.

The gateway counts every request with a valid credential. That includes requests it rejects after the credential checks out, such as a `429` from a rate limit. A request whose credential doesn't verify isn't counted. Counts are kept per branch and per model, and the gateway sends new values about once a minute. Metrics carry only the labels listed on this page, so they never include prompts, responses, or cost.

## Metrics

Every metric is a cumulative counter. Use `rate()` or `increase()` to see how much it changed over a window. The duration metrics are sums of milliseconds: divide one by a request count to get an average.

| Metric                                              | What it counts                                                                                     | Labels                                                                                            |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `ai_gateway_requests_total`                         | Requests                                                                                           | `api_type`, `provider`, `streaming`, `status_class`, `error_origin`, `error_type`, `limit_reason` |
| `ai_gateway_request_duration_milliseconds_total`    | Total request latency, in milliseconds                                                             | `api_type`, `provider`, `streaming`, `status_class`, `error_origin`                               |
| `ai_gateway_time_to_first_byte_milliseconds_total`  | Time to the first byte of successful (`2xx`) responses                                             | `api_type`, `provider`, `streaming`                                                               |
| `ai_gateway_tokens_total`                           | Tokens, for requests that reported complete usage                                                  | `api_type`, `provider`, `token_type`                                                              |
| `ai_gateway_generation_duration_milliseconds_total` | Time spent generating output, for requests that produced output tokens and reported complete usage | `api_type`, `provider`, `streaming`                                                               |

Every series also carries `entity_type="ai_gateway"`, `service_name="neon-ai-gateway"`, `scope_name="neon.ai_gateway.metrics"`, the `project_id` and `branch_id`, `service_instance_id` (the gateway instance that reported it), and `entity_id`, which identifies the model. The `entity_id` value is the model the gateway resolved, which can differ from the ID you sent (for example, `databricks-claude-haiku-4-5` for `claude-haiku-4-5`). It's `unknown` when the gateway couldn't resolve the model.

### Labels

| Label          | Values                                                                                                                                                                                                                                                             |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `api_type`     | The API the request used, for example `chat_completions`                                                                                                                                                                                                           |
| `provider`     | The model provider, for example `anthropic`, or `unknown`                                                                                                                                                                                                          |
| `streaming`    | `true`, `false`, or `unknown`                                                                                                                                                                                                                                      |
| `status_class` | `2xx`, `3xx`, `4xx`, `5xx`, or `other`                                                                                                                                                                                                                             |
| `error_origin` | For `4xx` and `5xx` only: `client` (a problem on the caller's side, such as an invalid request, a missing permission, or a closed connection), `neon` (a gateway decision or failure, such as a rate limit), or `provider` (the model provider returned the error) |
| `error_type`   | For `4xx` and `5xx` only: the error code, for example `unknown_model`, `tpm_rate_limited`, or `timeout`. Anything outside the known set is `other`                                                                                                                 |
| `limit_reason` | For `429` only: `daily_spend_cap`, `tpm_account`, `tpm_model`, `key_tpm`, `key_daily_spend`, `provider_429`, or `other`                                                                                                                                            |
| `token_type`   | `input`, `output`, `cached_input`, `cache_creation`, or `reasoning`                                                                                                                                                                                                |

To see which values your branch has, list them with the `label/<name>/values` route, described below.

## Query metrics

Each branch has a Prometheus-compatible API for reading metrics. Authenticate with a [Neon API key](/docs/manage/api-keys) as a bearer token, against this base URL:

```text
https://console.neon.tech/telemetry/v1/projects/{project_id}/branches/{branch_id}/prometheus/api/v1
```

It supports these routes of the [Prometheus HTTP API](https://prometheus.io/docs/prometheus/latest/querying/api/):

- `/query`: evaluate a PromQL query at one instant.
- `/query_range`: evaluate a query at each `step` between `start` and `end`.
- `/labels` and `/label/{name}/values`: list label names and their values. Use `/label/__name__/values` to list metric names.
- `/series`: list the series that match one or more `match[]` selectors.

For example, to count requests in the last hour by model and status:

```bash shouldWrap
curl -G "https://console.neon.tech/telemetry/v1/projects/$PROJECT_ID/branches/$BRANCH_ID/prometheus/api/v1/query" \
  -H "Authorization: Bearer $NEON_API_KEY" \
  --data-urlencode 'query=sum by (entity_id, status_class) (increase(ai_gateway_requests_total[1h]))'
```

`increase()` and `rate()` estimate from the samples in the window, as in Prometheus, so a new or quiet series can read higher than the exact count. Each gateway instance reports its own series, so always aggregate with `sum`. To read the exact count since a series started, sum the counter without `increase()`, as in `sum by (entity_id) (ai_gateway_requests_total)`. A series starts again from 0 after about 10 minutes without requests, and when a gateway instance restarts, so use this only for recent, steady traffic.

### Example queries

Failed requests in the last hour, by who caused them and why:

```promql
sum by (error_origin, error_type) (increase(ai_gateway_requests_total{status_class=~"4xx|5xx"}[1h]))
```

Rate-limited requests in the last hour, by reason:

```promql
sum by (limit_reason) (increase(ai_gateway_requests_total{limit_reason!=""}[1h]))
```

Average request latency, in milliseconds, over the last hour:

```promql
sum(increase(ai_gateway_request_duration_milliseconds_total[1h])) / sum(increase(ai_gateway_requests_total[1h]))
```

Approximate average time to first byte of successful responses (a successful response with no first-byte time still counts in the denominator):

```promql
sum(increase(ai_gateway_time_to_first_byte_milliseconds_total[1h])) / sum(increase(ai_gateway_requests_total{status_class="2xx"}[1h]))
```

Output tokens per second, by model:

```promql
sum by (entity_id) (rate(ai_gateway_tokens_total{token_type="output"}[5m]))
```

For what each error means and how to fix it, see [AI Gateway troubleshooting](/docs/ai-gateway/troubleshooting).

<NeedHelp/>
