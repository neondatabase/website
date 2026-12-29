---
title: Connect from Hasura Cloud to Neon
subtitle: Learn how to connect a Hasura Cloud project to a new or existing Neon database
summary: >-
  Hasura Cloud connects to Lakebase Postgres either by OAuth (creating a new Neon
  project automatically) or by pasting an existing connection string into the
  Hasura Console. Connection limits depend on compute size and pooling settings,
  so tuning both Neon and Hasura values is required when hitting limits. Hasura
  event triggers, cron triggers, and source health checks can prevent Neon's
  scale-to-zero suspension.
enableTableOfContents: true
redirectFrom:
  - /docs/quickstart/hasura
  - /docs/integrations/hasura
updatedOn: '2026-12-29T11:26:29.276Z'
---

Hasura Cloud is a hosted service for the open source Hasura GraphQL Engine. It provides a scalable, highly available, globally distributed, secure GraphQL API for your data sources.

This guide covers Hasura v2 on Hasura Cloud. Hasura DDN, Hasura's newer product, uses a different engine and setup, and moving to it is optional. For supported v2 versions and end-of-life dates, see the [Hasura v2 support policy](https://hasura.io/legal/support-policy-hasura-v2).

## Connecting to a new Neon database

Use the following instructions to connect to a new Neon database. This connection method authenticates you from Hasura Cloud.

