---
title: 'Get started with Windsurf and the Neon MCP Server'
subtitle: 'Make schema changes with natural language using Windsurf and the Neon MCP Server'
author: dhanush-reddy
enableTableOfContents: true
createdAt: '2025-02-22T00:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

This guide shows how to use [Windsurf](https://codeium.com/windsurf) with the [Neon MCP Server](https://github.com/neondatabase/mcp-server-neon) to manage your Neon databases.

<Admonition type="important" title="Security">
The Neon MCP Server grants broad database management capabilities. Always review and authorize actions requested by the LLM before execution. See [MCP security guidance](/docs/ai/neon-mcp-server#mcp-security-guidance).
</Admonition>

## Setting up the Neon MCP Server in Windsurf

### Prerequisites

Make sure you have:

1.  **Windsurf Editor:** Download and install Windsurf from [codeium.com/windsurf](https://codeium.com/windsurf).
2.  **A Neon account and project:** You'll need a Neon account and a project. You can create a new Neon project in the [Neon Console](https://console.neon.tech).
3.  **Neon API key (for API key authentication):** After signing up, get your Neon API key from the [Neon Console](https://console.neon.tech/app/settings/api-keys). You only need it for Option 2. For instructions, see [Manage API keys](/docs/manage/api-keys).

    <Admonition type="important" title="Neon API key security">
    Keep your Neon API key secure, and never share it publicly. It provides access to your Neon projects.
    </Admonition>

4.  **Node.js (>= v18) and npm:** Install Node.js (version 18 or later) and npm. Download them from [nodejs.org](https://nodejs.org).

### Option 1: Set up the remote hosted Neon MCP Server with OAuth

You can either watch the video below or follow the steps to set up the Neon MCP server in Windsurf.

<video controls playsInline loop width="800" height="600">
  <source type="video/mp4" src="https://cdn.neonapi.io/public/videos/pages/blog/announcing-neons-remote-mcp-server/neon-hosted-mcp-server-3572c23e.mp4"/>
</video>

<Admonition type="note">
By default, the remote MCP Server connects to your personal Neon account. To connect to an organization's account, you must authenticate with an API key. For more information, see [API key-based authentication](/docs/ai/neon-mcp-server#config-generator).
</Admonition>

1. Open Windsurf.
2. Open Cascade by using `⌘L` on MacOS or `Ctrl+L` on Windows/Linux.
3. Click the hammer (MCP) icon, then click **Configure**.
   ![Windsurf Configure MCP](https://cdn.neonapi.io/public/guides/windsurf-configure-mcp.png)
4. This opens the MCP configuration file. Click **View raw config** to edit the JSON directly.
5. Add the "Neon" server entry within the `mcpServers` object:

   ```json
   {
     "mcpServers": {
       "Neon": {
         "url": "https://mcp.neon.tech/mcp"
       }
     }
   }
   ```

   If you have other MCP servers configured, you can copy just the Neon part.

6. **Save** the MCP configuration file.
7. An OAuth window will open in your browser. Follow the prompts to authorize Windsurf to access your Neon account.
   ![Neon OAuth window](https://cdn.neonapi.io/public/guides/neon-oauth-window.png)
8. Check the toolbar to confirm Neon appears in your MCP servers.

   ![Windsurf MCP Toolbar](https://cdn.neonapi.io/public/guides/windsurf-mcp-server-available.png)

<Admonition type="tip" title="Troubleshooting OAuth errors">
If you encounter an error message like `{"code":"invalid_request","error":"invalid redirect uri"}` when starting Windsurf with the remote MCP server, it's usually caused by cached OAuth credentials. To fix it:

1. Remove the MCP authentication cache by running: `rm -rf ~/.mcp-auth`
2. Restart Windsurf
3. The OAuth flow starts fresh, and you can authenticate again

This error commonly occurs when there are changes to the OAuth configuration or when cached credentials become invalid.
</Admonition>

### Option 2: API key authentication

This method uses the hosted Neon MCP Server with a Neon API key.

1. Open Windsurf.
2. Open Cascade by using `⌘L` on MacOS or `Ctrl+L` on Windows/Linux.
3. Click the hammer (MCP) icon, then click **Configure**.
   ![Windsurf Configure MCP](https://cdn.neonapi.io/public/guides/windsurf-configure-mcp.png)
4. This opens the Cascade MCP settings panel.
5. Click **View raw config** to edit the JSON directly.
6. Add the "Neon" server entry within the `mcpServers` object:

   ```json
   {
     "mcpServers": {
       "Neon": {
         "serverUrl": "https://mcp.neon.tech/mcp",
         "headers": {
           "Authorization": "Bearer <YOUR_NEON_API_KEY>"
         }
       }
     }
   }
   ```

   > Replace `<YOUR_NEON_API_KEY>` with the Neon API key you obtained in the [prerequisites](#prerequisites) section.

   If you have other MCP servers configured, you can copy just the `Neon` part.

7. **Save** the MCP configuration file.
8. Check the toolbar to confirm Neon appears in your MCP servers.
   ![Windsurf MCP Toolbar with Server Available](https://cdn.neonapi.io/public/guides/windsurf-mcp-server-available.png)

For a full list of available tools, see [available tools](/docs/ai/neon-mcp-server#available-tools) in the Neon MCP Server overview.

## Development workflow: adding a column with Windsurf and Neon MCP

Here's an example interaction adding a `created_at` column to a table:

```text shouldWrap
User: in my neon project id: fancy-bush-59303206, list all the tables
Cascade: I'll help you list all the tables in your Neon project. I'll use the default database name 'neondb' since it wasn't specified.
> MCP Tool: neon / get_database_tables
> I found 1 table in your Neon project:
> - playing_with_neon (in the public schema)
> Would you like to see more details about this table or perform any operations on it?

User: can you show me first 5 rows?
Cascade: I'll query the first 5 rows from the playing_with_neon table.
> MCP Tool: neon / run_sql
> Here are the first 5 rows from the table. The table has three columns:
> id: An integer identifier
> name: A string column containing what appears to be hash-like values
> value: A numeric column with decimal values between 0 and 1
> Would you like to perform any other operations on this table?

User: can you add created_at column?
Cascade: I'll help you add a created_at column to the playing_with_neon table. I'll create a migration to add this column with a timestamp data type.
> MCP Tool: neon / prepare_database_migration
> Let me verify the changes in the temporary branch to make sure the column was added correctly.
> I've verified that the created_at column has been added successfully in the temporary branch. Would you like me to commit this migration to the production branch?
> The migration has been completed successfully! The created_at column has been added to the playing_with_neon table. Let's verify the change in the production branch:
> Perfect! The created_at column has been successfully added and populated with timestamps. For existing rows, it was set to the time when the column was added. Any new rows added to the table will automatically get their creation timestamp.
```

You can verify the changes in your Neon Console or by querying the database directly.

![Neon Console with added column](https://cdn.neonapi.io/public/guides/neon-cursor-mcp-added-column.png)

<Admonition type="note">
The Neon MCP Server covers Neon project management, branching, and schema changes. If you only need to query a database, you can also use a [generic Postgres MCP server](https://github.com/modelcontextprotocol/servers-archived/tree/main/src/postgres) to connect to Neon.
</Admonition>

## Resources

- [MCP Protocol](https://modelcontextprotocol.org)
- [Windsurf documentation](https://docs.windsurf.com/windsurf/getting-started)
- [Windsurf MCP](https://docs.windsurf.com/windsurf/cascade/mcp)
- [Neon documentation](/docs)
- [Neon API keys](/docs/manage/api-keys#creating-api-keys)
- [Neon MCP server GitHub](https://github.com/neondatabase/mcp-server-neon)

<NeedHelp/>
