---
title: Spending limits
subtitle: Set a monthly spending limit for your organization, get alerts as you approach it, and optionally suspend services when you reach it
summary: >-
  A spending limit is a monthly dollar amount for your Neon organization. Neon
  emails organization admins at 80% and 100% of the limit. With suspension on,
  Neon also suspends Postgres compute, Neon Functions, and Object Storage access
  when current-invoice usage reaches the limit, and restores them when you raise
  or disable the limit. Available on the Launch and Scale plans. Manage limits in the Neon
  Console, with the Neon CLI, or with the Management API.
redirectFrom:
  - /docs/introduction/spending-limit
  - /docs/introduction/spending-notifications
enableTableOfContents: true
updatedOn: '2026-12-18T17:07:55.038Z'
---

<InfoBlock>
<DocsList title="What you will learn:">
<p>How spending limits, notifications, and suspension work</p>
<p>How Neon counts spending toward the limit</p>
<p>What's suspended when you reach the limit, and how to restore it</p>
<p>How to manage a limit in the Console, CLI, or Management API</p>
</DocsList>

<DocsList title="Related topics" theme="docs">
<a href="/docs/introduction/manage-billing">Manage billing</a>
<a href="/docs/introduction/monitor-usage">Monitor billing and usage</a>
<a href="/docs/introduction/cost-optimization">Cost optimization</a>
<a href="/docs/guides/consumption-limits">Consumption limits</a>
</DocsList>
</InfoBlock>

## About spending limits

A spending limit is a monthly dollar amount for your organization. It applies to the organization's total Neon usage across all projects. Each limit runs in one of two modes:

