---
title: AI Gateway logs
subtitle: View, search, and download AI Gateway request logs
summary: >-
  AI Gateway writes one log line per inference request with a valid
  credential: the HTTP method, the request path, the model, the status code,
  and the latency. Read the lines on the AI Gateway tab of the Monitoring page
  in the Neon Console, or with neon logs query --source ai_gateway. Levels come
  from the HTTP status, and requests the client closes early log at ERROR.
enableTableOfContents: true
updatedOn: '2026-12-23T13:53:10.638Z'
---

AI Gateway writes one log line for each request to one of its APIs on a branch with a valid credential. Each line gives the HTTP method, the request path, the model, the status code, and how long the request took, so you can see which calls failed and which were slow:

```text
<method> <path> <model> <status> <latency>ms
```

The model shows with a `databricks-` prefix. For example, a chat completions request to `gpt-5-4-nano` that succeeded in 1.2 seconds reads `POST /v1/chat/completions databricks-gpt-5-4-nano 200 1200ms`. When the gateway couldn't resolve the model, the model shows as `-`.

Requests the gateway rejects after the credential checks out are logged too, such as a `429` from a rate limit. A request whose credential doesn't verify, such as one with a missing or invalid token, isn't logged. Log lines don't include prompts or responses.

## View logs

AI Gateway logs live on the branch's [Monitoring page, in the **AI Gateway** tab](/docs/introduction/monitor-logs). Go to **Monitoring** and open the **AI Gateway** tab.

Every line uses the service name `neon-ai-gateway`, so the tab has no service name filter. The scope name tells you which API the request used:

| Scope name                                | API                                                       |
| ----------------------------------------- | --------------------------------------------------------- |
| `neon.ai_gateway.chat_completions`        | [Chat completions](/docs/ai-gateway/chat-completions)     |
| `neon.ai_gateway.openai_responses`        | [OpenAI Responses](/docs/ai-gateway/openai-responses)     |
| `neon.ai_gateway.anthropic_messages`      | [Anthropic Messages](/docs/ai-gateway/anthropic-messages) |
| `neon.ai_gateway.gemini_generate_content` | [Gemini](/docs/ai-gateway/gemini)                         |
| `neon.ai_gateway.embeddings`              | [Embeddings](/docs/ai-gateway/embeddings)                 |
| `neon.ai_gateway.systemone`               | [Decisions](/docs/ai-gateway/decisions)                   |
| `neon.ai_gateway.unknown`                 | The gateway couldn't tell which API the request used      |

## Log levels

A line's level comes from the HTTP status the gateway returned, with one exception: a request the client closes early always logs at `ERROR`.

| Level   | HTTP status                               |
| ------- | ----------------------------------------- |
| `INFO`  | Below 400                                 |
| `WARN`  | 4xx, including `429` rate limits          |
| `ERROR` | 5xx, and requests the client closed early |

An early close logs at `ERROR` even if a response had started, so a stream the client drops partway through logs as `200` at `ERROR`. If the client disconnects before the gateway sends anything, the line records status `499`, which means the client closed the connection, not that the gateway failed. For what other status codes mean, see [Troubleshooting](/docs/ai-gateway/troubleshooting).

## Common log entries

**Seeing `WARN` with `-` for the model? The model ID isn't in the catalog.** The gateway returns `400` with `unknown model` and the ID you sent, and the line shows `-` because it never resolved a model. Run `GET /v1/models` to list the IDs you can use, then check the spelling.

**Seeing `WARN` with a model name and a `400`? The model rejected the request body.** The line doesn't say why. Read the `message` in the response. For example, sending `messages` as a string returns `field 'messages' expects input with json type ... but got 'string'`.

**Seeing `ERROR` on a `200` line? Your client stopped reading a stream early.** The status is `200` because the response had already started. In JSON output, the record's `attributes` show `stream_termination_reason` as `aborted`. The gateway didn't fail, so check your client's cancellation and timeout settings.

**Seeing `ERROR` with status `499`? The client disconnected before the gateway sent a response.** This happens with a request that isn't streamed, when the client's timeout is shorter than the model's response time. Raise the client's timeout so it waits for the full response.

**Request missing from the logs? The credential didn't verify.** A request with an invalid token returns `401` with `invalid or missing credential`, and no line is written. Check that your app sends the value of `NEON_AI_GATEWAY_TOKEN` for the branch.

## Filter and search

For details on filtering by level, searching log lines, Go live, and downloading logs, see [Monitor logs](/docs/introduction/monitor-logs).

You can also read AI Gateway logs from the terminal with [`neon logs query`](/docs/cli/logs):

```bash
neon logs query --source ai_gateway --since 1h
```

To show only server errors and requests the client closed early, filter by level. Rejected requests such as `429`s log at `WARN`, so use `--severity-text WARN` for those:

```bash
neon logs query --source ai_gateway --severity-text ERROR
```

In raw LogQL, or through the [Loki-compatible read API](/docs/cli/logs#loki-read-api), select these lines with `{entity_type="ai_gateway"}`.

<NeedHelp/>
