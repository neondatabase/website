---
title: Configuring Scale to Zero for Neon computes
subtitle: Learn how to configure Neon's Scale to Zero feature
summary: >-
  Scale to Zero for Neon computes suspends idle compute instances after a
  configurable inactivity period, defaulting to 5 minutes, to eliminate costs
  when the database is unused. Use this page to enable, disable, or tune the
  suspend threshold per compute or project-wide. Disabling scale to zero
  requires a paid plan or the Agent plan, and threshold adjustment is available only on the Scale
  and Agent plans. Computes larger than 16 CU are always active and cannot scale to zero.
  When Neon acts as a logical replication publisher, a connected subscriber also
  prevents suspension.
redirectFrom:
  - /docs/guides/auto-suspend-guide
enableTableOfContents: true
updatedOn: '2026-12-29T11:26:29.276Z'
---

Neon's [Scale to Zero](/docs/introduction/scale-to-zero) feature controls whether a Neon compute transitions to an idle state due to inactivity. For example, if scale to zero is enabled, your compute will transition to an idle state after it's been inactive for 5 minutes. Neon's paid plans and the Agent plan allow you to disable scale to zero to keep your compute active. On the Scale and Agent plans, you can configure the scale to zero threshold.

<Admonition type="important">
If you disable scale to zero entirely, your compute will remain active, and you will have to manually restart your compute to pick up the latest updates to Neon's compute images. Neon releases compute image updates regularly. Not every release includes a critical fix, so restart your compute about once a week to avoid missing important updates. For how to restart a compute, see [Restart a compute](/docs/manage/computes#restart-a-compute).
</Admonition>

This guide demonstrates how to configure the scale to zero setting for a new project, for an existing project, or for an individual compute.

### Scale to zero limits

Paid plans and the Agent plan permit disabling scale to zero. On the Scale and Agent plans, you can configure the scale to zero threshold.

| Plan                          | Scale to zero after                | Can be disabled? |
| :---------------------------- | :--------------------------------- | :--------------- |
| Free plan                     | 5 minutes                          |                  |
| Launch plan                   | 5 minutes                          | &check;          |
| Scale plan                    | Configurable (1 minute to 1 week)  | &check;          |
| Agent plan, free organization | Configurable (5 minutes to 1 week) | &check;          |
| Agent plan, paid organization | Configurable (1 minute to 1 week)  | &check;          |