1. Navigate to [Hasura Cloud](https://cloud.hasura.io/projects) and sign up or log in.
2. On the Hasura Cloud dashboard, click **Create a project** to create a new Hasura project.
   ![Hasura Create a Projects](https://cdn.neonapi.io/public/guides/hasura/create-project.png)
3. After the project is initialized, click **Launch Console** to open the Hasura Console.
   ![Hasura Launch Console](https://cdn.neonapi.io/public/guides/hasura/launch-console.png)
4. On the Hasura Console, Select **Data** from the top navigation bar.
5. Click **Postgres** > **Connect Neon Database**.
   ![Hasura Connect Neon Database](https://cdn.neonapi.io/public/guides/hasura/connect-neon-database.png)
6. When prompted to login or sign up for Neon, we recommend selecting **Hasura** for seamless authentication.
7. You will be redirected to an Oauth page to authorize Hasura to access your Neon account. Click **Authorize** to allow Hasura to create a new Neon project and database.
   ![Hasura Authorize Neon](https://cdn.neonapi.io/public/guides/hasura/authorize-hasura.png)

After authenticating, a new Lakebase Postgres database is created and connected to your Hasura project, and the Neon project connection string is associated with the `PG_DATABASE_URL` environment variable.

![Environment Variables](https://cdn.neonapi.io/public/guides/hasura/environment-variables.png)

To start exploring Hasura's GraphQL API with data stored in the database, see [Load a template in Hasura](#load-a-template-in-hasura-optional).

## Connecting to an existing Neon database

Use the following instructions to connect to an existing Neon database from Hasura Cloud. The connection is configured manually using a connection string.

### Prerequisites

- An existing Neon account. If you do not have one, see [Sign up](/docs/get-started/signing-up).
- An existing Neon project. If you do not have a Neon project, see [Create a project](/docs/manage/projects#create-a-project).
- A connection string for a database in your Neon project:

  ```text
  postgresql://[user]:[password]@[neon_hostname]/[dbname]
  ```

  You can find your database connection string by clicking the **Connect** button in the Console nav. For more information, see [Connect from any application](/docs/connect/connect-from-any-app).

### Add Neon as a data source

The following steps describe how to navigate to Hasura Cloud and connect to your Neon project.

1. Navigate to [Hasura Cloud](https://cloud.hasura.io/projects) and sign up or log in.
2. Click **Create Project** to create a Hasura Cloud project or click **Launch Console** to open an existing project.
3. In the Hasura Console, select **Data** from the top navigation bar.
4. Click **Postgres** > **Connect Existing Database**.
   ![Hasura Connect Existing Database](https://cdn.neonapi.io/public/guides/hasura/connect-existing-database.png)

5. Paste your connection string into the **Database URL** field.

   <Admonition type="tip">
   To enhance security and manageability, consider using environment variables in Hasura instead of hardcoding the connection string. To do this, navigate to **Hasura Project settings** > **Env vars** > **New env var** and create a new variable (for example, `NEON_DATABASE_URL`) with your connection string as its value.
     
     ![Create Environment Variable](https://cdn.neonapi.io/public/guides/hasura/create-env-var.png)

   Then, in the connection tab, select **Connect database via Environment variable** and enter the variable name you created. This approach keeps your connection string secure and simplifies future updates.
   </Admonition>

6. Enter a display name for your database in the **Database name** field, and click **Connect Database**.

Hasura Cloud connects to your Neon project and automatically discovers the default `public` schema.

To start exploring Hasura's GraphQL API with data stored in Neon, see [Load a template in Hasura](#load-a-template-in-hasura-optional).

## Load a template in Hasura (optional)

Optionally, after connecting from your Hasura project to Neon, you can explore Hasura's GraphQL API by loading a template from Hasura's template gallery. Follow these steps to load the `Welcome to Hasura` template, which creates `customer` and `order` tables and populates them with sample data.

1. In the Hasura Console, select **Data**.
2. Under **Data Manager**, select your database.
3. From the **Template Gallery**, select **Welcome to Hasura** to install the template.

To view the newly created tables from the Neon Console:

1. In the Hasura Console, select **Data** > **Manage your Neon databases** to open the Neon Console.
2. In the Neon Console, select your project.
3. In the sidebar, select **Postgres database** > **Tables**. The newly created `customer` and `order` tables should appear under your database's `public` schema in the **Tables** page sidebar.

## Import existing data to Neon

If you are migrating from Hasura with Heroku Postgres to Neon, refer to the [Import data from Heroku](/docs/import/migrate-from-heroku) guide for data import instructions. For general data import instructions, see [Import data from Postgres](/docs/import/migrate-from-postgres).

## Maximum connections configuration

In Neon, the maximum number of concurrent connections is defined according to the size of your compute. For example, a 0.25 CU compute in Neon supports 112 connections. The connection limit is higher with larger compute sizes (see [How to size your compute](/docs/manage/computes#how-to-size-your-compute)). You can also enable connection pooling in Neon to support up to 10,000 concurrent connections. However, Hasura also limits how many connections it opens to each data source, and those connections count against your Neon compute's limit. If you see "too many connections" or "max connections" errors, reduce the pool size for the data source in Hasura or use a larger compute. If requests stall while they wait for a connection, raise the pool size, and stay within the connection limit for your Neon compute. The `HASURA_GRAPHQL_PG_CONNECTIONS` environment variable applies only to the metadata database in Hasura v2.0.0 and later. For details, see the [Hasura flags reference](https://hasura.io/docs/latest/deployment/graphql-engine-flags/reference/).

## Scale to zero considerations

Neon suspends a compute after five minutes (300 seconds) of inactivity. On the Launch plan, you can turn scale to zero off. On the Scale plan, you can change the timeout. For more information, refer to [Configuring Scale to zero for Neon computes](/docs/guides/scale-to-zero-guide).

If you rely on Neon's scale to zero feature to minimize database usage, note that certain Hasura configuration options can keep your Neon compute in an active state:

- [Event triggers](https://hasura.io/docs/latest/event-triggers/overview/) may periodically poll your Neon database for new events.
- [Cron triggers](https://hasura.io/docs/latest/scheduled-triggers/create-cron-trigger/) can invoke HTTP endpoints that execute custom business logic involving your Neon database.
- [Source Health Checks](https://hasura.io/docs/latest/deployment/health-checks/source-health-check/) can keep your Neon compute active if the metadata database resides in Neon.

## Use Neon branches with Hasura

To serve development, testing, and preview environments from one Neon project and one Hasura instance, see [Dynamic routing with Hasura and Neon](/guides/hasura-dynamic-routing-with-neon).

<NeedHelp/>
