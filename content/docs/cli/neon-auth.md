---
title: 'Neon CLI command: neon-auth'
subtitle: Manage Managed Better Auth from the CLI
summary: >-
  The Neon CLI `neon neon-auth` command manages Managed Better Auth on a database
  branch from the terminal. Use `enable`, `status`, and `disable` to provision,
  inspect, or remove Managed Better Auth, and the `oauth-provider` subcommands to add,
  update, or delete Google, GitHub, Vercel, Microsoft, Apple, and Discord OAuth providers. The `domain`
  subcommands manage trusted redirect domains, including `allow-localhost`
  settings for local development. The `config` subcommands cover email and
  password authentication, the email provider, the organization plugin,
  webhooks, and the OAuth server, and `oauth-client` manages that server's
  clients, while `plugins` and `user` let you inspect plugin configurations
  and manage auth users.
enableTableOfContents: true
redirectFrom:
  - /docs/reference/cli-neon-auth
updatedOn: '2026-12-02T13:37:46.861Z'
---

The `neon-auth` command manages [Managed Better Auth](/docs/auth/overview) on a database branch from the terminal. You can enable or disable Managed Better Auth, configure OAuth providers, trusted domains, email settings, and webhooks, and manage auth users.

<CliSubcommands command="neon-auth" />

If `--project-id` or `--branch` are omitted, the CLI resolves them from your [context file](/docs/cli/link), auto-selects when there is only one option, and otherwise asks you to pass the flag.

## Enable and status (#enable-and-status)

### neon neon-auth enable (#enable)

Provisions Managed Better Auth on the current branch. Google sign-in is enabled with shared credentials. Shared credentials are for development and pre-production testing only. Don't use the Neon Google client in production or for end-user sign-in. Google is the only provider with shared credentials. Use your own credentials for production.

<CliUsage command="neon-auth enable" />

<CliOptions command="neon-auth enable" />

```bash
neon neon-auth enable
```

### neon neon-auth status (#status)

Shows whether Managed Better Auth is configured on the branch and displays the current connection details.

<CliUsage command="neon-auth status" />

<CliOptions command="neon-auth status" />

```bash
neon neon-auth status
```

### neon neon-auth disable (#disable)

Removes Managed Better Auth from the branch.

<CliUsage command="neon-auth disable" />

<CliOptions command="neon-auth disable" />

<Admonition type="important">
The `--delete-data` option permanently deletes all Managed Better Auth data and schema from the database. This can't be undone.
</Admonition>

Remove Managed Better Auth from the branch and delete its data:

```bash
neon neon-auth disable --delete-data
```

## OAuth providers (#oauth-provider)

The `oauth-provider` subcommands manage the OAuth providers (`google`, `github`, `vercel`, `microsoft`, `apple`, and `discord`) for the branch.

<CliSubcommands command="neon-auth oauth-provider" anchorParts="oauth-provider" />

### neon neon-auth oauth-provider list (#oauth-provider-list)

Lists the OAuth providers configured for the branch.

<CliUsage command="neon-auth oauth-provider list" />

<CliOptions command="neon-auth oauth-provider list" />

```bash
neon neon-auth oauth-provider list
```

### neon neon-auth oauth-provider add (#oauth-provider-add)

Adds an OAuth provider. If you omit `--oauth-client-id` and `--oauth-client-secret` for Google, the provider uses shared credentials. Shared credentials are for development and pre-production testing only. Don't use the Neon Google client in production or for end-user sign-in. Google is the only provider with shared credentials. Use your own credentials for production.

<CliUsage command="neon-auth oauth-provider add" />

<CliOptions command="neon-auth oauth-provider add" />

Add the Google OAuth provider with your own credentials:

```bash shouldWrap
neon neon-auth oauth-provider add --provider-id google --oauth-client-id <client-id> --oauth-client-secret <client-secret>
```

Add Apple with the `.p8` key file, Team ID, and Key ID:

