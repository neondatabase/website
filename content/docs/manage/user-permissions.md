---
title: User permissions
subtitle: How organization roles and per-project permissions work in Neon
summary: >-
  Neon access has two layers. Organization roles (Admin, Editor, Viewer,
  Collaborator) set a baseline across every project, and per-project permissions
  (Viewer, Editor, Admin) grant extra access on individual projects. The
  two layers are additive, so a permission can only raise a user's access on a
  project, never lower it.
enableTableOfContents: true
redirectFrom:
  - /docs/manage/user-permissions-preview
updatedOn: '2026-12-23T13:36:18.169Z'
---

In Neon, access works in two layers. Your **organization role** sets a baseline level of access across every project in the org, and **per-project permissions** grant additional access on individual projects. This page explains how the two layers combine and what each role and permission lets you do.

This page is mainly for organization Admins, who decide who can see and change projects.

For an overview of organizations, see the [Organizations](/docs/manage/organizations) page.

<Admonition type="note" title="Availability">
New organizations use the permissions model described here. Existing organizations continue to use the [legacy permissions](#legacy-permissions) model until they're migrated, and their access is preserved when that happens. Organizations managed through the [Vercel-managed integration](/docs/guides/vercel-managed-integration) also continue to use the legacy model.
</Admonition>

## How permissions work

Your organization role and any per-project permissions combine, and they're **additive**: your effective access on a project is the higher of the two. A per-project permission can only raise your access, never lower it. (Restricting access on a single project isn't supported yet. See [Notes and limitations](#notes-and-limitations).)

Access is **closed by default** for Collaborators. Without an explicit per-project grant, a project doesn't appear in a Collaborator's list at all, and Neon responds as though it doesn't exist.

### Common setups

These examples show how an organization role and per-project grants combine:

| Person         | Organization role | Per-project grant        | Effective access                                          |
| -------------- | ----------------- | ------------------------ | --------------------------------------------------------- |
| Team lead      | Admin             | None                     | Full control of the organization and every project        |
| Staff engineer | Editor            | None                     | Edit every project, but can't delete or transfer them out |
| Designer       | Viewer            | Editor on one project    | Read-only across the org, plus full edit on that project  |
| Contractor     | Collaborator      | Editor on their projects | Access to only the granted projects, nothing else         |
| Support        | Collaborator      | Viewer (temporary)       | Read-only on a single project, removed when done          |

A couple of behaviors are worth calling out:

- **Viewers can still create their own projects.** The read-only limit applies to projects a Viewer didn't create. Any organization member except a Collaborator can create a project, and whoever creates a project becomes **Admin** on it. They keep that access if their organization role changes later, so to reduce it, grant them a lower permission on the project explicitly.
- **Deleting a project takes Admin access on that project**, not the Admin organization role. Anyone granted **Admin** on a project, along with any organization Admin, can delete it after typing the project name to confirm.

## Assign project access

Access comes down to two things: a person's organization role sets their baseline everywhere, and per-project permissions add to it where they need more.

<Steps>

## Set the organization role

Start with the organization role, which sets a person's baseline access across every project. On the organization's **People** page, select **Invite member** to add someone with a role, or open the more options menu (⋮) next to an existing member and choose **Edit member** to change it. Match the role to how much of the organization they should see; for what each role grants, see [Organization roles](#organization-roles).

## Grant per-project permissions

To give someone more than their baseline on a specific project, open that project's **Settings** → **Project permissions**, select **Grant permission**, choose a level (**Viewer**, **Editor**, or **Admin**), and pick one or more members. A grant only ever raises access: a person's effective permission is the higher of their organization role and the grant. For what each level allows, see [Per-project permissions](#per-project-permissions).

![Granting a per-project permission in the Neon Console](/docs/manage/user-permissions/grant-permission.png)

## Review who has access

The same **Project permissions** page lists everyone who can reach the project, with an [Inherited or explicit](#inherited-and-explicit-access) tag on each. Change or revoke an explicit grant from the more options menu (⋮) next to a person's name.

</Steps>

## Organization roles

Every member of an organization has one of four roles. Each role sets a baseline level of access on every project in the organization:

| Role         | What it can do                                                                                 | Default project access |
| ------------ | ---------------------------------------------------------------------------------------------- | ---------------------- |
| Admin        | Full control of the organization and all projects, including billing, members, and settings    | Admin                  |
| Editor       | Everything except deleting projects or transferring them out of the organization               | Editor                 |
| Viewer       | Read-only access to organization and project metadata. Can't see connection strings or run SQL | Viewer                 |
| Collaborator | No default access. Sees only projects they're explicitly granted                               | None                   |

The following table shows what each role can do at the organization level:

| Action                                         | Admin | Editor | Viewer | Collaborator |
| ---------------------------------------------- | :---: | :----: | :----: | :----------: |
| Manage organization members and roles          |  ✅   |   ❌   |   ❌   |      ❌      |
| Manage organization billing                    |  ✅   |   ❌   |   ❌   |      ❌      |
| Rename or delete the organization              |  ✅   |   ❌   |   ❌   |      ❌      |
| Transfer a project into the org                |  ✅   |   ✅   |   ✅   |      ❌      |
| Transfer a project out of the org              |  ✅   |   ❌   |   ❌   |      ❌      |
| Create organization or project-scoped API keys |  ✅   |   ❌   |   ❌   |      ❌      |
| See all organization projects                  |  ✅   |   ✅   |   ✅   |      ❌      |
| Create projects                                |  ✅   |   ✅   |   ✅   |      ❌      |

Personal API keys are available to any member and are scoped to that member's own access. Only Admins can create organization or project-scoped API keys. See [Manage API keys](/docs/manage/api-keys).

## Per-project permissions

A per-project permission grants access on a single project, on top of a person's organization role. There are three levels, the same **Viewer**, **Editor**, and **Admin** levels an organization role grants by default:

- **Viewer**: Read-only project access.
- **Editor**: Connect, query, and edit project resources.
- **Admin**: Manage access, settings, and the project lifecycle.

To grant one, see [Assign project access](#assign-project-access). The following table shows what each level allows:

| Action                                                                                    | Viewer | Editor | Admin |
| ----------------------------------------------------------------------------------------- | :----: | :----: | :---: |
| See the project and read its metadata, branches, endpoints, databases, and Postgres roles |   ✅   |   ✅   |  ✅   |
| List snapshots and view the snapshot schedule                                             |   ✅   |   ✅   |  ✅   |
| Get connection strings and run SQL in the SQL Editor                                      |   ❌   |   ✅   |  ✅   |
| Create, edit, or delete branches, endpoints, databases, and Postgres roles                |   ❌   |   ✅   |  ✅   |
| Create, restore, delete, or reschedule snapshots                                          |   ❌   |   ✅   |  ✅   |
| Configure integrations (GitHub, Vercel)                                                   |   ❌   |   ✅   |  ✅   |
| Change project settings, except [network access](#network-access-settings)                |   ❌   |   ✅   |  ✅   |
| List Object Storage buckets, objects, and credentials                                     |   ✅   |   ✅   |  ✅   |
| Download objects and create presigned download URLs                                       |   ❌   |   ✅   |  ✅   |
| Upload or delete objects, create private buckets, and delete buckets                      |   ❌   |   ✅   |  ✅   |
| Create, reveal, rotate, or revoke Object Storage and AI Gateway credentials               |   ❌   |   ✅   |  ✅   |
| Deploy, update, or delete Neon Functions and their triggers                               |   ❌   |   ✅   |  ✅   |
| Enable, disable, or rotate [Realtime](/docs/realtime/overview), and copy its secret       |   ❌   |   ✅   |  ✅   |
| Create a public (`public_read`) Object Storage bucket                                     |   ❌   |   ❌   |  ✅   |
| Register or delete a Neon Functions custom domain                                         |   ❌   |   ❌   |  ✅   |
| Manage who can access the project                                                         |   ❌   |   ❌   |  ✅   |
| Delete the project                                                                        |   ❌   |   ❌   |  ✅   |

As a rule, Viewers can see a project's resources, Editors can change them, and Admins manage access and the project itself.

Making a bucket public or serving a function on a custom domain exposes project data under a public address, so these actions need Admin.

The Object Storage, AI Gateway, Functions, and Realtime rules above apply to people: Console sessions, personal API keys, and OAuth apps acting for a user. Organization API keys, including project-scoped keys, keep the write access they already have and aren't subject to the Admin checks. A legacy shared-project collaborator can still download objects, but sharing never grants Admin and doesn't allow Realtime changes. Three of these denials return `403` with an error code: `OBJECT_DOWNLOAD_ACCESS_DENIED`, `PUBLIC_BUCKET_ADMIN_REQUIRED`, and `CUSTOM_DOMAIN_ADMIN_REQUIRED`. Other permission denials return `404`, the same as for a project you can't access.

A credential that someone already copied keeps working after they lose access, until it expires or is rotated or revoked. To limit that window, set `expires_at` when you create a credential. A presigned URL also keeps working until it expires, for up to 7 days. See [Object Storage authentication](/docs/storage/authentication#creating-a-credential).

Per-project permission support for Managed Better Auth is still being added.

### Network access settings (#network-access-settings)

On a project that belongs to an organization, only an organization Admin can change the [IP allowlist](/docs/introduction/ip-allow) or block public internet or [VPC](/docs/guides/neon-private-networking) connections. A per-project grant isn't enough, even at the Admin level. In the API, these are the `allowed_ips`, `block_public_connections`, and `block_vpc_connections` fields in `project.settings`.

To change these settings, use one of these credentials:

- A Console session or personal API key for an organization Admin
- An OAuth app acting for an organization Admin, with project write access
- An organization API key that isn't project-scoped

A project-scoped API key can't change these settings. When the caller isn't allowed, Neon rejects the whole project update with `404 Not Found`, even if the network values are unchanged. To update other settings, leave these fields out of the request.

### Inherited and explicit access (#inherited-and-explicit-access)

On a project's **Project permissions** page, access shows up in one of two ways:

- **Inherited**: Access comes from the user's organization role, not from a grant on this project. Organization Admins always appear as **Admin** with an **Inherited** tag, because they can manage every project.
- **Explicit**: The user was granted a permission directly on this project.

When a user has both an organization-role default and an explicit grant, the higher of the two applies.

## Manage project access with the API

You can manage project access programmatically with the [Neon API](/docs/reference/api). These calls need a user-backed credential: a [personal API key](/docs/manage/api-keys) or OAuth token for an organization member with Admin access to the project. Organization API keys get a `404` response with the message `Project permissions can only be managed by user-backed requests`. Send roles in requests as lowercase values (`viewer`, `editor`, `admin`). In responses, `org_role` and `project_role` are lowercase, and the permission fields (`org_default_project_permission`, `explicit_project_permission`, `effective_project_permission`) are uppercase (`VIEWER`, `EDITOR`, `ADMIN`). Response fields vary by endpoint; get a member's `member_id` from the [List project members](#list-project-members) response.

The Neon CLI doesn't have a dedicated command for these operations yet. You can call the same routes with the [`neon api`](/docs/cli/api) passthrough command, for example `neon api /projects/{project_id}/members/{member_id}/role -X PUT -F role=editor`.

### List project members

Lists the organization members who have access to a project, with each member's organization role, their explicit project role (if any), and their effective permission.

```bash shouldWrap
curl --request GET \
     --url 'https://console.neon.tech/api/v2/projects/{project_id}/members' \
     --header 'accept: application/json' \
     --header "authorization: Bearer $PERSONAL_API_KEY" | jq
```

Example response:

```json
{
  "project_members": [
    {
      "member_id": "abc123de-4567-8fab-9012-3cdef4567890",
      "user_id": "def456gh-7890-1abc-2def-3ghi4567890j",
      "email": "alex@example.com",
      "org_role": "admin",
      "project_role": "admin",
      "org_default_project_permission": "ADMIN",
      "effective_project_permission": "ADMIN",
      "grant_source": "org_role_default"
    }
  ]
}
```

### Set a member's project role

Grants or updates an organization member's role on a project. Send `viewer`, `editor`, or `admin` in the request body.

```bash shouldWrap
curl --request PUT \
     --url 'https://console.neon.tech/api/v2/projects/{project_id}/members/{member_id}/role' \
     --header 'accept: application/json' \
     --header "authorization: Bearer $PERSONAL_API_KEY" \
     --header 'content-type: application/json' \
     --data '{"role": "editor"}' | jq
```

Example response:

```json
{
  "project_id": "example-project-12345678",
  "member_id": "abc123de-4567-8fab-9012-3cdef4567890",
  "user_id": "def456gh-7890-1abc-2def-3ghi4567890j",
  "email": "sam@example.com",
  "org_role": "collaborator",
  "project_role": "editor",
  "explicit_project_permission": "EDITOR",
  "effective_project_permission": "EDITOR"
}
```

### Remove a member's project role

Removes a member's explicit role on a project. Their organization role's default access still applies. On success, returns the member's updated access.

```bash shouldWrap
curl --request DELETE \
     --url 'https://console.neon.tech/api/v2/projects/{project_id}/members/{member_id}/role' \
     --header 'accept: application/json' \
     --header "authorization: Bearer $PERSONAL_API_KEY"
```

The response from the set and remove calls can include two rotation hints:

- `credential_rotation_recommended` is `true` when the change drops the member from Editor or Admin access to Viewer or no access. Database credentials may need rotation.
- `org_api_key_rotation_recommended` is `true` when the change removes Admin access and the member created project-scoped API keys for this project. Those keys may need rotation.

## Legacy permissions

The model on this page is rolling out to organizations gradually. Until it reaches your organization, you'll see the legacy model: three roles (**Admin**, **Member**, and **Collaborator**), where Members share one access level across every project and access is granted per project through project sharing.

When the new model reaches your organization, everyone keeps the access they have today. No action is required. The legacy roles map as follows:

| Legacy                | New                                                                 |
| --------------------- | ------------------------------------------------------------------- |
| **Admin**             | **Admin** (unchanged)                                               |
| **Member**            | **Editor**, with the same access under a new name                   |
| Project creator       | **Admin** on the projects they created                              |
| Shared-project access | **Editor** on the projects they were shared, so access is preserved |

The new **Collaborator** organization role is not the same as the legacy project-sharing collaborator, even though they share a name:

|                  | Legacy model                                                            | New model                                                                              |
| ---------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **Collaborator** | An external user invited to individual projects through project sharing | An organization role that starts with no access, then receives per-project permissions |

Project sharing is being deprecated and will be removed in a future release. For new access, use the **Collaborator** role plus per-project permissions instead.

## Notes and limitations (#notes-and-limitations)

- **Access can only be added, not restricted**: Per-project permissions raise a user's access above their organization-role baseline; they can't reduce it. There's currently no way to block an Editor from a single project; they keep their baseline access on all projects in the organization.
- **Feedback**: The permissions system may not meet every need for granular control. Share your feedback via the [Feedback](https://console.neon.tech/app/projects?modal=feedback) form or our [Discord feedback channel](https://discord.com/channels/1176467419317940276/1176788564890112042).
- <a id="email-notifications" aria-hidden="true"></a>**Email notifications**: For **organization-owned** projects, Neon sends **approaching maximum storage** notification emails to **organization Admins** only, not to other members. Admins are responsible for billing and plan limits at the organization level, which aligns with who can [manage organization billing](/docs/manage/user-permissions#organization-roles).

<NeedHelp/>
