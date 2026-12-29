---
title: Replicate data with Inngest
subtitle: Learn how to replicate data from Neon with Inngest
summary: >-
  Inngest's native Neon integration uses Postgres logical replication to convert
  row-level database changes into typed events (such as db/users.updated) that
  trigger durable, serverless TypeScript workflows. Choose this approach when you
  need to forward Lakebase Postgres changes to third-party destinations like
  Amplitude or S3 without writing a custom replication consumer. Setup requires
  enabling logical replication in the Neon console and supplying admin
  credentials to the Inngest integration wizard (credentials are not stored).
enableTableOfContents: true
isDraft: false
updatedOn: '2026-12-29T11:26:29.276Z'
---

Neon's logical replication feature allows you to replicate data from your Lakebase Postgres database to external destinations.

[Inngest](https://www.inngest.com?utm_source=neon&utm_medium=logical-replication-guide) is a durable workflow platform that allows you to trigger workflows based on Neon database changes. With its native Neon integration, it is the easiest way to set up data replication with custom transformations or 3rd party API destinations (for example, Neon to Amplitude or Neon to S3).

In this guide, you will learn how to configure your Inngest account for ingesting changes from your Neon database, enabling you to replicate data from Lakebase Postgres to Inngest workflows.

## Prerequisites

- An [Inngest account](https://www.inngest.com?utm_source=neon&utm_medium=logical-replication-guide)
- A [Neon account](https://console.neon.tech/)
- Read the [important notices about logical replication in Neon](/docs/guides/logical-replication-neon#important-notices) before you begin

<Admonition type="important" title="Compute and billing">
Replication keeps compute active (no [scale to zero](/docs/introduction/scale-to-zero)) while subscribers are connected, which can increase your bill. See [Important notices about logical replication in Neon](/docs/guides/logical-replication-neon#important-notices).
</Admonition>

## Enable logical replication on your database

The Inngest integration relies on Neon's logical replication feature to get notified upon database changes.

Navigate to your Neon Project using the Neon Console and open the **Settings** > **Postgres** page. From here, follow the instructions to enable logical replication:

![Neon dashboard settings with option to enable logical replication](https://cdn.neonapi.io/public/guides/neon-console-settings-logical-replication.png)

## Configuring the Inngest integration

Your Neon database is now ready to work with Inngest.

To configure the Inngest Neon Integration, navigate to the Inngest Platform, open the [Integrations page](https://app.inngest.com/settings/integrations?utm_source=neon&utm_medium=logical-replication-guide), and follow the instructions of the [Neon Integration installation wizard](https://app.inngest.com/settings/integrations/neon/connect?utm_source=neon&utm_medium=logical-replication-guide):

![Neon integration card inside the Inngest integrations page](https://cdn.neonapi.io/public/guides/inngest-integrations-page.png)

The Inngest Integration requires Postgres admin credentials to complete its setup. _These credentials are not stored and are only used during the installation process_.

![Neon authorization step inside the Inngest integrations page](https://cdn.neonapi.io/public/guides/inngest-integration-neon-authorize-step.png)

You can find your admin Neon database connection credentials by clicking the **Connect** button in the Console nav to open the **Connect to your branch** modal. For details, see [Connect from any application](/docs/connect/connect-from-any-app). Use a direct connection, not a pooled connection. Logical replication requires a persistent connection and is not compatible with connection poolers, so make sure the connection string does not include `-pooler` in the hostname. See [Connection pooling](/docs/connect/connection-pooling).

## Example: Replicating data to Amplitude

The following example shows how to replicate new `users` table rows to Amplitude using Amplitude's API.

Once the Inngest integration is installed, a flow of `"db/*"` events will be created when updates are made to your database.

For example, if you create a new user in your database, a `"db/users.updated"` [event](https://www.inngest.com/docs/features/events-triggers?utm_source=neon&utm_medium=logical-replication-guide) will be created:

```json
{
  "name": "db/users.updated",
  "data": {
    "new": {
      "id": {
        "data": 2,
        "encoding": "i"
      },
      "name": {
        "data": "Charly",
        "encoding": "t"
      },
      "email": {
        "data": "charly@inngest.com",
        "encoding": "t"
      }
    },
    "table": "users",
    "txn_commit_time": "2024-09-24T14:41:19.75149Z",
    "txn_id": 36530520
  },
  "ts": 1727146545006
}
```

Such events can be used to trigger Inngest functions to transform and replicate data to external destinations like Amplitude:

```typescript
// inngest/functions/users-replication.ts
import { inngest } from '../client';

export const updateAmplitudeUserMapping = inngest.createFunction(
  { id: 'update-amplitude-user-mapping' },
  { event: 'db/users.updated' },
  async ({ event, step }) => {
    // Extract the user data from the event
    const { data } = event;
    const { id, email } = data.new;

    // Update the user mapping in Amplitude
    await step.run('update-amplitude-user-mapping', async () => {
      const response = await fetch(
        `https://api.amplitude.com/usermap?mapping=[{"user_id":"${id}", "global_user_id": "${email}"}]&api_key=${process.env.AMPLITUDE_API_KEY}`
      );

      if (!response.ok) {
        throw new Error(`Failed to send user data to Amplitude: ${response.statusText}`);
      }

      return response.json();
    });

    return { success: true };
  }
);
```

<NeedHelp/>
