---
title: OpenTelemetry
subtitle: Send Neon metrics and Postgres logs to any OTEL-compatible observability
  platform
summary: >-
  Neon's OpenTelemetry integration exports Postgres metrics and logs to any
  OTLP-compatible platform, including Grafana OSS, Grafana Cloud, New Relic,
  and Honeycomb, using HTTP or gRPC transport. Use this page when you need to
  forward connection counts, CPU, memory, replication lag, or Postgres log
  events to an external observability backend. Configuration requires only a
  base OTLP endpoint URL and auth credentials. For HTTP, Neon automatically
  appends signal-specific paths (/v1/metrics, /v1/logs) and collects data from
  all computes in a project.
enableTableOfContents: true
updatedOn: '2026-12-11T11:10:29.225Z'
---

<FeatureBetaProps feature_name="OpenTelemetry integration" />

<InfoBlock>
<DocsList title="What you will learn:">
<p>How to configure OpenTelemetry exports from Neon</p>
<p>Setup with Grafana OSS and Tempo</p>
<p>Integration with Grafana Cloud</p>
<p>Example config using New Relic</p>
</DocsList>

<DocsList title="External docs" theme="docs">
<a href="https://opentelemetry.io/docs/specs/otlp/">OpenTelemetry Protocol (OTLP) Specification</a>
<a href="https://grafana.com/docs/opentelemetry/">Grafana Labs OpenTelemetry Documentation</a>
<a href="https://docs.newrelic.com/docs/opentelemetry/best-practices/opentelemetry-otlp/">New Relic OpenTelemetry guide</a>
<a href="https://docs.logbrew.co/guides/opentelemetry">LogBrew OpenTelemetry guide</a>
</DocsList>
</InfoBlock>

Available for Scale plan users, the Neon OpenTelemetry integration lets you export metrics and Postgres logs to any OpenTelemetry Protocol (OTLP) compatible observability platform. This gives you the flexibility to send your Neon data to your preferred monitoring solution, whether that's New Relic, Grafana Cloud, Honeycomb, or any other OTEL-compatible service.

## How it works

The integration uses the OpenTelemetry Protocol (OTLP) to securely transmit Neon metrics and Postgres logs to your chosen destination. By configuring the integration with your OTEL endpoint and authentication credentials, Neon automatically sends data from all computes in your project.

<Admonition type="note">
Data is sent for all computes in your Neon project. For example, if you have multiple branches, each with an attached compute, both metrics and logs will be collected and sent for each compute.
</Admonition>

### Neon metrics

The integration exports these metrics:

- **Connection counts**: Tracks active and idle database connections.
- **Database size**: Monitors total size of all databases in bytes.
- **Replication delay**: Measures replication lag in bytes and seconds.
- **Compute metrics**: Includes CPU and memory usage statistics for your compute.

### Postgres logs

<FeatureBetaProps feature_name="Postgres logs export" />

The Neon OpenTelemetry integration can forward Postgres logs to your destination platform. These logs provide visibility into database activity, errors, and performance.

## Prerequisites

Before getting started, ensure the following:

- You have a Neon account and project. If not, see [Sign up for a Neon account](/docs/get-started/signing-up).
- You have an OpenTelemetry-compatible observability platform account and know your OTLP endpoint URL and authentication credentials (API key, bearer token, or basic auth).

<Steps>

## Set up your observability platform

Choose your preferred observability platform and follow the setup instructions:

### Grafana OSS with Docker OTEL LGTM

For a cost-effective, open-source monitoring stack, you can set up the complete LGTM stack (Loki for logs, Grafana for visualization, Tempo for traces, and Mimir for metrics) with OpenTelemetry integration.

<Admonition type="important" title="Run the collector where Neon can reach it">
Neon sends telemetry from its own servers, so the OpenTelemetry Collector must be reachable from the internet. A collector at `localhost` on your laptop won't receive any data. Run the stack on a server with a public address (for example, a cloud VM) and open port 4318 (HTTP) or 4317 (gRPC) to Neon, or expose a local collector through a tunnel. To try OpenTelemetry without hosting a collector, use [Grafana Cloud](#grafana-cloud) instead.
</Admonition>

