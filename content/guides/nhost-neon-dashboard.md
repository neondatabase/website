---
title: Manage self-hosted Nhost on Neon with the Nhost Dashboard
subtitle: Run the Nhost Dashboard next to a self-hosted Nhost backend on Lakebase Postgres and Neon Object Storage, and manage users, tables, files, and GraphQL from your browser.
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-11-30T12:00:00.000Z'
updatedOn: '2026-12-09T09:16:06.326Z'
---

The [Nhost Dashboard](https://github.com/nhost/nhost/tree/main/dashboard) is Nhost's admin UI for users, tables, files, and GraphQL. When you self-host, it runs as a container next to your stack. A second container runs the Hasura CLI console, which the Dashboard uses to create and edit tables.

In this guide, you'll:

- Add the Nhost Dashboard and the Hasura CLI console to Docker Compose
- Browse users, tables, files, and GraphQL from the Dashboard

By the end, the Dashboard shows the users, tables, and files from your Neon branch:

![Nhost Dashboard Users page with two users stored in Lakebase Postgres](https://cdn.neonapi.io/public/guides/images/self-host-nhost-neon/nhost-dashboard-users.png)

## Prerequisites

- The backend from [Self-host Nhost with Lakebase Postgres and Neon Object Storage](/guides/self-host-nhost-neon), with its stack running

<Steps>

## Add the Dashboard to Docker Compose

Create a project directory for the Hasura CLI. Migrations that the Dashboard writes land in `nhost/migrations/default`:

```bash
mkdir -p nhost/migrations/default nhost/metadata
```

```yaml filename="nhost/config.yaml"
version: 3
endpoint: http://graphql:8080
metadata_directory: metadata
```

Add both containers in a separate Compose file, so `docker-compose.yaml` stays as it is:

```yaml filename="docker-compose.dashboard.yaml" shouldWrap
services:
  console:
    image: nhost/graphql-engine:v2.48.10-ce.cli-migrations-v3
    depends_on:
      graphql:
        condition: service_healthy
    entrypoint: ['hasura-cli']
    command:
      - console
      - --no-browser
      - --endpoint=http://graphql:8080
      - --address=0.0.0.0
      - --console-port=9695
      - --api-port=9693
      - --api-host=http://api.localhost
      - --console-hge-endpoint=http://localhost:8080
    environment:
      HASURA_GRAPHQL_ADMIN_SECRET: ${GRAPHQL_ADMIN_SECRET}
      HASURA_GRAPHQL_ENABLE_TELEMETRY: 'false'
    ports:
      - '9693:9693'
      - '9695:9695'
    volumes:
      - ./nhost:/app
    working_dir: /app
    # hasura-cli binds the migrations API to the address --api-host resolves to.
    # Map it to 0.0.0.0 inside the container so Docker can publish port 9693.
    extra_hosts:
      - api.localhost:0.0.0.0
    restart: unless-stopped

  dashboard:
    image: nhost/dashboard:3.12.0
    ports:
      - '3030:3000'
    environment:
      NEXT_PUBLIC_ENV: dev
      NEXT_PUBLIC_NHOST_PLATFORM: 'false'
      NEXT_PUBLIC_NHOST_ADMIN_SECRET: ${GRAPHQL_ADMIN_SECRET}
      NEXT_PUBLIC_NHOST_AUTH_URL: http://localhost:4000/v1
      NEXT_PUBLIC_NHOST_FUNCTIONS_URL: http://localhost:4000/v1/functions-not-configured
      NEXT_PUBLIC_NHOST_GRAPHQL_URL: http://localhost:8080/v1/graphql
      NEXT_PUBLIC_NHOST_HASURA_API_URL: http://localhost:8080
      NEXT_PUBLIC_NHOST_HASURA_CONSOLE_URL: http://localhost:9695
      NEXT_PUBLIC_NHOST_HASURA_MIGRATIONS_API_URL: http://localhost:9693
      NEXT_PUBLIC_NHOST_STORAGE_URL: http://localhost:5000/v1
    restart: unless-stopped
```

The Dashboard runs in your browser and calls each service directly, so every URL in it is a `localhost` port.

## Start the Dashboard

```bash shouldWrap
docker compose -f docker-compose.yaml -f docker-compose.dashboard.yaml up -d
```

Open `http://localhost:3030/orgs/local/projects/local`.

<Admonition type="warning" title="Keep the Dashboard on your machine">
The Dashboard sends `GRAPHQL_ADMIN_SECRET` to the browser, so anyone who can open it has full access to Hasura. Don't expose port 3030, 9693, or 9695 publicly.
</Admonition>

## Browse users, data, and files

**Auth** lists the users in `auth.users`, as in the screenshot at the top, and lets you create, edit, and ban them.

**Database** lets you browse and edit rows in Lakebase Postgres. **New Table** saves a migration to `nhost/migrations/default` and applies it to the branch:

![Database table browser in the Nhost Dashboard showing the todos table](https://cdn.neonapi.io/public/guides/images/self-host-nhost-neon/nhost-dashboard-database.png)

**Storage** lists the files in each Nhost bucket. The metadata comes from `storage.files`, and the file contents from Neon Object Storage:

![Storage page in the Nhost Dashboard listing contacts.csv and hello.txt in the default bucket](https://cdn.neonapi.io/public/guides/images/self-host-nhost-neon/nhost-dashboard-storage.png)

**GraphQL** runs queries against Hasura as the admin or as any role:

![GraphQL playground in the Nhost Dashboard returning todos and contacts](https://cdn.neonapi.io/public/guides/images/self-host-nhost-neon/nhost-dashboard-graphql.png)

The **Settings**, **Logs**, **Metrics**, and **Deployments** pages depend on Nhost Cloud and aren't available when you self-host.

</Steps>

## Next steps

- **Neon Functions:** replace the `http`, `file_fdw`, and `pgmq` extensions with Hasura event triggers, actions, a storage trigger, and a scheduled trigger in [Call Neon Functions from self-hosted Nhost](/guides/nhost-neon-functions).
- **Preview environments:** give each preview environment its own branch of users and files with [Run preview environments for self-hosted Nhost on Neon branches](/guides/nhost-neon-preview-branches).
- **Core setup:** go back to [Self-host Nhost with Lakebase Postgres and Neon Object Storage](/guides/self-host-nhost-neon) to change the stack itself.

<NeedHelp />
