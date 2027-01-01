---
title: 'Neon CLI command: data-api'
subtitle: Provision and manage the Neon Data API from the CLI
summary: >-
  Covers the usage of the `data-api` command in the Neon CLI to create, inspect,
  update, refresh, and delete the Neon Data API for a database.
enableTableOfContents: true
updatedOn: '2026-12-23T01:00:45.126Z'
redirectFrom:
  - /docs/reference/cli-data-api
---

The `data-api` command provisions and manages the [Neon Data API](/docs/data-api/overview) for a database. For Console-based management, see [Manage Data API](/docs/data-api/manage).

<CliSubcommands command="data-api" />

If `--project-id`, `--branch`, or `--database` are omitted, the CLI resolves them from your [context file](/docs/cli/link), auto-selects when there is only one option, and otherwise asks you to pass the flag. For the project, the CLI falls back to the `NEON_PROJECT_ID` environment variable when the context file names none.

## Settings flags (#settings-flags)

The `create` and `update` subcommands share a set of settings flags that configure how the Data API serves your database:

| Flag                            | Description                                                 | Type    |
| ------------------------------- | ----------------------------------------------------------- | ------- |
| `--db-aggregates-enabled`       | Enable aggregate functions in queries                       | boolean |
| `--db-anon-role`                | Database role used for anonymous (unauthenticated) requests | string  |
| `--db-extra-search-path`        | Extra schemas appended to the search path                   | string  |
| `--db-max-rows`                 | Maximum number of rows returned by a single request         | number  |
| `--db-schemas`                  | Comma-separated list of schemas exposed via the Data API    | string  |
| `--jwt-role-claim-key`          | JWT claim path used to extract the role                     | string  |
| `--jwt-cache-max-lifetime`      | Maximum JWT cache lifetime in seconds                       | number  |
| `--openapi-mode`                | OpenAPI mode. Choices: `ignore-privileges`, `disabled`      | string  |
| `--server-cors-allowed-origins` | CORS allowed origins                                        | string  |
| `--server-timing-enabled`       | Enable Server-Timing response headers                       | boolean |

## neon data-api create (#create)

Provisions the Neon Data API for a database.

<CliUsage command="data-api create" />

<CliOptions command="data-api create" />

`create` also accepts [settings flags](#settings-flags) to configure the Data API at provision time.

Provision the Data API with Managed Better Auth:

```bash
neon data-api create --database neondb --auth-provider neon_auth
```

## neon data-api get (#get)

Shows the Neon Data API status and settings.

<CliUsage command="data-api get" />

<CliOptions command="data-api get" />

```bash
neon data-api get --database neondb
```

If the Data API isn't enabled for the database, the command fails with `ERROR: data api not found`. A database name that doesn't exist on the branch fails with a different error that lists the branch's databases. To enable the Data API, run [`neon data-api create`](#create). For the matching API responses, see [Get Data API details](/docs/data-api/manage#get-data-api-details).

## neon data-api update (#update)

Updates Neon Data API settings. By default, the flags you provide are merged with the current settings. Pass `--replace` to overwrite all settings with only the flags you provide.

<CliUsage command="data-api update" />

<CliOptions command="data-api update" />

`update` requires at least one [settings flag](#settings-flags). To refresh the schema cache without changing settings, use [`refresh-schema`](#refresh-schema) instead.

```bash
neon data-api update --database neondb --db-max-rows 1000
```

## neon data-api refresh-schema (#refresh-schema)

Refreshes the Data API schema cache without changing settings.

<CliUsage command="data-api refresh-schema" />

<CliOptions command="data-api refresh-schema" />

```bash
neon data-api refresh-schema --database neondb
```

## neon data-api delete (#delete)

Deletes the Neon Data API for a database.

<CliUsage command="data-api delete" />

<CliOptions command="data-api delete" />

```bash
neon data-api delete --database neondb
```
