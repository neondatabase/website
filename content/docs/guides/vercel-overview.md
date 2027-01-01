---
title: Integrating Neon with Vercel
subtitle: Choose the right connection path
summary: >-
  Decision guide for the Neon-Vercel integrations, covering three connection paths:
  Vercel-Managed (new users, billing through Vercel), Neon-Managed (existing
  Neon account, billing through Neon), and Manual (custom CI/CD via env vars).
  Both managed integrations create Postgres database branches for Vercel
  preview deployments and support Managed Better Auth (the Vercel-Managed integration also supports Realtime); they differ in branch cleanup
  timing, where Vercel-Managed follows deployment retention policy and
  Neon-Managed triggers on Git branch deletion. Choose this page to select the
  right integration before following the path-specific setup guide.
redirectFrom:
  - /docs/guides/vercel-postgres
  - /docs/guides/vercel
  - /docs/guides/vercel-postgres-transition-guide
enableTableOfContents: true
updatedOn: '2026-12-17T22:53:59.170Z'
---

## Overview

This page helps you choose a Neon-Vercel integration for your project. If you're starting fresh or already have a Neon setup, use the steps below to pick a path.

<Admonition type="tip" title="Quick decision guide">
Choose the **Vercel-Managed Integration** if you're new to Neon and want unified billing through Vercel.
Choose the **Neon-Managed Integration** if you already have a Neon account or prefer to manage billing directly with Neon.
Set up Neon with the Neon CLI (for example, `neon init`) or a coding agent? Then you already have a Neon account and project. Use the **Neon-Managed Integration** if your Vercel project is connected to GitHub, GitLab, or Bitbucket. If it isn't, or you deploy with the Vercel CLI only, use a **[manual connection](/docs/guides/vercel-manual#connect-with-the-neon-and-vercel-clis)** instead, which sets the variables from your terminal.
</Admonition>
---

## Compare the options at a glance