```bash shouldWrap
neon neon-auth oauth-provider add --provider-id apple --oauth-client-id <services-id> --oauth-client-secret-file AuthKey_XXXXXXXXXX.p8 --apple-team-id <team-id> --apple-key-id <key-id>
```

Add Microsoft, optionally restricted to a tenant:

```bash shouldWrap
neon neon-auth oauth-provider add --provider-id microsoft --oauth-client-id <client-id> --oauth-client-secret <client-secret> --microsoft-tenant-id <tenant>
```

Add Discord, which always needs your own credentials from an application in the Discord Developer Portal:

```bash shouldWrap
neon neon-auth oauth-provider add --provider-id discord --oauth-client-id <client-id> --oauth-client-secret <client-secret>
```

See [Set up OAuth](/docs/auth/guides/setup-oauth) for the provider-side setup.

### neon neon-auth oauth-provider update (#oauth-provider-update)

Updates the credentials for an existing OAuth provider.

<CliUsage command="neon-auth oauth-provider update" />

<CliOptions command="neon-auth oauth-provider update" />

```bash shouldWrap
neon neon-auth oauth-provider update --provider-id github --oauth-client-id <client-id> --oauth-client-secret <client-secret>
```

### neon neon-auth oauth-provider delete (#oauth-provider-delete)

Deletes an OAuth provider from the branch.

<CliUsage command="neon-auth oauth-provider delete" />

<CliOptions command="neon-auth oauth-provider delete" />

```bash
neon neon-auth oauth-provider delete --provider-id vercel
```

## Domains (#domain)

The `domain` subcommands manage the trusted domains that Managed Better Auth accepts as redirect URIs for the branch.

<CliSubcommands command="neon-auth domain" anchorParts="domain" />

### neon neon-auth domain list (#domain-list)

Lists the trusted domains configured for the branch.

<CliUsage command="neon-auth domain list" />

<CliOptions command="neon-auth domain list" />

```bash
neon neon-auth domain list
```

### neon neon-auth domain add (#domain-add)

Adds a trusted domain.

<CliUsage command="neon-auth domain add" />

<CliOptions command="neon-auth domain add" />

```bash
neon neon-auth domain add https://app.example.com
```

A trusted domain is an origin, so include the protocol (`https://`, or `http://` for local development) and omit any trailing slash. Use `https://app.example.com`, not `app.example.com` or `https://app.example.com/`. See [Configure trusted domains](/docs/auth/guides/configure-domains).

### neon neon-auth domain delete (#domain-delete)

Deletes a trusted domain.

<CliUsage command="neon-auth domain delete" />

<CliOptions command="neon-auth domain delete" />

```bash
neon neon-auth domain delete https://example.com
```

### neon neon-auth domain allow-localhost (#domain-allow-localhost)

Manages localhost connection settings for the branch.

<CliSubcommands command="neon-auth domain allow-localhost" anchorParts="domain-allow-localhost" />

### neon neon-auth domain allow-localhost get (#domain-allow-localhost-get)

Gets the current localhost connection setting.

<CliUsage command="neon-auth domain allow-localhost get" />

<CliOptions command="neon-auth domain allow-localhost get" />

```bash
neon neon-auth domain allow-localhost get
```

### neon neon-auth domain allow-localhost enable (#domain-allow-localhost-enable)

Allows localhost connections for local development.

<CliUsage command="neon-auth domain allow-localhost enable" />

<CliOptions command="neon-auth domain allow-localhost enable" />

```bash
neon neon-auth domain allow-localhost enable
```

### neon neon-auth domain allow-localhost disable (#domain-allow-localhost-disable)

Restricts localhost connections.

<CliUsage command="neon-auth domain allow-localhost disable" />

<CliOptions command="neon-auth domain allow-localhost disable" />

```bash
neon neon-auth domain allow-localhost disable
```

## Configuration (#config)

