---
title: Manage Data API
subtitle: 'Configure schemas, manage authentication providers, and control API access.'
summary: >-
  Neon Data API management covers post-enablement configuration: registering
  or replacing JWT authentication providers via JWKS URL, and tuning advanced
  settings such as exposed schemas, anonymous role, and CORS origins. Use this
  page to switch auth providers, tighten security, or manage the API lifecycle
  programmatically via the Neon REST API.
enableTableOfContents: true
updatedOn: '2026-12-30T16:06:20.275Z'
---

<InfoBlock>
  <DocsList title="Related docs" theme="docs">
    <a href="/docs/data-api/get-started">Getting started with Data API</a>
    <a href="/docs/data-api/access-control">Access control &amp; security</a>
    <a href="/docs/data-api/troubleshooting">Troubleshooting</a>
    <a href="/docs/cli/data-api">Neon CLI: data-api command</a>
  </DocsList>
</InfoBlock>

This page covers managing the Data API after it is enabled. To enable via the Console, see [Getting started with Data API](/docs/data-api/get-started). To enable programmatically, see [Enable via the Neon API](#enable) or [Enable via the CLI](#enable-via-the-cli). To disable from the Console, click **Configure Data API** on the **Data API** page, then **Disable** below the **Data API** section.

<Admonition type="important" title="Secure your data before exposing it">
The Data API has no permission layer of its own. Every request is authorized entirely by your PostgreSQL `GRANT` statements and [Row-Level Security (RLS)](/docs/guides/row-level-security) policies, so a missing or misconfigured policy can expose a table to anyone with the endpoint URL. Before exposing data, follow [Access control & security](/docs/data-api/access-control) and [Secure your app with RLS](/docs/guides/rls-tutorial), and run the [Data API advisors](/docs/data-api/database-advisor) to catch misconfigurations.
</Admonition>

## Manage authentication providers

You can configure which authentication provider validates JWT tokens for your Data API requests. Only one provider can be configured at a time. If you enabled the Data API with [Managed Better Auth](/docs/auth/overview), it is already set as the default provider.

<Tabs labels={["Console", "API"]}>

<TabItem>

Navigate to **Postgres database** > **Data API** and click **Configure Data API**. This opens **Settings** > **Postgres**, where the **Data API** section shows the current provider under **Authentication / JWKS URL**.

![The Data API section in project Settings > Postgres, with the JWKS URL, Add provider, and the advanced settings shown](/docs/data-api/data_api_advanced_settings.png)

- **Add a provider:** If no provider is currently configured, click **Add provider** and enter the JWKS URL supplied by your auth service (for example, Auth0, Clerk, or Firebase). For help finding your provider's JWKS URL, see [Custom authentication providers](/docs/data-api/custom-authentication-providers#supported-providers). Some providers also require a [JWT Audience](/docs/data-api/custom-authentication-providers#what-is-jwt-audience) value.
- **Replace a provider:** To switch to a different provider, remove the current one first, then add the new one using **Add provider**.
- **Remove a provider:** On the provider's card, click **Remove provider**.

</TabItem>

<TabItem>

Add an external authentication provider by registering a JWKS URL:

```bash
curl -X POST 'https://console.neon.tech/api/v2/projects/{project_id}/jwks' \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "jwks_url": "https://your-provider/.well-known/jwks.json",
    "provider_name": "Auth0",
    "branch_id": "{branch_id}"
  }'
```

You can also include an optional `jwt_audience` field if your provider requires it.

To remove a provider, first list the configured JWKS URLs and copy the `id` of the one to remove:

```bash
curl -X GET 'https://console.neon.tech/api/v2/projects/{project_id}/jwks' \
  -H "Authorization: Bearer $NEON_API_KEY"
```

Then pass that `id` as `{jwks_id}` to delete it:

```bash
curl -X DELETE 'https://console.neon.tech/api/v2/projects/{project_id}/jwks/{jwks_id}' \
  -H "Authorization: Bearer $NEON_API_KEY"
```

For the full JWKS specification, see the [Neon API Reference](/docs/reference/api/projects/add-project-jwks).

</TabItem>

</Tabs>

<Admonition type="warning">
Removing an authentication provider invalidates all tokens issued by that provider. Users relying on that provider will receive `401 Unauthorized` errors until they authenticate via a valid provider.
</Admonition>

<Admonition type="tip" title="Auth API reference">
If you're using Managed Better Auth, there's an interactive API reference for authentication endpoints at your Auth URL with `/reference` appended (for example, `https://ep-example.neonauth.us-east-1.aws.neon.tech/neondb/auth/reference`). See [Testing with Managed Better Auth](/docs/data-api/get-started#testing-with-managed-better-auth) for details.
</Admonition>

## Advanced settings

Turn on **Show advanced** in the **Data API** section (**Settings** > **Postgres**) to see the settings that control the security, performance, and behavior of your Data API endpoint. After making changes, click **Save** to apply them.

### Exposed schemas

**Default:** `public`

Defines which PostgreSQL schemas are exposed as REST API endpoints. By default, only the `public` schema is accessible. If you use other schemas (for example, `api`, `v1`), select them from the drop-down list to add them.

<Admonition type="note">
**Permissions apply:** Adding a schema here exposes the *endpoints*, but the database role used by the API must still have `USAGE` privileges on the schema and `SELECT` privileges on the tables. Refer to [Access control for Data API](/docs/data-api/access-control) for more details.
</Admonition>

### Extra search path schemas

**Default:** `Empty`

Adds extra PostgreSQL schemas to the search path used for every Data API request. These schemas aren't exposed as REST API endpoints themselves; they're only available for database objects inside your [exposed schemas](#exposed-schemas) to reference, which is useful for schemas that hold PostgreSQL extensions. Corresponds to the `db_extra_search_path` field in the API settings object.

### Anonymous role

**Default:** `anonymous`

Specifies the database role used for requests whose JWT has no `role` claim. Requests without an `Authorization` header are rejected with `401`. To allow public access to specific data, configure this role in your database using SQL `GRANT` statements.

Neon Auth [anonymous tokens](/docs/data-api/access-control#2-the-anonymous-role) include `"role": "anonymous"`, so requests that use them run as the `anonymous` role. This setting doesn't apply to them.

### Maximum rows

**Default:** `Empty`

Enforces a hard limit on the number of rows returned in a single API response. This prevents accidental performance degradation from large queries. Clients should use pagination limits to retrieve data within this threshold. This also prevents unexpected egress costs from large data transfers.

### JWT role claim key

**Default:** `$.role`

Specifies the path within the JWT token that contains the database role name. The Data API uses this role to execute queries on behalf of the authenticated user. For example, `$.role` extracts the value of the top-level `role` claim from the token. Corresponds to the `jwt_role_claim_key` field in the API settings object. This field is required when updating settings via the API.

The path uses the same JSON Path subset as PostgREST's `jwt-role-claim-key`: it starts with `$`, followed by one or more `.name`, `["key"]`, or `[n]` segments, for example `$.app_metadata.role`, `$.realm_access.roles[0]`, or `$["https://example.com/role"]`. Values that don't start with `$` are rejected, except the legacy `.role`, which is stored as `$.role`. The first match must be a string; if the path doesn't resolve to a string, the request runs as the [anonymous role](#anonymous-role).

You can also edit this setting in the Data API advanced settings in the Neon Console. Dotted paths other than `.role`, such as `.user.role`, are refused with a `400` error, so write them as `$` paths, such as `$.user.role`.

### JWT cache max lifetime

**Default:** `Empty`

Sets the maximum lifetime, in seconds, that a validated JWT is kept in the Data API's cache. Caching validated tokens reduces the number of times the Data API needs to fetch and verify keys from your authentication provider's JWKS URL. Corresponds to the `jwt_cache_max_lifetime` field in the API settings object.

### CORS allowed origins

**Default:** `Empty (Allows all origins)`

Controls which web domains are permitted to fetch data from your API via the browser.

- **Empty:** Allows `*` (any domain). Useful for development.
- **Production:** List your specific domains (for example, `https://myapp.com`) to prevent unauthorized websites from querying your API.

<Admonition type="warning" title="API updates can reset this setting">
If you [update settings with the Neon API](#update-configuration), include `server_cors_allowed_origins` in every request. Its value is a string, for example `"https://example.com"`. The `settings` object replaces all settings, so a request without it resets CORS to allow all origins. This applies to scripts and tools that call the API for you. The [Neon CLI](#update-configuration-2) merges settings by default and only resets omitted settings when you pass `--replace`.
</Admonition>

### OpenAPI specification

**Default:** `Disabled`

When enabled, an auto-generated OpenAPI 3 schema describing your tables, columns, and REST endpoints is available at your Data API URL with `/openapi.json` appended:

```
https://your-data-api-endpoint/rest/v1/openapi.json
```

<Admonition type="important" title="Authentication required">
Accessing the OpenAPI spec requires a valid JWT token, just like other Data API requests. Include the `Authorization: Bearer` header when fetching the spec:

```bash
curl -X GET 'https://your-data-api-endpoint/rest/v1/openapi.json' \
  -H 'Authorization: Bearer YOUR_JWT_TOKEN'
```

</Admonition>

### Server timing headers

**Default:** `Disabled`

When enabled, the Data API includes `Server-Timing` headers in each response. These headers show how long different parts of the request took to process (for example, database execution time and internal processing time). You can use this information to debug slow queries, measure performance, and troubleshoot latency issues in your application.

## Manage via the Neon API

You can manage the Data API programmatically using the [Neon API](/docs/reference/api). All Data API endpoints use the following base path:

```
/projects/{project_id}/branches/{branch_id}/data-api/{database_name}
```

You can find your `project_id` and `branch_id` on the [Project settings](/docs/manage/projects#project-settings) page in the Neon Console. The `database_name` is the name of the database you want to expose (for example, `neondb`). You will also need an [API key](/docs/manage/api-keys).

### Enable

Send a POST request to [enable the Data API](/docs/reference/api/dataapi/create-project-branch-data-api) for a database on a branch. If the Data API is already enabled, this call returns an error.

```bash
curl -X POST 'https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/data-api/{database_name}' \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{}'
```

Response (201 Created):

```json
{
  "url": "https://ep-example.apirest.us-east-1.aws.neon.tech/neondb/rest/v1"
}
```

The empty body enables the Data API without an authentication provider. To configure authentication at enable time, change the request body:

- **Managed Better Auth:** `-d '{"auth_provider": "neon_auth", "add_default_grants": true}'`

  If Managed Better Auth is not already enabled on the branch, this automatically provisions it. The optional `add_default_grants` option grants authenticated users permissions on the `public` schema, the same grants the Console's **Grant public schema access** checkbox applies. See [Managed Better Auth](/docs/auth/overview) to learn more.

- **External provider:** `-d '{"auth_provider": "external", "jwks_url": "https://your-provider/.well-known/jwks.json"}'`

  See [Custom authentication providers](/docs/data-api/custom-authentication-providers) for supported providers and how to find your JWKS URL.

Optional fields in the enable request body:

- **`add_default_grants`** (boolean, default `false`): When `true`, grants the `authenticated` role `SELECT`, `INSERT`, `UPDATE`, and `DELETE` on tables in the `public` schema, `USAGE` on the schema and its sequences, and `EXECUTE` on its functions. The grants also cover tables, sequences, and functions the database owner creates later. The `anonymous` role gets no grants. Without it, the Data API can't read any table until you grant access yourself.
- **`settings`**: Include a [settings object](#update-configuration) to configure the Data API in a single request instead of making a separate PATCH call.

### Get Data API details

[Retrieve the current status and configuration](/docs/reference/api/dataapi/get-project-branch-data-api) of the Data API for a branch.

```bash
curl -X GET 'https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/data-api/{database_name}' \
  -H "Authorization: Bearer $NEON_API_KEY"
```

Response (200 OK):

```json
{
  "url": "https://ep-example.apirest.us-east-1.aws.neon.tech/neondb/rest/v1",
  "status": "active",
  "settings": {
    "db_aggregates_enabled": true,
    "db_anon_role": "anonymous",
    "db_schemas": [
      "public"
    ],
    "jwt_role_claim_key": "$.role"
  },
  "available_schemas": [
    "auth",
    "public"
  ],
  "auth_provider": "external",
  "provider_name": "clerk",
  "jwks_url": "https://example.clerk.accounts.dev/.well-known/jwks.json",
  "jwt_audience": "example-audience"
}
```

The `settings` object reflects the current configuration (see [Advanced settings](#advanced-settings) for field descriptions). The `available_schemas` array lists the schemas in your database that can be exposed via the API.

The `auth_provider` field shows how the Data API verifies tokens: `neon_auth` for Managed Better Auth, or `external` for a [custom provider](/docs/data-api/custom-authentication-providers). For `external`, the response also includes the `jwks_url`, `provider_name`, and `jwt_audience` you set at creation. The field is omitted when no provider was recorded, for example for a Data API created before Neon started recording it, or when the compute is suspended. In that case, check `GET /projects/{project_id}/branches/{branch_id}/auth` for Managed Better Auth, or `GET /projects/{project_id}/jwks` for an external provider.

If the Data API isn't enabled for the database, the request returns `404` with the message `data api not found`. A wrong branch ID or database name also returns `404`, with the message `branch not found` or `database not found`. Check the message before you decide the Data API isn't enabled. To enable it, see [Enable](#enable).

### Update configuration

Send a PATCH request to [update the configuration](/docs/reference/api/dataapi/update-project-branch-data-api). This also refreshes the schema cache. The response is always an empty object (`{}`), with status 201.

```bash
curl -X PATCH 'https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/data-api/{database_name}' \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{}'
```

An empty body refreshes the schema cache without changing settings. To update settings, include a `settings` object in the request body. First retrieve the current settings with a [GET request](#get-data-api-details), then send all fields with your changes:

`-d '{"settings": {"db_max_rows": 100, "db_schemas": ["public"], "jwt_role_claim_key": "$.role", "db_anon_role": "anonymous", "db_aggregates_enabled": true}}'`

<Admonition type="important">
The `settings` object replaces the existing settings entirely. It is not merged. Any field you omit is reset to its default. The `jwt_role_claim_key` field is required.
</Admonition>

### Disable

[Remove the Data API](/docs/reference/api/dataapi/delete-project-branch-data-api) from a branch. The response is an empty object (`{}`), with status 200.

```bash
curl -X DELETE 'https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/data-api/{database_name}' \
  -H "Authorization: Bearer $NEON_API_KEY"
```

<Admonition type="warning" title="Immediate effect">
Disabling the Data API immediately terminates all active connections and blocks all incoming HTTP requests. Any applications, edge functions, or websites relying on the API will stop working instantly. Re-enabling the Data API creates a fresh instance with default settings; the previous configuration is not restored.
</Admonition>

For the full Data API specification, see the [Neon API Reference](/docs/reference/api/dataapi/create-project-branch-data-api).

## Manage via the Neon CLI

You can also manage the Data API from the terminal using the [Neon CLI](/docs/cli). The `data-api` command requires **neon 2.22.2** or later.

### Enable via the CLI

Provision the Data API for a database. The `--auth-provider` option accepts `neon_auth` or `external`. For external providers, also pass `--jwks-url`:

```bash
neon data-api create --database neondb --auth-provider neon_auth
```

### Get Data API details (#get-data-api-details-2)

Show the current status and configuration:

```bash
neon data-api get --database neondb
```

### Update configuration (#update-configuration-2)

Update settings using [settings flags](/docs/cli/data-api#settings-flags). By default, flags are merged with the current configuration. Pass `--replace` to overwrite all settings with only the provided flags:

```bash
neon data-api update --database neondb --db-max-rows 1000
```

To refresh the schema cache without changing settings:

```bash
neon data-api refresh-schema --database neondb
```

### Disable (#disable-2)

Remove the Data API from a database:

```bash
neon data-api delete --database neondb
```

For the full command reference including all options and flags, see [Neon CLI command: data-api](/docs/cli/data-api).