**Quick setup with Docker:**

On the server, start the `grafana/otel-lgtm` image, which bundles Grafana, the OpenTelemetry Collector, Prometheus/Mimir, Loki, and Tempo:

```bash
docker run -p 3000:3000 -p 4317:4317 -p 4318:4318 --rm -ti grafana/otel-lgtm
```

This provides:

- **Grafana** on port 3000 (sign in with admin/admin)
- **OpenTelemetry Collector** on port 4318 (HTTP) and port 4317 (gRPC)
- **Prometheus/Mimir**, **Loki**, and **Tempo** for complete observability

Grafana provides this image for development, demo, and testing environments. Grafana's [docker-otel-lgtm repository](https://github.com/grafana/docker-otel-lgtm) also includes [`run-lgtm.sh`](https://github.com/grafana/docker-otel-lgtm/blob/main/run-lgtm.sh), a launcher script that runs the same image with Docker or Podman and keeps data in local folders between restarts. To use it, clone the repository and run `./run-lgtm.sh` from its root. For Windows, Apple Container, and other options, see the repository's README.

### Grafana Cloud

For a fully managed solution, see the dedicated [Grafana Cloud integration guide](/docs/guides/grafana-cloud).

### New Relic

If you use New Relic, you'll need to sign up for an account and get your license key.

