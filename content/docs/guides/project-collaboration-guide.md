---
title: Project collaboration
subtitle: Learn how to invite people to collaborate on your Neon project
summary: >-
  Project collaboration lets Neon project owners invite external users by email
  to access a project through the Console, API, and CLI. Invited users don't
  receive deletion rights or organization membership. Use this page when sharing
  a single project with a contractor or external contributor rather than adding
  a full organization member. Collaborator usage counts against the project
  owner's plan allowances, and all costs are billed to the owning account.
enableTableOfContents: true
redirectFrom:
  - /docs/guides/project-sharing-guide
updatedOn: '2026-12-29T11:26:29.276Z'
---

You can invite other users to collaborate with you on a Neon project. Project collaboration lets other users access and contribute to your project from all supported Neon interfaces, including the Neon Console, Neon API, and Neon CLI. Follow this guide to learn how.

<Admonition type="important">
Project sharing is being deprecated and will be removed in a future release, so switch to organization-based collaboration now: add the person to your organization as a **Collaborator**, then grant them a permission on each project they need. See [Assign project access](/docs/manage/user-permissions#assign-project-access).

Project sharing still works today, and it remains the option for organizations on the [legacy permissions](/docs/manage/user-permissions#legacy-permissions) model, including [Vercel-managed organizations](/docs/guides/vercel-managed-integration).

Note that the **Collaborator** organization role is not the same as a project-sharing collaborator, even though the names match. A Collaborator is a member of your organization who you grant per-project permissions to. A project-sharing collaborator is an external Neon account invited to a single project, as described on this page.
</Admonition>

<Admonition type="note">
Use project collaboration to work with people outside your organization. If you're working with team members, create an [Organization](/docs/manage/organizations) instead. Organization members get access to projects based on their organization role and any per-project permissions you grant them.
</Admonition>

## Set up Neon accounts

You can invite anyone outside your organization to collaborate on your Neon project. To collaborate on a project, the user must have a Neon account, which can be a Neon Free plan or a paid plan account.

1. If the user doesn't have a Neon account, ask them to sign up. Share the [sign-up instructions](/docs/get-started/signing-up) with them.
2. Request the email address the user signed up with. If the user signed up using Google or GitHub, request the email address associated with that account.

## Invite collaborators

After a user has provided you with the email address associated with their Neon account, you can invite them to your project.

<Admonition type="note">
The steps below apply to organizations on the legacy permissions model. If your organization uses the newer model, grant project access under **Settings** → **Project permissions** instead. See [Assign project access](/docs/manage/user-permissions#assign-project-access).
</Admonition>

**To invite a collaborator to your project:**

1. Navigate to the [Neon Console](https://console.neon.tech/app/projects).
2. Select the project you want to invite collaborators to.
3. In the Neon **Settings**, choose **Collaborators** from the sidebar.

   ![Invite collaborators](https://cdn.neonapi.io/public/guides/sharing_grant_access.png)

4. Click **Invite**. In the modal that pops up, enter the email address of the person you'd like to invite. You can enter multiple emails separated by commas.
5. Click **Invite** in the modal to confirm; the specified email(s) will be added to the list of **Collaborators**.
6. Review the list of collaborators to verify the user was successfully added.

The invited users will be granted access to the project, but they will not have privileges to delete the project. They can also invite other users to join the collaboration. When they log into Neon, the project will appear under the **Projects** section, listed as **Shared with me**.

An email is sent to the invited users informing them of the project invitation, including an **Open project** link for easy access.

<Admonition type="note" title="Invites not received?">
If invite emails aren't received, they may be in spam or quarantined. Recipients should check these folders and mark Neon emails as safe.
</Admonition>

## Project collaboration limits

When you invite a user to your project, they operate under _your_ project allowances so long as they're using your project. For example, a Neon Free plan user is limited to 10 branches per project, but if they are using your project, there is no such restriction. For teams working together frequently across multiple projects, [organization](/docs/manage/organizations) membership offers a better collaboration experience.

### Access for collaborators via the Neon API or CLI

Collaborators you invite to a project can access it from all supported Neon interfaces, including the Neon Console, [Neon API](/docs/reference/api), and [Neon CLI](/docs/cli).

Collaborators can use their own API key to access the project via the Neon API. See [Manage API keys](/docs/manage/api-keys) for details on generating an API key.

When using the Neon CLI, collaborators authenticate as they normally would. They can access both their own Neon projects and any projects they are collaborating on. See [Connect](/docs/cli/install#connect) in the Neon CLI install guide for authentication instructions.

## Billing for projects with collaborators

All costs associated with a project are charged to the Neon account that owns it. For example, if you invite someone to collaborate on your project, any usage incurred by that collaborator will be billed to your Neon account.
