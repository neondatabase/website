---
title: Claimable database integration guide
subtitle: Manage Neon projects for users with the project database claim API
summary: >-
  The Neon project transfer API lets you provision a Postgres database,
  generate a time-limited transfer request, and send the user a claim URL.
  The user takes full ownership without losing the original connection
  string. Use this pattern for SaaS onboarding flows, agency handoffs, or
  demo environments where instant database access must precede account
  creation. The feature is in private preview and does not support
  transferring projects into Vercel-managed Neon organizations.
enableTableOfContents: true
updatedOn: '2026-12-02T15:32:05.232Z'
---

## Overview

The project transfer functionality enables you to provision fully-configured Postgres databases on behalf of your users and transfer ownership when ready. This capability eliminates the technical overhead of database setup while ensuring your users maintain complete control of their database resources.

<CTA title="Availability Status" description="This feature is available in private preview only. To enable this functionality for your account, <a href='https://neon.com/partners#partners-apply'>contact our partnership team</a>."></CTA>

## Simplified workflow

1. **Create a Neon project** on behalf of your user in your account or organization
   - This provides them with a Postgres connection string for their application immediately

2. **Create a transfer request** for the project
   - This generates a unique, time-limited transfer request ID

3. **Share a claim URL** with your user
   - This URL contains the project ID and transfer request ID

4. **User claims the project**
   - When they click the URL, Neon prompts them to transfer the project to their account

## Step-by-step guide

<Steps>

## Create a Neon project

Use the Neon [create project API](/docs/reference/api/projects/create-project) to create a new project that you intend to transfer to your user.

The minimum request body is `project: {}` as all settings are optional.

### API endpoint

```http
POST https://console.neon.tech/api/v2/projects
```

### Example request

```bash
curl -X POST 'https://console.neon.tech/api/v2/projects' \
  --header 'Accept: application/json' \
  --header 'Authorization: Bearer {your_api_key_here}' \
  --header 'Content-Type: application/json' \
  --data '{
    "project": {
      "name": "new-project-name",
      "region_id": "aws-us-east-1",
      "pg_version": 17,
      "org_id": "org-cool-breeze-12345678"
    }
  }'
```

This creates a new project with:

- A default branch named `main`
- A default database named `neondb`
- A default database role named `neondb_owner`
- A project named `new-project-name` (defaults to the project ID if not specified)
- The project in the `org-cool-breeze-12345678` organization
- PostgreSQL version 17 in the `aws-us-east-1` region (these settings are permanent)

### Example response

Below is an abbreviated example of the response. For brevity, this documentation shows only key fields. For the complete response structure and all possible fields, see the [API documentation](/docs/reference/api/projects/create-project).

```json
{
  "project": {
    "id": "your-project-id",
    "name": "new-project-name",
    "owner_id": "org-the-owner-id",
    "org_id": "org-the-owner-id"
  },
  "connection_uris": [
    {
      "connection_uri": "postgresql://neondb_owner:{password}@ep-cool-shape-123456.us-east-1.aws.neon.tech/neondb?sslmode=require"
    }
  ],
  "branch": {},
  "databases": [{}],
  "endpoints": [{}],
  "operations": [{}],
  "roles": [{}]
}
```

Your user will need the connection string from the response (`connection_uri`) to [connect to the Neon database](/docs/get-started/connect-neon). The `{password}` placeholder represents the actual password generated for the database. You'll also use the project `id` to create a transfer request.

## Create a transfer request

With your project created, use the Neon [project transfer request API](/docs/reference/api/projects/create-project-transfer-request) to generate a transfer request. You can create this request immediately or at a later time when you're ready to transfer the project. Each transfer request has a configurable expiration period, specified by the `ttl_seconds` parameter.

### API endpoint (#api-endpoint-2)

```http
POST https://console.neon.tech/api/v2/projects/{project_id}/transfer_requests
```

### Example request (#example-request-2)

```bash
curl -X POST 'https://console.neon.tech/api/v2/projects/{project_id}/transfer_requests' \
  --header 'Accept: application/json' \
  --header 'Authorization: Bearer {your_api_key_here}' \
  --header 'Content-Type: application/json' \
  --data '{
    "ttl_seconds": 604800
  }'
```

This example sets a one-week expiration (604,800 seconds). The default is 86,400 seconds (24 hours).

### Example response (#example-response-2)

```json
{
  "id": "389ad814-9514-1cac-bc04-2f194815db76",
  "project_id": "your-project-id",
  "created_at": "2025-05-18T19:35:23Z",
  "expires_at": "2025-05-25T19:35:23Z"
}
```

If transfer requests are not enabled for your account, you'll receive:

```json
{
  "request_id": "cb1e1228-19f9-4904-8bd5-2dbf17d911a2",
  "code": "",
  "message": "project transfer requests are not enabled for this account"
}
```

## Share the claim URL

Construct a claim URL to share with your user using the following format:

```http
https://console.neon.tech/app/claim?p={project_id}&tr={transfer_request_id}&ru={redirect_url}
```

Where:

- `p={project_id}` - The project ID being transferred
- `tr={transfer_request_id}` - The transfer request `id` from the previous step
- `ru={redirect_url}` (optional) - A URL-encoded destination where the user is redirected after successfully claiming the project
  - Without this parameter, users remain on the Neon project page after claiming
  - This allows your application to detect successful claims when users return to your site, enabling you to trigger next steps in your onboarding flow

### User communication

When sharing the claim URL, inform your user that:

