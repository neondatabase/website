---
title: Import Data Assistant
subtitle: Import a database under 10 GB to Neon using our automated import tool
summary: >-
  Import Data Assistant is a guided, automated tool in the Neon console
  that migrates a Postgres database under 10 GB to Neon using only a connection
  string, with no manual pg_dump steps required. Use it to migrate from any
  supported Postgres platform (excluding Supabase and Heroku) or to move data
  between Neon projects for a version upgrade or region change. For databases
  over 10 GB, use pg_dump and pg_restore instead.
enableTableOfContents: true
tag: beta
tagTheme: blue
updatedOn: '2026-12-17T15:00:11.995Z'
redirectFrom:
  - /docs/import/migration-assistant
---

The **Import Data Assistant** can help you automatically import your existing database. The assistant supports databases **smaller than 10 GB**; you only need a connection string to get started.

For a larger database, compare the other [migration methods](/docs/import/migrate-intro), or [request migration help](/migration-assistance) to get a migration plan for your source.

<FeatureBetaProps feature_name="Import Data Assistant"/>

<Admonition type="tip" title="Migrate between Neon projects">
In addition to migrating from other Postgres platforms, you can use the **Import Data Assistant** to migrate data between Neon projects. Use it to upgrade to a newer Postgres version (for example, from Postgres 17 to 18) or move your database to a different region. The assistant steps you through creating a new Neon project.
</Admonition>

## Before you start

You'll need:

- A **Neon account**. Sign up at [Neon](https://neon.tech) if you don't have one.
- A **connection string** to your current database in this format:

  ```
  postgresql://username:password@host:port/database?sslmode=require&channel_binding=require
  ```

  If you are migrating a database from one Neon project to another, you need the connection string for the source database, which you can access from the **Connect** modal (**Connect** in the Console nav). When the source is a Neon project, use a direct (unpooled) connection string, not a pooled one. Make sure the hostname does not include the `-pooler` suffix. See [Connection pooling](/docs/connect/connection-pooling).

- **Admin privileges** on your source database. We recommend using a superuser if migrating from another platform, or a user with the necessary `CREATE`, `SELECT`, `INSERT`, and `REPLICATION` privileges.
- A database **smaller than 10 GB** in size for automated import. For larger databases, use [Migrate data from Postgres with pg_dump and pg_restore](/docs/import/migrate-from-postgres).
- Unless you are intentionally migrating to a different region, we recommend migrating to a Neon project created in the same region as your current database for a faster import. There is a 1-hour time limit on import operations.
- For other constraints that apply to this flow, see [Known limitations](#known-limitations).

<Steps>

## Launch the assistant

Launch the assistant from the **Projects** page:

![Import Data Assistant from Projects page](/docs/import/import_data_assistant_project.png)

## Check compatibility

Enter your database connection string and click **Run Checks**.

![Import Data Assistant run checks](/docs/import/import_data_assistant_run_checks.png)

We'll verify the following:

- Database size is within the 10 GB limit
- Postgres version compatibility (Postgres 14 to 18)
- Extension compatibility
- Region availability

Some results are warnings rather than failures. A warning doesn't stop you from continuing to the next step.

<Admonition type="note" title="False extension warnings">
The checks can list an extension as unsupported even when Neon supports it, for example `plpgsql` on a Postgres 18 source, or `lakebase_vector`, `lakebase_text`, and `lakebase_tokenizer` on any source. These warnings don't stop the import. If you see one, look up the extension in the [supported extensions table](/docs/extensions/pg-extensions) for the Postgres version you're importing into, then continue.
</Admonition>

## Create a new Neon project

Click the **Create new Neon project** button, specify your project settings including the **Postgres version** and **region**, and click **Create**. Choose the same Postgres version as your source database or a newer one. You can't import into an older version. The assistant defaults to your source database's version, so to [upgrade to a newer major version](/docs/postgresql/postgres-upgrade), select the newer one.

## Start import process

Back in the assistant, click the **Start import process** button.

<Admonition type="note">
During import, your source database remains untouched. We only read from it to create a copy in Neon.
</Admonition>

The assistant imports your data into a new [root branch](/docs/manage/branches#root-branch) named `import`, not into the project's default branch. The default branch stays empty.

</Steps>

### Known limitations

- Supabase and Heroku databases are not supported due to unsupported Postgres extensions.
- Databases running on **IPv6 are not supported**.
- AWS RDS is generally supported, though some incompatibilities may exist. Support for other providers may vary.

## Next steps

After a successful import:

1. Run some test queries on the `import` branch to ensure everything imported correctly.
2. [Set the `import` branch as the default branch](/docs/manage/branches#set-a-branch-as-default), then [delete](/docs/manage/branches#delete-a-branch) the original, empty default branch. Your project then has a single root branch with your data.
3. If you've migrated from another Neon project, remove your old project if it's no longer needed.
4. Switch the connection string in your app to point to your new Neon database.

<NeedHelp/>
