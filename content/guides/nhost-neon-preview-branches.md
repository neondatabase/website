---
title: Run preview environments for self-hosted Nhost on Neon branches
subtitle: Give each preview environment of a self-hosted Nhost backend its own Neon branch, with a copy of production's users, permissions, and files.
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-11-30T00:00:00.000Z'
updatedOn: '2026-12-09T09:16:06.326Z'
---

A Neon [branch](/docs/introduction/branching) is a copy of your database, with its own view of your bucket. If you self-host Nhost on Neon, each preview environment can get its own branch. It starts with production's users, Hasura permissions, and files, and changes on the branch don't affect production.

In this guide, you'll:

- Create a branch with the Neon CLI
- Start a second Nhost stack against the branch
- Check that the branch inherited users and files, and that changes on each side remain separate

By the end, the same query returns different results on each branch. On `main`:

![Nhost Dashboard SQL Console on the main branch: two users and two files on br-icy-feather](https://cdn.neonapi.io/public/guides/images/self-host-nhost-neon/nhost-dashboard-branch-main.png)

On the preview branch, the user from `main` is still there, and the file deleted on the branch is gone. Zhang Kai signed up on `main` after the branch was created, so that user isn't on the branch:

![Nhost Dashboard SQL Console on the preview branch: one user and no files on br-bitter-cell](https://cdn.neonapi.io/public/guides/images/self-host-nhost-neon/nhost-dashboard-branch-preview.png)

## Prerequisites

- The backend from [Self-host Nhost with Lakebase Postgres and Neon Object Storage](/guides/self-host-nhost-neon), with its stack running on `main`
- The id of the file you uploaded in that guide. Replace this example id with yours:

```bash
export FILE_ID=a8a1d9d7-a42e-4bcb-a890-520320a2aa37
```

<Steps>

## Create the branch

```bash
neon branches create --name preview/feature-x --no-secrets
```

## Build the preview environment file

Create `.env.preview` with the same secrets as `.env`, and ports that don't clash with the main stack:

```bash filename=".env.preview"
# Copy these values from .env
GRAPHQL_ADMIN_SECRET=<same-as-env>
JWT_SECRET='{"type":"HS256","key":"<same-as-env>"}'
AUTH_ENCRYPTION_KEY=<same-as-env>
# Only if you followed the Neon Functions guide
HOOK_SECRET=<same-as-env>

GRAPHQL_PORT=8081
AUTH_PORT=4001
STORAGE_PORT=5001
MAILHOG_PORT=8026
```

Pull the branch's connection strings and storage credential into it:

```bash
neon env pull --branch preview/feature-x --file .env.preview
```

```text filename="Output" shouldWrap
Pulled 9 Neon variables into .env.preview from branch preview/feature-x (br-bitter-cell-bdjs1bl6)
  Postgres        DATABASE_URL, DATABASE_URL_UNPOOLED
  Branch          NEON_BRANCH, NEON_BRANCH_ID
  Functions       NEON_FUNCTION_HOST_SUFFIX
  Object Storage  AWS_ACCESS_KEY_ID*, AWS_SECRET_ACCESS_KEY*, AWS_ENDPOINT_URL_S3, AWS_REGION
  * new credential value
```

## Start the preview stack

Start a second Compose project with the preview file. The migrations already ran on the parent branch, so it starts faster:

```bash
docker compose -p nhost-preview --env-file .env.preview up -d
```

## Check what the branch inherited

Sign in to the preview stack with the user you created on `main`, and download the file you uploaded there:

```bash shouldWrap
export PREVIEW_TOKEN=$(curl -s http://localhost:4001/v1/signin/email-password \
  -H 'content-type: application/json' \
  -d '{"email":"alex.lopez@example.com","password":"AbC123dEf-nhost"}' | jq -r .session.accessToken)

curl -s http://localhost:5001/v1/files/$FILE_ID -H "authorization: Bearer $PREVIEW_TOKEN"
```

```text filename="Output"
Hello from Nhost on Neon
```

Delete the file on the preview branch:

```bash shouldWrap
curl -s -X DELETE http://localhost:5001/v1/files/$FILE_ID -H "authorization: Bearer $PREVIEW_TOKEN"
```

The object is gone from the branch's view of the bucket and still on `main`:

```bash
neon buckets object list nhost --branch preview/feature-x
neon buckets object list nhost
```

```text filename="Output"
No objects found.
Key                                   Size  Last Modified         Etag
a8a1d9d7-a42e-4bcb-a890-520320a2aa37  25    2026-11-30T14:38:04Z  cd22bdaa4b8c109d9248dc83c1036995
```

## Sign up a user on main

It works the other way too: a change on `main` doesn't show up on the branch. Sign up a second user on the main stack:

```bash shouldWrap
curl -s http://localhost:4000/v1/signup/email-password \
  -H 'content-type: application/json' \
  -d '{"email":"zhang.kai@example.com","password":"AbC123dEf-nhost"}' | jq -r .session.user.email
```

```text filename="Output"
zhang.kai@example.com
```

Sign in as that user on the preview stack:

```bash shouldWrap
curl -s http://localhost:4001/v1/signin/email-password \
  -H 'content-type: application/json' \
  -d '{"email":"zhang.kai@example.com","password":"AbC123dEf-nhost"}'
```

The branch doesn't have the user, so Nhost Auth rejects the sign-in:

```json filename="Output" shouldWrap
{"error":"invalid-email-password","message":"Incorrect email or password","status":401}
```

When you're done, stop the stack with `docker compose -p nhost-preview down` and delete the branch with `neon branches delete preview/feature-x`.

</Steps>

## Next steps

- **Neon Functions:** replace the `http`, `file_fdw`, and `pgmq` extensions with Hasura event triggers, actions, a storage trigger, and a scheduled trigger in [Call Neon Functions from self-hosted Nhost](/guides/nhost-neon-functions).
- **Nhost Dashboard:** manage users, tables, and files from your browser with [Manage self-hosted Nhost on Neon with the Nhost Dashboard](/guides/nhost-neon-dashboard).
- **Core setup:** go back to [Self-host Nhost with Lakebase Postgres and Neon Object Storage](/guides/self-host-nhost-neon) to change the stack itself.

<NeedHelp />
