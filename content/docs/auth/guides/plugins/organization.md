---
title: Organization
subtitle: 'Manage multi-tenant organizations, members, and invitations'
summary: >-
  The Managed Better Auth Organization plugin adds multi-tenancy to apps built on
  Better Auth, letting each tenant share a Neon branch with role-based access
  (owner, admin, and member roles). Use it when your app needs workspaces or
  tenant isolation with invitation workflows, configurable membership limits,
  and per-branch enable/disable control via the Neon Console or API. The plugin
  exposes authClient.organization methods for creating, listing, and deleting
  organizations, inviting and removing members, and checking role permissions
  client-side.
enableTableOfContents: true
updatedOn: '2026-12-28T10:49:01.913Z'
---

Managed Better Auth is built on [Better Auth](https://www.better-auth.com/) and comes with a pre-configured Organization plugin, so your app can support multi-tenancy without additional setup.

<Admonition type="note" title="Beta">
The Organization plugin is currently in **beta**. Support for JWT token claims is available.
</Admonition>

## Why use this plugin?

Use the Organization plugin when you need multi-tenancy in your app. It supports:

- Multi-tenant apps where each tenant is an organization
- Workspaces or groups that share a Neon branch (same database)
- Inviting users and assigning roles: owner, admin, or member
- Role-based access: owners and admins can manage the org; the member role has read-only access

Better Auth also has a **Teams** feature (sub-groups within an org); that feature is not currently enabled in Managed Better Auth.

## Prerequisites

- A Neon project with **Auth enabled**
- A signed-in user (organizations are associated with users)

## Example application

**[neon-auth-orgs-example](https://github.com/neondatabase/neon-js/tree/main/examples/neon-auth-orgs-example)** is a multi-tenant sample that uses the Organization plugin with **Drizzle** and **`@neon/auth`** (see that folder’s README for **bun** setup from the monorepo root). For a step-by-step Next.js tutorial, see [Build a multi-tenant SaaS workspace app with Managed Better Auth organizations](/guides/multi-tenant-workspaces-nextjs). For other runnable Managed Better Auth apps, see [Example applications](/docs/auth/about#example-applications).

## Configure the organization plugin

The Organization plugin is enabled by default for each branch; you can disable it or change settings in the Console or via the API. If the plugin is disabled, your application users and admins cannot create or manage organizations, and any organization-related API calls will return an error.

<Tabs labels={["Console", "API"]}>

<TabItem>

Open your project in the Neon Console, then go to **Settings** > **Better Auth** and use the **Organizations** section (per branch). This section is available when your project uses **Managed Better Auth**. From there you can customize:

- **Enable Organizations** (toggle): Turn the Organization plugin on or off for the branch. When off, all organization API calls are disabled and return an error.
- **Limit:** Maximum total organization memberships (created + joined) per user. Once reached, the user cannot create new organizations. Default: 10.
- **Membership Limit:** Maximum number of members per organization (default: 100).
- **Creator role:** Role assigned to the user who creates an organization: **Owner** or **Admin**. Choose Admin if you want the org creator to have fewer privileges than Owner (for example, they cannot delete the org or change the owner).
- **Send Invitation Email** (toggle): When on, invited users receive an email with an accept link. This requires **Verify email at signup** to be enabled in the Authentication configuration. Accepting the invitation requires Better Auth UI's organization components (`npx shadcn@latest add @better-auth-ui/organization`, with its `accept-invitation` view) or a custom route that handles `/auth/accept-invitation?invitationId=<INV_ID>` in your application. When off, no email is sent and you handle invitations in your app (for example, via the [invitation ID](#accept-invitation) or the [user invitation list](#list-user-invitations)).

</TabItem>

<TabItem>

You can also configure the plugin via the [Neon API](/docs/reference/api). Use your API key in the `Authorization` header.

**Get current plugin config (including organization):**

```bash
curl -X GET \
  'https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/auth/plugins' \
  -H 'Accept: application/json' \
  -H "Authorization: Bearer $NEON_API_KEY"
```

Example response (excerpt showing the `organization` object):

```json
{
  "organization": {
    "enabled": true,
    "organization_limit": 10,
    "membership_limit": 100,
    "creator_role": "owner",
    "send_invitation_email": false
  }
}
```

The full response includes other plugin configs (email provider, OAuth, etc.). `creator_role` is either `owner` or `admin`.

**Update the organization plugin:**

Send only the fields you want to change; all request body fields are optional.

```bash
curl -X PATCH \
  'https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/auth/plugins/organization' \
  -H 'Accept: application/json' \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "enabled": true,
    "organization_limit": 10,
    "membership_limit": 100,
    "creator_role": "owner",
    "send_invitation_email": false
  }'
```

Example response:

```json
{
  "enabled": true,
  "organization_limit": 10,
  "membership_limit": 100,
  "creator_role": "owner",
  "send_invitation_email": false
}
```

### API fields reference

| Field                   | Type                        | Description                                                                                                                          |
| :---------------------- | :-------------------------- | :----------------------------------------------------------------------------------------------------------------------------------- |
| `enabled`               | boolean                     | Turn the Organization plugin on or off for the branch. When false, all organization API calls return an error.                       |
| `organization_limit`    | number (≥ 1)                | Max total organization memberships (created + joined) per user. Once reached, the user cannot create new organizations. Default: 10. |
| `membership_limit`      | number (≥ 1)                | Max members per organization. Default: 100.                                                                                          |
| `creator_role`          | string (`owner` \| `admin`) | Role for the user who creates an org. Owner has full control; Admin cannot delete the org or change the owner.                       |
| `send_invitation_email` | boolean                     | When true, invited users receive an email with an accept link. Requires verified email at signup. Default: false.                    |

### API Documentation

- [Get all plugin configurations](/docs/reference/api/auth/get-neon-auth-plugin-configs)
- [Update organization plugin configuration](/docs/reference/api/auth/update-neon-auth-organization-plugin)

</TabItem>

</Tabs>

## Organizations

Use the following methods to manage the organization lifecycle.

### Create an organization

Creates a new organization. The user creating it gets the [creator role](#configure-the-organization-plugin), which is **Owner** by default.

<details>
<summary>View parameters</summary>

| Parameter                              | Type                               | Required | Notes                                                                 |
| :------------------------------------- | :--------------------------------- | :------: | :-------------------------------------------------------------------- |
| <tt>name</tt>                          | string                             |    ✓     | The display name of the organization                                  |
| <tt>slug</tt>                          | string                             |    ✓     | A URL-friendly identifier                                             |
| <tt>logo</tt>                          | string \| undefined                |          | Optional URL to a logo image for the organization                     |
| <tt>metadata</tt>                      | `Record<string, any>` \| undefined |          | Optional JSON metadata for the organization                           |
| <tt>userId</tt>                        | string \| undefined                |          | The user ID of the organization creator                               |
| <tt>keepCurrentActiveOrganization</tt> | boolean \| undefined               |          | If `true`, does not switch the active session to the new organization |

</details>

```ts
const { data, error } = await authClient.organization.create({
  name: 'My Organization',
  slug: 'my-org',
  logo: 'https://example.com/logo.png',
  metadata: { plan: 'pro' },
  keepCurrentActiveOrganization: false,
});
```

### Check organization slug

Checks if an organization slug is available.

<details>
<summary>View parameters</summary>

| Parameter     | Type   | Required | Notes             |
| :------------ | :----- | :------: | :---------------- |
| <tt>slug</tt> | string |    ✓     | The slug to check |

</details>

```ts
const { data, error } = await authClient.organization.checkSlug({
  slug: 'my-org',
});
```

### List organizations

Lists all organizations the current user is a member of.

<details>
<summary>View parameters</summary>

This method does not take any parameters.

</details>

```ts
const { data, error } = await authClient.organization.list();
```

In a React component, you can use the `useListOrganizations` hook to fetch and display organizations:

```tsx
import { authClient } from './auth';

export default function OrganizationList() {
  const { data: organizations } = authClient.useListOrganizations();
  return (
    <div>
      {organizations?.map((org) => (
        <p>{org.name}</p>
      ))}
    </div>
  );
}
```

### Set active organization

Switches the user's active context to a specific organization.

<details>
<summary>View parameters</summary>

| Parameter                 | Type                | Required | Notes                                          |
| :------------------------ | :------------------ | :------: | :--------------------------------------------- |
| <tt>organizationId</tt>   | string \| null      |          | The ID to set as active. Pass `null` to unset. |
| <tt>organizationSlug</tt> | string \| undefined |          | Alternatively, pass the slug to set as active. |

</details>

```ts
const { data, error } = await authClient.organization.setActive({
  organizationId: 'org_12345678',
});
```

### Get active organization

Retrieves full details of the currently active organization.

<details>
<summary>View parameters</summary>

| Parameter                 | Type                | Required | Notes                                                   |
| :------------------------ | :------------------ | :------: | :------------------------------------------------------ |
| <tt>organizationId</tt>   | string \| undefined |          | Optional ID to get details for (defaults to active org) |
| <tt>organizationSlug</tt> | string \| undefined |          | Optional slug to get details for                        |
| <tt>membersLimit</tt>     | number \| undefined |          | Limit members returned in the response (default: 100)   |

</details>

```ts
const { data, error } = await authClient.organization.getFullOrganization({
  query: {
    organizationId: 'org-id',
    organizationSlug: 'org-slug',
    membersLimit: 10,
  },
});
```

In a React component, you can use the `useActiveOrganization` hook to fetch and display the active organization:

```tsx
import { authClient } from './auth';

export default function ActiveOrganization() {
  const { data: organization } = authClient.useActiveOrganization();
  return (
    <div>
      <h1>{organization?.name}</h1>
      <p>Members: {organization?.members.length}</p>
    </div>
  );
}
```

### Update organization

Updates organization details. Requires **Owner** or **Admin** permissions.

<details>
<summary>View parameters</summary>

| Parameter               | Type   | Required | Notes                                                                   |
| :---------------------- | :----- | :------: | :---------------------------------------------------------------------- |
| <tt>data</tt>           | object |    ✓     | Object containing fields to update (`name`, `slug`, `logo`, `metadata`) |
| <tt>organizationId</tt> | string |          | The ID of the organization to update                                    |

</details>

```ts
await authClient.organization.update({
  data: {
    name: 'New Name',
    metadata: { plan: 'enterprise' },
  },
  organizationId: 'org-id',
});
```

### Delete organization

Deletes the organization and all associated data. Requires **Owner** permission.

<details>
<summary>View parameters</summary>

| Parameter               | Type   | Required | Notes                                |
| :---------------------- | :----- | :------: | :----------------------------------- |
| <tt>organizationId</tt> | string |    ✓     | The ID of the organization to delete |

</details>

```ts
const { data, error } = await authClient.organization.delete({
  organizationId: 'org-id',
});
```

## Invitations

Manage invitations to join an organization.

<Admonition type="note" title="Invitation Emails">
Invitation emails are supported when [**Send Invitation Email**](#configure-the-organization-plugin) is enabled in the organization config. This also requires **Verify email at signup** in the Authentication configuration. Accepting an email invitation requires Better Auth UI's organization components (`npx shadcn@latest add @better-auth-ui/organization`, with its `accept-invitation` view) or a custom route handling `/auth/accept-invitation?invitationId=<INV_ID>` in your app.

When the email toggle is off, handle invitations in your app using the [invitation ID](#accept-invitation) or the [user invitation list](#list-user-invitations).
</Admonition>

### Invite member

Sends an invitation to a user.

<details>
<summary>View parameters</summary>

| Parameter               | Type                 | Required | Notes                                               |
| :---------------------- | :------------------- | :------: | :-------------------------------------------------- |
| <tt>email</tt>          | string               |    ✓     | Email address to invite                             |
| <tt>role</tt>           | string               |    ✓     | Role to assign (`owner`, `admin`, `member`)         |
| <tt>organizationId</tt> | string \| undefined  |          | ID of the organization (defaults to active org)     |
| <tt>resend</tt>         | boolean \| undefined |          | If true, resends email if invitation already exists |

</details>

```ts
const { data, error } = await authClient.organization.inviteMember({
  email: 'new-user@example.com',
  role: 'member',
  resend: true,
});
```

### Accept invitation

Accepts an invitation using the invitation ID.

<details>
<summary>View parameters</summary>

| Parameter             | Type   | Required | Notes                           |
| :-------------------- | :----- | :------: | :------------------------------ |
| <tt>invitationId</tt> | string |    ✓     | The ID from the invitation link |

</details>

```ts
const { data, error } = await authClient.organization.acceptInvitation({
  invitationId: 'invitation-id',
});
```

### Reject invitation

Declines an invitation that the user has received and chooses not to accept.

<details>
<summary>View parameters</summary>

| Parameter             | Type   | Required | Notes                              |
| :-------------------- | :----- | :------: | :--------------------------------- |
| <tt>invitationId</tt> | string |    ✓     | The ID of the invitation to reject |

</details>

```ts
const { data, error } = await authClient.organization.rejectInvitation({
  invitationId: 'invitation-id',
});
```

### Cancel invitation

Cancel a pending invitation that has been sent to a user.

<details>
<summary>View parameters</summary>

| Parameter             | Type   | Required | Notes                              |
| :-------------------- | :----- | :------: | :--------------------------------- |
| <tt>invitationId</tt> | string |    ✓     | The ID of the invitation to cancel |

</details>

```ts
const { data, error } = await authClient.organization.cancelInvitation({
  invitationId: 'invitation-id',
});
```

### Get invitation

Retrieves details of a specific invitation.

<details>
<summary>View parameters</summary>

| Parameter         | Type   | Required | Notes                                |
| :---------------- | :----- | :------: | :----------------------------------- |
| <tt>query.id</tt> | string |    ✓     | The ID of the invitation to retrieve |

</details>

```ts
const { data, error } = await authClient.organization.getInvitation({
  query: {
    id: 'invitation-id',
  },
});
```

### List invitations

Lists all pending invitations for an organization.

<details>
<summary>View parameters</summary>

| Parameter                     | Type                | Required | Notes                               |
| :---------------------------- | :------------------ | :------: | :---------------------------------- |
| <tt>query.organizationId</tt> | string \| undefined |          | Defaults to the active organization |

</details>

```ts
const { data, error } = await authClient.organization.listInvitations({
  query: {
    organizationId: 'org-id',
  },
});
```

### List user invitations

Lists all invitations received by the current user.

<details>
<summary>View parameters</summary>

This method does not take any parameters.

</details>

```ts
const { data, error } = await authClient.organization.listUserInvitations();
```

## Members

Manage users within the organization.

### List members

Lists members with support for pagination, sorting, and filtering.

<details>
<summary>View parameters</summary>

| Parameter                     | Type                                    | Required | Notes                                       |
| :---------------------------- | :-------------------------------------- | :------: | :------------------------------------------ |
| <tt>query.organizationId</tt> | string \| undefined                     |          | Defaults to the active organization         |
| <tt>query.limit</tt>          | number \| undefined                     |          | Items per page (default: 100)               |
| <tt>query.offset</tt>         | number \| undefined                     |          | Items to skip                               |
| <tt>query.sortBy</tt>         | string \| undefined                     |          | Field to sort by (for example, `createdAt`) |
| <tt>query.sortDirection</tt>  | "asc" \| "desc" \| undefined            |          | Sort direction                              |
| <tt>query.filterField</tt>    | string \| undefined                     |          | Field to filter by                          |
| <tt>query.filterOperator</tt> | "eq" \| "ne" \| "gt" \| "contains" etc. |          | Operator for filtering                      |
| <tt>query.filterValue</tt>    | string \| undefined                     |          | Value to filter for                         |

</details>

```ts
const { data, error } = await authClient.organization.listMembers({
  query: {
    limit: 20,
    offset: 0,
    sortBy: 'createdAt',
    sortDirection: 'desc',
    filterField: 'role',
    filterOperator: 'eq',
    filterValue: 'admin',
  },
});
```

### Update member role

Updates a member's role.

<details>
<summary>View parameters</summary>

| Parameter               | Type                | Required | Notes                                              |
| :---------------------- | :------------------ | :------: | :------------------------------------------------- |
| <tt>memberId</tt>       | string              |    ✓     | The ID of the member to update                     |
| <tt>role</tt>           | string\| string[]   |    ✓     | New role(s) to assign (`owner`, `admin`, `member`) |
| <tt>organizationId</tt> | string \| undefined |          | Defaults to active organization                    |

</details>

```ts
const { data, error } = await authClient.organization.updateMemberRole({
  memberId: 'member-id',
  role: 'admin',
});
```

### Remove member

Removes a member from the organization.

<details>
<summary>View parameters</summary>

| Parameter                | Type                | Required | Notes                           |
| :----------------------- | :------------------ | :------: | :------------------------------ |
| <tt>memberIdOrEmail</tt> | string              |    ✓     | Member ID or Email address      |
| <tt>organizationId</tt>  | string \| undefined |          | Defaults to active organization |

</details>

```ts
const { data, error } = await authClient.organization.removeMember({
  memberIdOrEmail: 'member-id-or-email',
});
```

### Get active member

Gets the current user's membership details for the active organization.

<details>
<summary>View parameters</summary>

This method does not take any parameters.

</details>

```ts
const { data, error } = await authClient.organization.getActiveMember();
```

### Get Active Member Role

Gets the current user's role(s) in the active organization.

<details>
<summary>View parameters</summary>

This method does not take any parameters.

</details>

```ts
const { data, error } = await authClient.organization.getActiveMemberRole();
```

### Leave organization

Removes the current user from an organization.

<details>
<summary>View parameters</summary>

| Parameter               | Type   | Required | Notes                               |
| :---------------------- | :----- | :------: | :---------------------------------- |
| <tt>organizationId</tt> | string |    ✓     | The ID of the organization to leave |

</details>

```ts
const { data, error } = await authClient.organization.leave({
  organizationId: 'org-id',
});
```

## Access Control

The Organization plugin includes a Role-Based Access Control (RBAC) system.

| Role       | Permissions                                                                                                                                                    |
| :--------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Owner**  | Full control. Can delete the organization and manage all roles. The user who creates the organization gets this role, unless the creator role is set to Admin. |
| **Admin**  | Can invite members, update roles, and manage organization settings. Cannot delete the organization.                                                            |
| **Member** | Read-only access to organization data. Cannot manage other members.                                                                                            |

You can check permissions on the client side using `checkRolePermission`:

```ts
const canDelete = authClient.organization.checkRolePermission({
  permissions: {
    organization: ['delete'],
  },
  role: 'admin', // returns false, admins cannot delete orgs
});
// console.log(canDelete); // false
```

## Limitations

Because Managed Better Auth is a managed service, some Better Auth features are not currently supported:

- **Teams:** The Teams sub-feature is not currently enabled.
- **Hooks:** Server-side hooks (for example, `beforeCreateOrganization`) are not supported.
- **Custom Permissions:** You cannot currently define custom roles or modify default permissions.
- **Dynamic Access Control:** Dynamic creation of roles via API is not enabled.

Check the [Managed Better Auth roadmap](/docs/auth/roadmap) for updates on these features.

<NeedHelp/>