1. Sign up for a free account at [newrelic.com](https://newrelic.com) if you haven't already.
2. Once signed in, you'll need your New Relic license key for authentication.

   If you're onboarding for the first time, copy the license key when it's offered to you (this is your **Original account** key).

   <Admonition type="tip">
   If you get stuck in New Relic's onboarding screens and don't see a way to proceed, try opening the Logs or Data Explorer pages in a new browser tab. This can sometimes let you access the main New Relic UI and continue with your setup.
   </Admonition>

   If you missed copying your license key during onboarding, you can create a new one: choose **Ingest - License** as the type.

   <details>
   <summary>Create New Relic license key</summary>
   1. Click on your user menu in the bottom left corner.
   2. Select **API Keys** from the menu.

   ![New Relic profile menu showing API Keys option](/docs/guides/new_relic_api_keys.png) 3. Click **Create a key** and choose **Ingest - License**. Copy the key immediately (you can't view it again later).

   ![New Relic API Keys page showing license key types](/docs/guides/new_relic_copy_key.png)

   Your license key will look something like `eu01xxaa1234567890abcdef1234567890NRAL` (the format varies by region).

   </details>

## Open the OpenTelemetry integration

1. In the Neon Console, navigate to the **Integrations** page in your Neon project.
2. Locate the **OpenTelemetry** card and click **Add**.

   ![open telemetry integration card](/docs/guides/open_telemetry_card.png)

   The sidebar form opens for you to enter your platform's details.

   ![OpenTelemetry integration configuration form](/docs/guides/opentelemetry_config_form.png)

## Select data to export

Choose what data you want to export (at the top of the form):

- **Metrics**: System metrics and database statistics (CPU, memory, connections, etc.)
- **Postgres logs**: Error messages, warnings, connection events, and system notifications

You can enable either or both options based on your monitoring needs.

## Configure the connection

1. **Select your connection protocol**: For most platforms, choose **HTTP** (recommended), which uses HTTP/2 for efficient data transmission. Some environments may require **gRPC** instead.

2. **Enter your Endpoint URL** based on your platform:

   **For Grafana OSS (docker-otel-lgtm)**:
   - `http://your-server-ip:4318`, where `your-server-ip` is the public address or hostname of the server running the stack. Don't use `localhost`: Neon's servers send the data, so `localhost` doesn't point to your machine.

   **For Grafana Cloud**:
   - Use your Grafana Cloud OTLP endpoint (typically `https://otlp-gateway-{region}.grafana.net/otlp`)
   - See the [Grafana Cloud guide](/docs/guides/grafana-cloud) for details

   **For New Relic**:
   - US: `https://otlp.nr-data.net`
   - Europe: `https://otlp.eu01.nr-data.net`
   - See [New Relic's endpoint documentation](https://docs.newrelic.com/docs/opentelemetry/best-practices/opentelemetry-otlp/#configure-endpoint-port-protocol) for other regions

   **For LogBrew**:
   - `https://api.logbrew.co` (Neon appends `/v1/metrics` and `/v1/logs` over HTTP)
   - See the [LogBrew OpenTelemetry guide](https://docs.logbrew.co/guides/opentelemetry) for details

   <Admonition type="note">
   For the HTTP protocol, provide only the **base URL** of your collector or observability platform. Neon appends the signal-specific paths:
   - `/v1/metrics` for metrics
   - `/v1/logs` for logs

   For gRPC, Neon sends to the URL you enter as is.

   For example, if you enter:

   ```
   https://dev-thanos-receive.example.com/api/v1/otlp
   ```

   Neon will send requests to:

   ```
   https://dev-thanos-receive.example.com/api/v1/otlp/v1/metrics
   ```

   and

   ```
   https://dev-thanos-receive.example.com/api/v1/otlp/v1/logs
   ```

   Make sure your observability platform is configured to receive data at these appended paths. If your platform expects data directly at the base URL without suffixes, you may need to adjust the configuration on that side.
   </Admonition>

3. Configure authentication:

   **For Grafana OSS**:
   - No authentication required for local docker setup

   **For Grafana Cloud**:
   - Use **Basic** authentication. Enter your OpenTelemetry instance ID as the username and your Grafana Cloud token as the password. Neon encodes them, so don't Base64-encode them yourself.
   - Get your instance ID and API token from the Grafana Cloud Portal by clicking on the **OpenTelemetry** card

   **For New Relic**:
   - Use **Bearer** or **API Key** with your New Relic license key

   **For LogBrew**:
   - Use **API Key** with your LogBrew server ingest key and set **Custom header name** to `x-logbrew-key`, or use **Bearer** authentication with the same key

   **For other platforms**: Choose the appropriate method:
   - **Bearer**: Enter your bearer token or API key
   - **Basic**: Provide your username and password credentials
   - **API Key**: Enter your API key. You can optionally set a **Custom header name** for the key; it defaults to `api-key` if not specified. Some backends (for example, Honeycomb) expect a different header name, so use this option to match your platform's requirements.

## Configure resource attributes

In the **Resource** section, set the `service.name` attribute to the name your Postgres logs should appear under in your observability platform, such as `neon-postgres-production`.

Logs are event messages; metrics are numeric values sampled over time. This name labels your logs only. Metrics are not tagged with it; they arrive under fixed, Neon-assigned service names. Your data appears as follows:

| Data             | Service name                   | Includes                                                            |
| ---------------- | ------------------------------ | ------------------------------------------------------------------- |
| Postgres logs    | Your configured `service.name` | Errors, warnings, connection events, and other Postgres activity    |
| Database metrics | `sql-metrics`                  | Connections, database size, replication delay, and other statistics |
| Compute metrics  | `compute-host-metrics`         | CPU, memory, and load                                               |

The metric service names are also exposed as the `job` label on each metric.

`service.name` is the only resource attribute Neon exports. Custom resource attributes and custom request headers are not currently supported.

## Complete the setup

Click **Add** to save your configuration and start the data export.

<Admonition type="tip">
You can edit your integration settings at any time from the **Integrations** page in the Neon Console. This allows you to update your endpoint URL, change authentication credentials, or modify resource attributes without having to delete and recreate the integration. If you change the endpoint URL, protocol, or an endpoint override, enter your authentication credentials again. Neon doesn't reuse stored credentials for a new destination.
</Admonition>

## Verify your integration is working

Your Neon data should start appearing in your observability platform within a few minutes.

### For Grafana (OSS and Cloud) users

1. **Access Grafana Explore**: Visit `http://localhost:3000` (admin/admin) or your Grafana Cloud Instance and navigate to **Explore**

2. **Check metrics**: Select your **Prometheus** data source and use this query to check if data is flowing:

   ```promql
   neon_connection_counts
   ```

3. **Create dashboards**: You can visualize using [Grafana Drilldown apps](https://grafana.com/docs/grafana/latest/visualizations/simplified-exploration/) or use the dashboard JSON from [Grafana Cloud Documentation](/docs/guides/grafana-cloud#import-the-neon-dashboard)

### For New Relic users

Use these queries to check if data is flowing:

```sql
FROM Metric SELECT * SINCE 1 hour ago
FROM Log SELECT * SINCE 1 hour ago
```

**Success looks similar to this:**

_Metrics flowing into New Relic_
![Neon metrics appearing in New Relic](/docs/guides/new_relic_metrics_success.png)

_Postgres logs flowing into New Relic_
![Neon PostgreSQL logs appearing in New Relic](/docs/guides/new_relic_logs_success.png)

**Find your data under APM & Services**
![Multiple Neon services in New Relic APM & Services](/docs/guides/new_relic_services.png)

- **Logs**: Check your configured service name in APM & Services (for example, `neon-postgres-production`)
- **Metrics**: Look for the auto-created `compute-host-metrics` and `sql-metrics` services. Metrics are not tagged with your configured `service.name`; see [Configure resource attributes](#configure-resource-attributes).

</Steps>

<Admonition type="note">
You can modify these settings later by editing your integration configuration from the **Integrations** page.
</Admonition>

<Admonition type="note">
Neon computes only send logs and metrics when they are active. If the [Scale to Zero](/docs/introduction/scale-to-zero) feature is enabled and a compute is suspended due to inactivity, no logs or metrics will be sent during the suspension. This may result in gaps in your data. If you notice missing data, check if your compute is suspended. You can verify a compute's status as `Idle` or `Active` on the **Branches** page in the Neon console, and review **Suspend compute** events on the **System operations** tab of the **Monitoring** page.

Additionally, if you are setting up the OpenTelemetry integration for a project with an inactive compute, you'll need to activate the compute before it can send data. To activate it, simply run a query from the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor) or any connected client.
</Admonition>

## Troubleshooting

- **Data isn't appearing in your observability platform**
  1. **Verify your endpoint URL** - Ensure the OTLP endpoint URL is correct for your platform.
  2. **Check authentication** - Verify that your API key, bearer token, or credentials are valid and have the necessary permissions.
  3. **Confirm compute activity** - Make sure your Neon compute is active and running queries.
  4. **Review platform-specific requirements** - Some platforms may have specific configuration requirements for OTLP data ingestion.

- **404 errors on OTLP endpoint**

  If you see errors like the following in your logs:

  ```bash shouldWrap
  Exporting failed. Dropping data. {"error": "not retryable error: Permanent error: rpc error: code = Unimplemented desc = error exporting items, request to https://example.com/otlp/v1/metrics responded with HTTP Status Code 404"}
  ```

  This usually means your observability platform is not accepting data on the signal-specific paths Neon appends to the base URL.

  For the HTTP protocol, Neon appends these suffixes to the base URL you configure:
  - `/v1/metrics` for metrics
  - `/v1/logs` for logs

  **How to fix:**
  - Double-check that your platform supports OTLP ingestion on these paths.
  - If your platform expects data directly at the base URL without suffixes, you may need to change its configuration or use a compatible OTLP gateway.

## Available metrics

Neon exports a set of metrics including system metrics (CPU, RAM), database metrics (connections, rows, deadlocks), and PgBouncer connection pooling metrics (client and server connections).

For a complete list of all metrics and log fields exported by Neon, see the [Metrics and logs reference](/docs/reference/metrics-logs).

<NeedHelp />
