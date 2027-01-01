---
title: >-
  Building Production API Services with Encore, TypeScript, and Neon Serverless
  Postgres
description: Deploy Backends Faster with Encore and Neon
excerpt: >-
  Starting today, Encore now supports using Neon Postgres for all Encore
  environments, including those in the cloud on Amazon Web Services (AWS) and
  Google Cloud Platform (GCP). “This means you can connect your Neon account to
  use highly scalable serverless Postgres for all your En...
date: '2024-05-08T13:41:20'
updatedOn: '2026-12-22T09:09:15.605Z'
category: community
categories:
  - community
authors:
  - stephen-siegert
cover:
  image: >-
    https://cdn.neonapi.io/public/images/pages/blog/building-production-api-services-with-encore-typescript-and-neon-serverless-postgres/cover.jpg
  alt: 'Encore speedometer gauge in front of a terminal window showing encore CLI commands'
isFeatured: false
seo:
  title: Production APIs with Encore, TypeScript, and Neon Postgres
  description: 'How to build and deploy a TypeScript URL shortener API with Encore and Neon Postgres, from local development to a prod environment on a Neon branch.'
  keywords: []
  noindex: false
  ogTitle: >-
    Building Production API Services with Encore, TypeScript, and Neon
    Serverless Postgres - Neon
  ogDescription: >-
    Starting today, Encore now supports using Neon Postgres for all Encore
    environments, including those in the cloud on Amazon Web Services (AWS) and
    Google Cloud Platform (GCP). “This means you can connect your Neon account
    to use highly scalable serverless Postgres for all your Encore managed
    environments, in the same seamless way youʼre already using […]
  image: >-
    https://cdn.neonapi.io/public/images/pages/blog/building-production-api-services-with-encore-typescript-and-neon-serverless-postgres/cover.jpg
---

> **Updated December 2026.** The launch announcement below dates from May 2024. The walkthrough now uses the Encore Cloud SDK v2, Bun and a Neon branch. For an Express service, see the [Neon integration guide](/docs/guides/encore).

![Deploy backends faster with Neon and Encore](https://cdn.neonapi.io/public/images/pages/blog/building-production-api-services-with-encore-typescript-and-neon-serverless-postgres/neon-deploy-faster-1-1024x576-2f2a5213.jpg)

Starting today, [Encore](https://encore.dev/) now supports using Neon Postgres for all Encore environments, including those in the cloud on Amazon Web Services (AWS) and Google Cloud Platform (GCP).

_“This means you can connect your Neon account to use highly scalable serverless Postgres for all your Encore managed environments, in the same seamless way youʼre already using Encore to orchestrate your Cloud SQL and RDS databases.” –_ [Encore x Neon announcement post](https://encore.dev/blog/neon-serverless-postgres)

Encore offers a streamlined development platform for building cloud backend applications, enabling developers to focus on building cloud-first solutions rather than struggling with vendor-specific infrastructure complexities. Pairing Encore with Neon Serverless Postgres enhances this developer experience, providing a flexible and robust foundation for building scalable API services.

![Neon Postgres with Encore](https://cdn.neonapi.io/public/images/pages/blog/building-production-api-services-with-encore-typescript-and-neon-serverless-postgres/neonxencore-1024x939-3cc49c6b.png)

Now, with Encore, you can leverage Neon Postgres through your entire development lifecycle. From local development to production. This includes services and APIs, Databases (as with Neon), Cron Jobs, Pub/Sub & Queues, and Secrets.

## Build a URL shortener with TypeScript and Postgres

A short link needs a stable mapping from a short ID to the original URL. We'll create that mapping locally, then check a new write on a separate Neon branch. You can try the first part with [Encore CLI v2](https://encore.dev/docs/installation), [Bun](https://bun.sh/), Git and curl. Local Postgres runs without Docker.

This walkthrough starts with the [TypeScript URL shortener template](https://github.com/encoredev/examples/tree/cloud-sdk/services/typescript-url-shortener). It uses Bun's HTTP router. If you're adding a database to an existing app, [keep your router](https://encore.dev/docs/frameworks) and use the database declaration and migration as a reference.

```bash
encore app new neon-short-url
cd neon-short-url
encore service new links --template typescript-url-shortener
(cd links && bun install)
mkdir -p api
```

Choose an empty app if prompted. The generated `links/index.ts` declares a Postgres database named `links`. The migration in `links/migrations` creates a table called `url` with an ID and the original URL.

Create `api/encore.gateway.json` alongside the `links` directory.

```json
{ "name": "api" }
```

In `links/encore.service.json`, keep the existing `api.specs` and add this `expose` array inside `api`. The gateway uses braces for path parameters, even though Bun uses `:id` in the handler.

```json
{
  "specs": [{ "type": "http", "prefix": "/links", "name": "links" }],
  "expose": [
    { "gateway": "api", "path": "/links/url" },
    { "gateway": "api", "path": "/links/url/{id}" }
  ]
}
```

Run `encore run` from the app root. In another terminal, use the port Encore prints and create a mapping.

```bash
BASE=http://api.localhost:4000
curl -i "$BASE/links/url" -H 'Content-Type: application/json' \
  -d '{"url":"https://encore.dev"}'
```

Expect `201` with an eight-character ID and the original URL. Substitute your ID below. The lookup returns JSON with the stored URL. A browser redirect would require a separate handler.

```bash
curl -i "$BASE/links/url/REPLACE_WITH_ID"
curl -i "$BASE/links/url/missing"
curl -i "$BASE/links/url" -H 'Content-Type: application/json' \
  -d '{"url":"not-a-url"}'
```

Expect `200`, `404` and `400` respectively. The failed requests shouldn't create any rows.

## Deploy to a Neon branch

The demo exposes a public write endpoint and a list of all stored URLs. Use disposable data locally. Before deploying, restrict access to the test environment and add authentication and authorization for real users. The [Express walkthrough](/docs/guides/encore) shows a simple shared token for test requests.

1. From the project root, run `encore auth login` and `encore platform link --name neon-short-url`. Commit the app ID in `encore.app.json`, both manifests, the service files and the migration. Exclude dependencies and local secrets.
2. In [Encore](https://app.encore.dev), open **App Settings > Integrations > Neon** and connect your account with a [Neon API key](https://console.neon.tech/app/settings/api-keys).
3. Create an environment named `neon-test` with manual deployment. Choose the compute region and provider, including your own [AWS account](https://encore.dev/docs/platform/deploy/aws) or [Google Cloud project](https://encore.dev/docs/platform/deploy/gcp). Select **Neon database** and choose **New Neon project** for a blank database or **Branch from Neon project** for an isolated copy. Avoid importing a live branch for this test.
4. Check the deployment triggers on other environments before your first push. Disable unwanted automatic deployments. Compute and database usage can incur charges.

```bash
git push encore HEAD:refs/heads/main
encore deploy new --env neon-test --commit HEAD --wait
encore env list
```

Set `BASE` to the HTTPS URL for the deployed `api` gateway. Repeat the POST with your test credentials. The new ID will usually differ from your local one because the service generates it at random. In the Neon SQL Editor, select the branch for `neon-test` and the `links` database, then replace the ID below.

```sql
SELECT id, original_url FROM url WHERE id = 'REPLACE_WITH_ID';
```

Expect one matching row. If the table is empty, check the deployed gateway URL and selected branch. The local database stays on your machine.

## Clean up

Remove the test environment when you're done. Check which Neon branches are still in use before deleting any test data. For more on database ownership and branching, see [Encore's Neon integration](https://encore.dev/docs/platform/infrastructure/neon).