The `config` subcommands configure auth features for the branch: email and password authentication, the email provider, the organization plugin, and webhooks.

<CliSubcommands command="neon-auth config" anchorParts="config" />

### neon neon-auth config email-password (#config-email-password)

Manages email and password authentication settings.

<CliSubcommands command="neon-auth config email-password" anchorParts="config-email-password" />

### neon neon-auth config email-password get (#config-email-password-get)

Gets the current email and password configuration.

<CliUsage command="neon-auth config email-password get" />

<CliOptions command="neon-auth config email-password get" />

```bash
neon neon-auth config email-password get
```

### neon neon-auth config email-password update (#config-email-password-update)

Updates the email and password configuration.

<CliUsage command="neon-auth config email-password update" />

<CliOptions command="neon-auth config email-password update" />

```bash shouldWrap
neon neon-auth config email-password update --enabled --require-email-verification
```

### neon neon-auth config email-provider (#config-email-provider)

Manages the email provider configuration.

<CliSubcommands command="neon-auth config email-provider" anchorParts="config-email-provider" />

### neon neon-auth config email-provider get (#config-email-provider-get)

Gets the current email provider configuration.

<CliUsage command="neon-auth config email-provider get" />

<CliOptions command="neon-auth config email-provider get" />

```bash
neon neon-auth config email-provider get
```

### neon neon-auth config email-provider update (#config-email-provider-update)

Updates the email provider configuration.

<CliUsage command="neon-auth config email-provider update" />

<CliOptions command="neon-auth config email-provider update" />

Configure the `standard` email provider type with your own SMTP server:

```bash shouldWrap
neon neon-auth config email-provider update --type standard --host smtp.example.com --port 587 --username example_username --password AbC123dEf --sender-email noreply@example.com --sender-name "Example App"
```

### neon neon-auth config email-provider test (#config-email-provider-test)