| Feature / Attribute                                  | [Vercel-Managed Integration](/docs/guides/vercel-managed-integration)                                 | [Neon-Managed Integration](/docs/guides/neon-managed-vercel-integration)                                     | [Manual Connection](/docs/guides/vercel-manual) |
| :--------------------------------------------------- | :---------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------- | :---------------------------------------------- |
| **Ideal for**                                        | New users, teams wanting a single Vercel bill                                                         | Existing Neon users, direct Neon billing                                                                     | Integration not required or custom              |
| **Neon account**                                     | Created automatically via Vercel                                                                      | Pre-existing Neon account                                                                                    | Pre-existing Neon account                       |
| **Billing**                                          | Paid **through Vercel**                                                                               | Paid **through Neon**                                                                                        | Paid **through Neon**                           |
| **Setup method**                                     | Vercel Marketplace → Native Integrations → "Neon Postgres"                                            | Vercel Marketplace → Connectable Accounts → "Neon"                                                           | Manual env-vars                                 |
| **Preview Branching**                                | Yes                                                                                                   | Yes                                                                                                          | No                                              |
| **Managed Better Auth support**                      | Yes, provisioned on preview branches when enabled on production                                       | Yes, provisioned on preview branches when enabled on production                                              | Manual setup required                           |
| **[Realtime](/docs/realtime/overview) support**      | Yes (beta); turn on when creating the database; preview branches get their own                        | No                                                                                                           | Manual setup required                           |
| **[Token authentication](/docs/guides/vercel-oidc)** | Yes (beta), for new databases: short-lived Vercel tokens instead of a stored password                 | No                                                                                                           | No                                              |
| **Branch cleanup**                                   | Automatic (deployment-based)                                                                          | Automatic (Git-branch-based)                                                                                 | N/A                                             |
| **Implementation type**                              | [Native Integration](https://vercel.com/docs/integrations/install-an-integration/product-integration) | [Connectable Account](https://vercel.com/docs/integrations/install-an-integration/add-a-connectable-account) | N/A                                             |

You can use Object Storage, Functions, AI Gateway, and the Data API with a project created or connected through either integration. The Vercel-Managed Integration sets the Data API, Object Storage, and AI Gateway variables for you when those services are enabled for your branch. It also sets one `NEON_FUNCTION_<SLUG>_BASE_URL` per Function, and preview deployments get their own branch's Object Storage credentials. The Neon-Managed Integration sets Object Storage, AI Gateway, and Data API variables only if you select them in its environment variable settings. For Functions, it sets `NEON_BRANCH_ID` and `NEON_FUNCTION_HOST_SUFFIX` instead of per-Function URLs. With a manual connection, add the variables to your Vercel project yourself. To add them from a terminal, see [Object Storage](/docs/guides/vercel-manual#add-object-storage-variables) and [AI Gateway](/docs/guides/vercel-manual#add-ai-gateway-variables) in the manual connection guide.

<Admonition type="note" title="Branch cleanup timing">
Branch cleanup behavior differs between the two integrations. Vercel-Managed cleanup depends on Vercel's deployment retention policy, which can delay branch deletion by months. Neon-Managed cleanup is triggered by Git branch deletion. See [Managing Vercel preview branch cleanup](/docs/guides/vercel-branch-cleanup) for details, workarounds, and recommendations.
</Admonition>

<Admonition type="tip" title="Put Neon in the same region as your Vercel Functions">
Every query travels between your Vercel Function and your Neon compute, so keep them in the same region. Vercel runs functions in Washington, D.C. (`iad1`, AWS `us-east-1`) by default, which matches the Neon region `aws-us-east-1`. If you change your functions' region in Vercel, create your Neon project in the matching AWS region.
</Admonition>

---

## Choose your integration path

<Admonition type="important" title="Do you need custom CI/CD control?">
**If you want to build preview branching into your own CI/CD pipelines (for example, via GitHub Actions)**, use a **[manual connection](/docs/guides/vercel-manual)** instead of the automated integrations below.
</Admonition>

For automated integrations, follow this simple flow:

<Steps>

## Do you have an existing Neon account?

**Do you already have a Neon account or project you want to keep using?** This includes a project you created with the Neon CLI, for example with `neon init`.

- **Yes**, and your Vercel project is connected to GitHub, GitLab, or Bitbucket → Use **[Neon-Managed Integration](/docs/guides/neon-managed-vercel-integration)**. You connect it in the browser, from the Neon Console. To connect from a terminal instead, use a **[manual connection](/docs/guides/vercel-manual#connect-with-the-neon-and-vercel-clis)**.
- **Yes**, but you deploy with the Vercel CLI and don't connect a Git provider → Use a **[manual connection](/docs/guides/vercel-manual#connect-with-the-neon-and-vercel-clis)**. The Neon-Managed Integration needs a Git-connected Vercel project.
- **No** → Continue below

## Choose your billing preference

**Where would you like to manage billing for Neon?**

- **Through my Vercel account** → Use **[Vercel-Managed Integration](/docs/guides/vercel-managed-integration)**
- **Directly with Neon** → Use **[Neon-Managed Integration](/docs/guides/neon-managed-vercel-integration)**

</Steps>

---

## Integration options overview

<DetailIconCards>
<a href="/docs/guides/vercel-managed-integration" title="Vercel-Managed Integration" 
   description="Create and manage Neon databases directly from your Vercel dashboard. Supports preview branches." icon="vercel">Vercel-Managed Integration</a>
<a href="/docs/guides/neon-managed-vercel-integration" title="Neon-Managed Integration" 
   description="Link an existing Neon project to Vercel and keep billing in Neon. Supports preview branches." icon="neon">Neon-Managed Integration</a>
<a href="/docs/guides/vercel-manual" title="Manual Connection" 
   description="Connect your Vercel project to a Neon database manually." icon="gear">Manual Connection</a>
</DetailIconCards>

---

## Next steps

<CheckList title="Get Started Checklist">

<CheckItem title="Choose your integration type">
  Select Vercel-Managed, Neon-Managed, or Manual based on the decision flow above
</CheckItem>

<CheckItem title="Follow the setup guide">
  Click through to your chosen integration's detailed documentation
</CheckItem>

<CheckItem title="Configure preview branching">
  Set up database branching for your development workflow
</CheckItem>

<CheckItem title="Test your connection">
  Verify your database connection works in both production and preview environments
</CheckItem>

</CheckList>

<NeedHelp/>