The Agent plan is for AI platforms that create databases for their users. It comes with two organizations: a free organization, sponsored by Neon, for your free-tier users' projects, and a paid organization for your paid users' projects. See [AI agent integration](/docs/guides/ai-agent-integration#project-limits-by-organization).

<Admonition type="note">
Scale to zero is only available for computes up to 16 CU in size. Computes larger than 16 CU stay active. If you set a suspend timeout on a larger compute through the API, the request fails unless the value is `-1`, which disables scale to zero.
</Admonition>

## Enable or disable scale to zero

To enable or disable scale to zero:

1. In the Neon Console, select your branch from the project/branch menu at the top of the sidebar.
1. Under **Postgres database**, select **Computes**.
1. Click **Edit**.
1. Enable or disable the scale to zero setting, and save your selection.

> Disabling scale to zero is only supported on paid plans and the Agent plan.

### Configuring the scale to zero time

On the Scale and Agent plans, you can configure the "Scale to zero after" time to increase or decrease the amount of time after which a compute scales to zero. For example, decreasing the time to 1 minute means that your compute will scale to zero faster (after the compute is inactive for 1 minute), or increasing the value to an hour means that your compute will only scale to zero after being inactive for an hour.

Initial configuration of the scale to zero time is only supported via an [Update compute endpoint](/docs/reference/api/endpoints/update-project-endpoint) or [Update project](/docs/reference/api/projects/update-project) API call. Use the `Update compute endpoint` API to change the setting for an existing compute. The `Update project` API sets a default for all compute endpoints created in the future; it does not change the configuration of existing computes.

<CodeTabs labels={["Update compute endpoint", "Update project"]}>

```bash
# change the setting for an existing compute

curl --request PATCH \
     --url https://console.neon.tech/api/v2/projects/{project-id}/endpoints/{endpoint-id} \
     --header 'accept: application/json' \
     --header "authorization: Bearer $NEON_API_KEY" \
     --header 'content-type: application/json' \
     --data '
{
  "endpoint": {
    "suspend_timeout_seconds": 60
  }
}
'
```

```bash
# Change the default setting for computes created in the future

curl --request PATCH \
     --url https://console.neon.tech/api/v2/projects/{project-id} \
     --header 'accept: application/json' \
     --header "authorization: Bearer $NEON_API_KEY" \
     --header 'content-type: application/json' \
     --data '
{
  "project": {
    "default_endpoint_settings": {
      "suspend_timeout_seconds": 60
    }
  }
}
'
```

</CodeTabs>

**API parameters:**

- The `suspend_timeout_seconds` setting is defined in seconds
- The default setting is 300 seconds (5 minutes). A value of `0` applies the plan default.
- The minimum setting is 60 seconds
- The maximum setting is 604800 seconds (1 week)
- To disable scale to zero, set `suspend_timeout_seconds` to `-1`. The compute never suspends.
- You must supply an [API key](/docs/manage/api-keys), your [project ID](/docs/reference/glossary#project-id), and the [endpoint ID](/docs/reference/glossary#endpoint-id)

After configuring a non-default value via the Neon API, you'll be able to adjust the setting via the console. Setting a non-default value makes the time selector control visible on the **Edit compute** modal.

![Scale to zero control on the Edit compute page](https://cdn.neonapi.io/public/guides/scale_to_zero_setting.png)

### Configure the scale to zero default

Configuring the scale to zero setting in your project's settings sets the project's default, which is applied to all computes created from that point forward. The scale to zero settings for existing computes are unaffected. See [Change your project's default compute settings](/docs/manage/projects#change-your-projects-default-compute-settings) for more info about compute defaults.

To configure the scale to zero default for an existing project:

1. Select a project in the Neon Console.
1. Select **Settings** in the sidebar.
1. Select **Postgres** and find the **Compute defaults** section.
1. Select **Modify defaults**.
1. Enable or disable the scale to zero setting, and save your selection.

## Monitor scale to zero

You can monitor scale to zero on the **Branches** page in the Neon Console. A compute reports either an **Active** or **Idle** status.

![Compute status](/docs/introduction/compute_state.png)

You can also see each branch's compute status and when it was last active on the **Branches** page.

User actions that activate an idle compute include [connecting from a client such as psql](/docs/connect/query-with-psql-editor), running a query on your database from the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor), or accessing the compute via the [Neon API](/docs/reference/api).

<Admonition type="info">
The Neon API includes a [Start endpoint](/docs/reference/api/endpoints/start-project-endpoint) method for the specific purpose of activating and suspending a compute.
</Admonition>

You can try any of these methods and watch the status of your compute as it transitions from an **Idle** to an **Active** state.

## Logical replication and scale to zero

When you [replicate data from Neon](/docs/guides/logical-replication-guide#replicate-data-from-neon) (Neon as the publisher), a connected logical replication subscriber keeps the database active, so the compute will not scale to zero and you will have ongoing compute usage. This applies only when Neon is the publisher, not when replicating data into Neon from an external source. For details and other replication notices, see [Logical replication in Neon](/docs/guides/logical-replication-neon#important-notices).

## Session context considerations

When a compute suspends and later restarts, the [session context](/docs/reference/compatibility#session-context) resets. This includes in-memory statistics, temporary tables, prepared statements, and autovacuum thresholds, among other session-specific data. If your workflow requires persistent session data, consider disabling scale to zero on a paid plan to keep your compute active continuously. On the Free plan, scale to zero is always enabled and automatically suspends your compute after 5 minutes of inactivity.

<NeedHelp/>