- They'll need a Neon account to claim the project (they can create one during the claim process)
- The link will expire at the time shown in the `expires_at` field
- After claiming, they'll have full ownership of the project
- Their app keeps working after the claim, because claiming doesn't change the database password. You received that password when you created the project, so they should [reset it](/docs/manage/roles#reset-a-password) after claiming and update `DATABASE_URL` with the new connection string

## User claims the project

### Via browser (recommended)

When your user clicks the claim URL:

1. Neon prompts them to log in or create an account
2. After authentication, Neon displays a confirmation screen
3. They select their destination Neon organization
4. Upon confirmation, Neon transfers the project
5. The user is then:
   - Redirected to your application if `ru` parameter was provided, allowing you to detect the successful claim and continue your onboarding flow
   - Kept on the Neon project page if no redirect URL was specified

### Via API

Alternatively, users can accept the transfer request programmatically using the [accept project transfer request API](/docs/reference/api/projects/accept-project-transfer-request).

#### API endpoint (#api-endpoint-3)

```http
PUT https://console.neon.tech/api/v2/projects/{project_id}/transfer_requests/{request_id}
```

#### Example request (transfer to organization)

```bash
curl -X PUT 'https://console.neon.tech/api/v2/projects/{project_id}/transfer_requests/{request_id}' \
  --header 'Accept: application/json' \
  --header 'Authorization: Bearer {users_api_key_here}' \
  --header 'Content-Type: application/json' \
  --data '{
    "org_id": "org-cool-breeze-12345678"
  }'
```

Without the `org_id` parameter, the project transfers to the user's personal account. With it, the project transfers to the specified organization where the user has membership.

</Steps>

## Important notes

### Transfer request behavior

- **Expiration**: Requests expire after the specified `ttl_seconds` (default: 24 hours). Once expired, you must create a new transfer request
- **One-time use**: Each transfer request can only be used once
- **Already claimed**: If a project has already been claimed, subsequent attempts will fail with an error
- **Plan limits**: The claim fails with a `406` if the project's settings exceed the destination organization's plan. For example, a history window longer than 6 hours doesn't fit a Free organization. See [Limits and requirements](/docs/manage/orgs-project-transfer#limits-and-requirements)
- **Vercel orgs not supported**: Transferring a project into a Vercel-managed Neon [organization](/docs/reference/glossary#organization) via the claim flow is not supported, meaning that if you created your Neon account through the [Vercel-managed integration](/docs/guides/vercel-managed-integration), you cannot claim projects into the Neon organization created by that integration.

### Security considerations

- **URL security**: Share claim URLs through secure channels as anyone with the URL can claim the project
- **Password reset**: You have the project's database password from the create project response. Instruct users to reset it immediately after claiming, then update their app's `DATABASE_URL`
- **Access revocation**: Once transferred, you lose all access to the project unless the new owner grants permissions

### Technical details

- **Connection strings**: The transfer doesn't change the database password, so the existing `DATABASE_URL` keeps working until the user resets the password
- **Project quotas**: [Quotas](/docs/guides/consumption-limits) you set on the project carry over when the user claims it through the API. Claiming in the browser removes the `logical_size_bytes` and `data_transfer_bytes` quotas, and other quotas, such as `compute_time_seconds`, carry over. The new owner can change any quota after the claim
- **Organization transfers**: Users must be members of the target organization
- **Organization ID format**: `org-[descriptive-term]-[numeric-id]` (for example, `org-cool-breeze-12345678`)
- **Vercel organization limitation**: Projects cannot be claimed into Vercel organizations

## Example use cases

- **SaaS applications** - Provision databases for your SaaS users that they can later claim and manage
- **Development agencies** - Create database projects for clients and transfer ownership upon project completion
- **Educational platforms** - Set up pre-configured database environments for students
- **Demo environments** - Create ready-to-use demo databases that prospects can claim
- **Team environments** - Provision project databases for team members to claim into their organization

For a working implementation, try [Claimable Neon](/claimable-neon). Agents fetch [`auth.md`](https://neon.com/auth.md), receive project-scoped credentials, and hand a claim link to a human. The registration response provides the project expiration time. Unlike the transfer request flow on this page, starting a claim on a Claimable Neon project revokes its database password, so the app needs a new `DATABASE_URL` even if the claim isn't completed. See the [Claimable Neon reference](/docs/reference/claimable-neon) for CLI commands.

## Troubleshooting

| Issue                                 | Solution                                                                                        |
| ------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Claim URL expired                     | Create a new transfer request and generate a new claim URL                                      |
| User receives error when claiming     | Verify the project exists and the transfer request hasn't been used                             |
| Project doesn't appear after claiming | Refresh the Neon Console or log out and back in                                                 |
| "Transfer requests not enabled" error | [Contact our partnership team](/partners#partners-apply) to enable this private preview feature |
| Organization transfer fails           | Verify user membership in the target organization and correct `org_id` format                   |
| Already claimed error                 | The transfer request has been used; create a new one if needed                                  |

## Further resources

- [Create project API reference](/docs/reference/api/projects/create-project)
- [Create project transfer request API reference](/docs/reference/api/projects/create-project-transfer-request)
- [Accept project transfer request API reference](/docs/reference/api/projects/accept-project-transfer-request)
- [Neon API documentation](/docs/reference/api)
- [Managing projects](/docs/manage/projects)
- [Managing API keys](/docs/manage/api-keys)
- [Managing organizations](/docs/manage/organizations)