| Mode               | What happens as spending grows                                                                                                                                                                  |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Notifications only | Organization admins get emails at 80% and 100% of the limit. Projects keep running and charges keep accruing.                                                                                   |
| Suspend services   | Admins get the same emails. When usage reaches the limit, Neon also [suspends services](#what-happens-when-you-reach-the-limit) until you raise or disable the limit, or the next month begins. |

When you create a new limit, suspension is on by default. To get emails without suspension, turn suspension off when you set the limit. Limits created before suspension was available stay notification-only until an admin turns suspension on.

<Admonition type="warning" title="Suspension takes your apps offline">
When services are suspended, your databases, Functions, and Object Storage stop serving requests until you raise the limit or the month resets. Suspension is recommended for development and test organizations. For production, turn suspension off and use notifications only. See [Getting ready for production](/docs/get-started/production-checklist#use-spending-limits-for-notifications-only-in-production).
</Admonition>

Spending limits are available on the Launch and Scale plans. Only organization admins can set, change, or remove a limit. Other members can view it. If you belong to more than one organization, set a limit for each one.

<Admonition type="important" title="A spending limit doesn't guarantee a maximum bill">
Neon checks usage periodically, and it can take 1 to 2 hours to detect that you've reached the limit. Emails and suspension can arrive after your spending has already passed the limit. Storage charges also continue while services are suspended. To allow for both, set your limit below the most you're willing to spend.
</Admonition>

## How Neon counts spending

Neon compares the limit with the latest observed usage on your organization's current invoice:

- The limit is monthly, based on the calendar month in UTC. It isn't a rolling 30-day window, and it doesn't depend on when you set the limit.
- Usage counted toward the limit resets at midnight UTC on the first day of each month. Services suspended in the previous month then recover in the background, as described in [Restore services](#restore-services).
- Only the current invoice counts. If you change plans during the month and a new invoice starts, usage on the earlier invoice is still billed but no longer counts toward the limit. Your total bill for that month can be higher than the limit.

## Notifications

In both modes, Neon emails organization admins when usage reaches 80% and 100% of the limit. When suspension is on, the emails also say which services will be suspended. Each email links to the spending limit settings on the **Billing** page. The emails come from Neon Alerts (`alerts@email.neon.tech`).

Neon checks the latest observed usage about every 15 minutes and sends the email for the level it has reached. Usage can take 1 to 2 hours to appear, so an email can arrive after your spending has passed a threshold. If usage goes past the limit between checks, you get the 100% email without the 80% one. With suspension on, the 100% email is also your suspension notice: Neon doesn't send a separate email when services are suspended.

While usage stays above a threshold, Neon sends a repeat email about every 5 days until you raise the limit or the month resets. The Neon Console also shows a banner when usage is approaching or has reached the limit.

## What happens when you reach the limit

With notifications only, nothing stops. Admins get the 100% email, and your projects keep running.

With suspension on, Neon starts suspending services once it detects that usage on the current invoice has reached the limit:

| Service             | When the limit is reached                                                                                                                                                                                 |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Postgres compute    | All computes are suspended, and you can't create new ones. You can't connect to, read from, or write to your databases.                                                                                   |
| Snapshots           | You can't create or restore snapshots.                                                                                                                                                                    |
| Neon Functions      | Running functions stop, including open streams and WebSocket connections. You can't deploy or invoke functions. Scheduled triggers that come due during the suspension are discarded and don't run later. |
| Object Storage      | Reads, writes, and deletes are blocked.                                                                                                                                                                   |
| AI Gateway          | Not affected. AI Gateway uses your [prepaid credit balance](/docs/ai-gateway/prepaid-credits) as its own limit.                                                                                           |
| Metrics/logs export | Not affected. Exports continue for any telemetry that's still produced.                                                                                                                                   |

You can still create a branch without a compute while services are suspended. A request that also creates a compute is blocked, so you can't connect to a new branch until services are restored.

Suspension doesn't delete anything. Your databases, branches, snapshots, and stored objects stay in place, and storage charges continue to accrue while they're stored. You can't delete data while services are suspended, so to delete data and reduce storage charges, raise or disable the limit first.

You can always reach the **Billing** page and the spending limit settings while services are suspended.

### Errors while services are suspended

Most requests that are blocked by the spending limit fail with an error that names the limit as the cause, so you can tell it apart from a compute or network failure. Don't retry these requests until you've raised or disabled the limit.

| Where                                  | Error                                                                                                    |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Neon API, CLI, and MCP Server          | HTTP `403` with error code `SPENDING_LIMIT_EXCEEDED`                                                     |
| Postgres connections                   | SQLSTATE `57P03` (`cannot_connect_now`), with `SPENDING_LIMIT_EXCEEDED` in the error detail              |
| SQL over HTTP (Neon serverless driver) | HTTP `403` with `SPENDING_LIMIT_EXCEEDED`, marked as not retryable                                       |
| Data API                               | HTTP `403` with a message about the spending limit. The `code`, `details`, and `hint` fields are `null`. |
| Neon Functions                         | HTTP `403` with `SPENDING_LIMIT_EXCEEDED` when you invoke or deploy a function                           |
| Object Storage (S3 API)                | HTTP `403` with the S3 error code `SPENDING_LIMIT_EXCEEDED`                                              |

Object Storage `HEAD` requests, such as the `HeadObject` call `aws s3 cp` makes before a download, return a plain `403 Forbidden`, because a `HEAD` response has no body to carry the code.

Some computes return their usual connection error instead of the spending limit code. If connections fail and your organization has a spending limit with suspension on, check the limit's status on the **Billing** page.

The [SQL Editor](/docs/get-started/query-with-neon-sql-editor) recognizes the spending limit error and stops trying to start the compute.

## Restore services

To restore suspended services, do one of the following:

- Raise the limit above your current usage.
- Turn suspension off. Notifications stay on at the same amount.
- Remove the limit.

Neon starts lifting the restrictions as soon as you save the change, without waiting for the next usage check. Recovery takes a short time to reach every service. At the start of a new month, restrictions lift automatically, which can take up to about 15 minutes.

Lifting the restrictions doesn't restart anything. Computes start the next time you connect, and functions run on their next invocation.

Raising or disabling the limit only lifts restrictions caused by the spending limit. If a project is also suspended for another reason, such as a [consumption limit](/docs/guides/consumption-limits), that restriction stays in place.

If you lower the limit or turn suspension on while your usage is already at or above the new amount, Neon saves the change and warns you that services will be suspended.

## Plan changes and removed limits

- If your organization moves to the Free plan, Neon turns suspension off and lifts any spending limit restrictions. Suspension stays off if you move back to a paid plan, until an admin turns it on again.
- If you remove a limit and set a new one later, the new limit suspends services by default, like any new limit.

## Manage a spending limit in the Console

To set a limit:

1. In the [Neon Console](https://console.neon.tech), select your organization from the profile menu.
1. Select **Billing**.
1. On the **Spending limit** card, select **Set spending limit**.
1. In the **Enable spending limit** dialog, enter a **Monthly limit** in US dollars.
1. Under **When limit is reached**, select **Suspend projects** or **Only send email alerts**.

   ![Enable spending limit dialog with a monthly limit and the choice between Suspend projects and Only send email alerts](/docs/introduction/spending-limit-enable-dialog.png)

1. Select **Enable**.

The card shows the configured limit, your current-invoice usage with markers at 80% and 100%, and the limit's status. While Neon applies a change, the card shows that suspension or recovery is pending. When services are suspended, the card and a banner across the Console say your projects are suspended.

To change a limit, select **Edit** on the card. If the limit has been reached, the button is **Raise limit**. You can change the amount, or switch between **Suspend projects** and **Only send email alerts**. The dialog warns you before saving if the change will suspend or restore services.

To remove the limit and its email alerts, select **Disable** on the card and confirm. To keep the alerts and stop suspending services, edit the limit and select **Only send email alerts** instead.

## Manage a spending limit with the Neon CLI

The [`neon orgs spending-limit`](/docs/cli/orgs#spending-limit) commands take amounts in US dollars, with up to two decimal places:

```bash
# View the limit, current usage, and status
neon orgs spending-limit get --org-id <org_id>

# Set a $500 limit (new limits suspend services by default)
neon orgs spending-limit set --amount 500 --org-id <org_id>

# Set a notifications-only limit
neon orgs spending-limit set --amount 500 --suspend-on-limit=false --org-id <org_id>

# Turn suspension off and keep notifications
neon orgs spending-limit disable --org-id <org_id>

# Remove the limit and notifications
neon orgs spending-limit delete --org-id <org_id>
```

If you change the amount without `--suspend-on-limit`, the limit keeps its current suspension setting.

The [Neon MCP Server](/docs/ai/neon-mcp-server) has matching tools: `get_organization_spending_limit`, `set_organization_spending_limit`, `disable_organization_spending_limit`, and `delete_organization_spending_limit`.

## Manage a spending limit with the Neon API

Manage the limit at `https://console.neon.tech/api/v2/organizations/{org_id}/billing/spending_limit`. Replace `{org_id}` with your organization ID (see [Finding your org_id](/docs/manage/orgs-api#finding-your-orgid)), and authenticate with a [personal API key](/docs/manage/api-keys#create-a-personal-api-key) or another credential allowed for the Management API.

| Action                                  | Method                                                                                                     | Who can use it                        |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| View the limit, usage, and status       | [`GET .../spending_limit`](/docs/reference/api/organizations/get-organization-spending-limit)              | Organization members with read access |
| Set or change the limit                 | [`PUT .../spending_limit`](/docs/reference/api/organizations/set-organization-spending-limit)              | Organization admins                   |
| Turn suspension off, keep notifications | [`POST .../spending_limit/disable`](/docs/reference/api/organizations/disable-organization-spending-limit) | Organization admins                   |
| Remove the limit and notifications      | [`DELETE .../spending_limit`](/docs/reference/api/organizations/delete-organization-spending-limit)        | Organization admins                   |

The `PUT` request body takes:

- `spending_limit_cents` (required): the monthly limit in cents, as a positive integer. For example, $100.00 is `10000`. To remove the limit, use `DELETE` instead.
- `spending_limit_enabled` (optional): `true` to suspend services at the limit, or `false` for notifications only. If you leave it out, a new limit suspends services by default and an existing limit keeps its current setting.

This example sets a $100 limit with suspension on:

```bash
curl -X PUT "https://console.neon.tech/api/v2/organizations/$ORG_ID/billing/spending_limit" \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"spending_limit_cents": 10000, "spending_limit_enabled": true}'
```

`GET`, `PUT`, and `POST .../disable` return the current configuration and status:

| Field                    | Description                                                                                                                                                                                                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `spending_limit_cents`   | The monthly limit in cents, or `null` when no limit is set.                                                                                                                                                                                                                                      |
| `spending_limit_enabled` | Whether services are suspended at the limit.                                                                                                                                                                                                                                                     |
| `current_usage_cents`    | The latest observed usage on the current invoice, or `null` before Neon has observed it.                                                                                                                                                                                                         |
| `usage_observed_at`      | When Neon last observed current-invoice usage.                                                                                                                                                                                                                                                   |
| `status`                 | `off` when suspension is off, including notifications-only limits. `pending` while Neon waits for current-invoice usage. `active` below 80% of the limit. `approaching` from 80% up to the limit. `reached` when usage has reached the limit, or while an earlier restriction is still in place. |
| `enforcement_status`     | `pending` while suspension or recovery is being applied. `applied` when suspension is on and every service has accepted the current decision, whether that decision blocks or allows access. `off` when suspension is off and any earlier restriction has been cleared.                          |
| `period_ends_at`         | The start of the next UTC calendar month, when usage resets. Recovery of suspended services follows in the background.                                                                                                                                                                           |
| `monitoring_delay`       | The expected delay in detecting usage, currently 1 to 2 hours.                                                                                                                                                                                                                                   |
| `warning`                | Present when you save a limit that's already at or below your current usage.                                                                                                                                                                                                                     |

Changes are saved right away, and suspension or recovery is applied in the background. Call `GET` to check `enforcement_status`:

- With suspension on, wait for `applied`. It means every service has accepted the current decision, which can be slightly before every running workload has stopped or resumed.
- After you turn suspension off with `POST .../disable` or remove the limit with `DELETE`, wait for `off`. That's the completed state for a cleared restriction; `applied` doesn't appear.

See the linked API reference pages for response codes, schemas, and **Try it** examples.

## Spending limits and consumption limits

Spending limits apply to your organization's total dollar spend. [Consumption limits](/docs/guides/consumption-limits) are set per project with the Neon API and suspend a project's computes when it reaches a compute, storage, or data transfer quota. They're designed for platforms that resell Neon and need per-customer quotas. You can use both.

<NeedHelp/>