Sends a test email through your saved SMTP provider so you can verify it works. Configure the provider first with [`update`](#config-email-provider-update).

<CliUsage command="neon-auth config email-provider test" />

<CliOptions command="neon-auth config email-provider test" />

```bash
neon neon-auth config email-provider test --recipient-email user@example.com
```

### neon neon-auth config logs-export (#config-logs-export)

Manages export of Managed Better Auth events, such as sign-ups and sign-ins, to the branch logs (beta). See [Export Managed Better Auth logs](/docs/auth/guides/manage-auth-api#export-managed-better-auth-logs).

<CliSubcommands command="neon-auth config logs-export" anchorParts="config-logs-export" />

### neon neon-auth config logs-export get (#config-logs-export-get)

Gets the logs export setting.

<CliUsage command="neon-auth config logs-export get" />

<CliOptions command="neon-auth config logs-export get" />

```bash
neon neon-auth config logs-export get
```

### neon neon-auth config logs-export enable (#config-logs-export-enable)

Turns on logs export for the branch. Read the exported events with [`neon logs query --source neon_auth`](/docs/cli/logs).

<CliUsage command="neon-auth config logs-export enable" />

<CliOptions command="neon-auth config logs-export enable" />

```bash
neon neon-auth config logs-export enable
```

### neon neon-auth config logs-export disable (#config-logs-export-disable)

Turns off logs export for the branch. Events already exported stay readable.

<CliUsage command="neon-auth config logs-export disable" />

<CliOptions command="neon-auth config logs-export disable" />

```bash
neon neon-auth config logs-export disable
```

### neon neon-auth config organization (#config-organization)

Manages organization plugin settings.

<CliSubcommands command="neon-auth config organization" anchorParts="config-organization" />

### neon neon-auth config organization get (#config-organization-get)

Gets the current organization plugin configuration.

<CliUsage command="neon-auth config organization get" />

<CliOptions command="neon-auth config organization get" />

```bash
neon neon-auth config organization get
```

### neon neon-auth config organization update (#config-organization-update)

Updates the organization plugin configuration.

<CliUsage command="neon-auth config organization update" />

<CliOptions command="neon-auth config organization update" />

```bash shouldWrap
neon neon-auth config organization update --enabled --limit 5 --creator-role owner
```

### neon neon-auth config webhook (#config-webhook)

Manages webhook configuration.

<CliSubcommands command="neon-auth config webhook" anchorParts="config-webhook" />

### neon neon-auth config webhook get (#config-webhook-get)

Gets the current webhook configuration.

<CliUsage command="neon-auth config webhook get" />

<CliOptions command="neon-auth config webhook get" />

```bash
neon neon-auth config webhook get
```

### neon neon-auth config webhook update (#config-webhook-update)

Updates the webhook configuration.

<CliUsage command="neon-auth config webhook update" />

<CliOptions command="neon-auth config webhook update" />

```bash shouldWrap
neon neon-auth config webhook update --enabled --url https://example.com/webhooks/neon-auth --enabled-events user.created --timeout 5
```

### neon neon-auth config oauth-server (#config-oauth-server)

Manages the [OAuth provider plugin](/docs/auth/guides/plugins/oauth-provider), which turns Managed Better Auth into an OAuth 2.1 authorization server for your MCP server, API, or other apps. These commands configure the server. To manage its clients, see [OAuth clients](#oauth-client). The `oauth-provider` commands are for social sign-in providers, not this server.

<CliSubcommands command="neon-auth config oauth-server" anchorParts="config-oauth-server" />

### neon neon-auth config oauth-server get (#config-oauth-server-get)

Gets the current OAuth server configuration.

<CliUsage command="neon-auth config oauth-server get" />

<CliOptions command="neon-auth config oauth-server get" />

```bash
neon neon-auth config oauth-server get
```

### neon neon-auth config oauth-server update (#config-oauth-server-update)

Updates the OAuth server configuration. To enable the server, it needs a login page, a consent page, and at least one protected resource or an MCP server URL. The login and consent pages must be on a [trusted domain](#domain).

<CliUsage command="neon-auth config oauth-server update" />

<CliOptions command="neon-auth config oauth-server update" />

```bash shouldWrap
neon neon-auth config oauth-server update --enabled --login-page https://app.example.com/sign-in --consent-page https://app.example.com/consent
```

Set the MCP server URL to protect an MCP server, or remove the MCP configuration with `--no-mcp`:

```bash shouldWrap
neon neon-auth config oauth-server update --mcp-resource https://mcp.example.com/mcp
```

### neon neon-auth config oauth-server resource (#config-oauth-server-resource)

Manages the protected resources that OAuth clients can request tokens for. `add` and `remove` read the stored list and write back the full list, so a change someone else makes at the same time can be overwritten.

<CliSubcommands command="neon-auth config oauth-server resource" anchorParts="config-oauth-server-resource" />

### neon neon-auth config oauth-server resource list (#config-oauth-server-resource-list)

Lists the protected resources.

<CliUsage command="neon-auth config oauth-server resource list" />

<CliOptions command="neon-auth config oauth-server resource list" />

```bash
neon neon-auth config oauth-server resource list
```

### neon neon-auth config oauth-server resource add (#config-oauth-server-resource-add)

Adds one or more protected resources.

<CliUsage command="neon-auth config oauth-server resource add" />

<CliOptions command="neon-auth config oauth-server resource add" />

```bash
neon neon-auth config oauth-server resource add https://api.example.com
```

### neon neon-auth config oauth-server resource remove (#config-oauth-server-resource-remove)

Removes one or more protected resources. Clients stop listing a removed resource, and list it again if you add it back. On an enabled server, removing the last resource fails unless an MCP server URL is set.

<CliUsage command="neon-auth config oauth-server resource remove" />

<CliOptions command="neon-auth config oauth-server resource remove" />

```bash
neon neon-auth config oauth-server resource remove https://api.example.com
```

## OAuth clients (#oauth-client)

The `oauth-client` subcommands manage the clients registered with the branch's OAuth server. Enable and configure the server first with [`config oauth-server`](#config-oauth-server).

<CliSubcommands command="neon-auth oauth-client" anchorParts="oauth-client" />

### neon neon-auth oauth-client list (#oauth-client-list)

Lists the OAuth clients.

<CliUsage command="neon-auth oauth-client list" />

<CliOptions command="neon-auth oauth-client list" />

```bash
neon neon-auth oauth-client list
```

### neon neon-auth oauth-client create (#oauth-client-create)

Creates an OAuth client. Each resource you link must already be a [protected resource](#config-oauth-server-resource). A confidential client gets a client secret, which the command prints only once. Store it before you continue.

<CliUsage command="neon-auth oauth-client create" />

<CliOptions command="neon-auth oauth-client create" />

```bash shouldWrap
neon neon-auth oauth-client create --name "Example app" --type confidential --redirect-uris https://app.example.com/callback --resources https://api.example.com
```

### neon neon-auth oauth-client get (#oauth-client-get)

Gets an OAuth client.

<CliUsage command="neon-auth oauth-client get" />

<CliOptions command="neon-auth oauth-client get" />

```bash
neon neon-auth oauth-client get <client-id>
```

### neon neon-auth oauth-client update (#oauth-client-update)

Updates an OAuth client. `--redirect-uris` and `--resources` replace the stored lists. You can't change the client type.

<CliUsage command="neon-auth oauth-client update" />

<CliOptions command="neon-auth oauth-client update" />

```bash
neon neon-auth oauth-client update <client-id> --name "Example app (staging)"
```

### neon neon-auth oauth-client rotate-secret (#oauth-client-rotate-secret)

Rotates the secret of a confidential client. The old secret stops working immediately.

<CliUsage command="neon-auth oauth-client rotate-secret" />

<CliOptions command="neon-auth oauth-client rotate-secret" />

```bash
neon neon-auth oauth-client rotate-secret <client-id>
```

### neon neon-auth oauth-client delete (#oauth-client-delete)

Deletes an OAuth client. Tokens the client already received stay valid until they expire.

<CliUsage command="neon-auth oauth-client delete" />

<CliOptions command="neon-auth oauth-client delete" />

```bash
neon neon-auth oauth-client delete <client-id>
```

## Plugins (#plugins)

The `plugins` subcommands show the Managed Better Auth plugin configurations for the branch.

<CliSubcommands command="neon-auth plugins" anchorParts="plugins" />

### neon neon-auth plugins list (#plugins-list)

Lists all plugin configurations.

<CliUsage command="neon-auth plugins list" />

<CliOptions command="neon-auth plugins list" />

```bash
neon neon-auth plugins list
```

### neon neon-auth plugins get (#plugins-get)

Gets a specific plugin configuration.

<CliUsage command="neon-auth plugins get" />

<CliOptions command="neon-auth plugins get" />

```bash
neon neon-auth plugins get organization
```

## Users (#user)

The `user` subcommands manage Managed Better Auth users on the branch.

<CliSubcommands command="neon-auth user" anchorParts="user" />

### neon neon-auth user create (#user-create)

Creates an auth user.

<CliUsage command="neon-auth user create" />

<CliOptions command="neon-auth user create" />

```bash
neon neon-auth user create --email alex@example.com --name "Alex Lopez"
```

### neon neon-auth user delete (#user-delete)

Deletes an auth user.

<CliUsage command="neon-auth user delete" />

<CliOptions command="neon-auth user delete" />

```bash
neon neon-auth user delete <user-id>
```

### neon neon-auth user set-role (#user-set-role)

Sets roles for an auth user.

<CliUsage command="neon-auth user set-role" />

<CliOptions command="neon-auth user set-role" />

```bash
neon neon-auth user set-role <user-id> --roles admin
```
