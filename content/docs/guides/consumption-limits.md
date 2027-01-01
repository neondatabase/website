---
title: Configure consumption limits
subtitle: Learn how to set consumption limits per project with the Neon API
summary: >-
  Storage is unlimited on paid plans: each branch has a default size ceiling
  far above typical use, and storage grows with your usage. The customer-set quotas described here are
  separate, hard limits you choose. Per-project consumption quotas in Neon let
  you cap active_time_seconds, compute_time_seconds, written_data_bytes, and
  data_transfer_bytes per project, and cap each branch with logical_size_bytes,
  using the quota object in the Create or Update Project API endpoints. When a
  project-level quota is met, all active computes for that project are suspended
  until the next billing period starts. Unlike scale to zero, they don't restart
  on the next connection. When a branch reaches its logical_size_bytes quota,
  writes to that branch fail instead. Use this page to configure, query, and reset
  quota limits for multi-tenant billing integrations where different plan tiers
  need different resource ceilings.
enableTableOfContents: true
redirectFrom:
  - /docs/guides/partner-billing
  - /docs/guides/partner-consumption-limits
isDraft: false
updatedOn: '2026-12-30T01:32:42.424Z'
---

When setting up your integration's billing solution with Neon, you may want to impose some hard limits on how much storage or compute resources a given project can consume. For example, you may want to cap how much usage your free plan users can consume versus pro or enterprise users. With the Neon API, you can use the `quota` key to set usage limits for a variety of consumption metrics. These limits act as thresholds after which all active computes for a project are [suspended](#suspending-active-computes). The `logical_size_bytes` quota works differently and applies to a single branch. See [Branch size quota](#branch-size-quota).

Consumption limits actively enforce usage caps: when a project hits a project-level quota, Neon suspends its computes. They apply per project and per consumption metric (compute, storage, and data transfer). If you instead want to limit your organization's total monthly spend in dollars, with email alerts and optional suspension, see [Spending limits](/docs/introduction/spending-limits).

## Metrics and quotas

By default, Neon tracks a variety of consumption metrics at the project level. If you want to set quotas (max limits) for these metrics, you need to explicitly [configure](#configuring-quotas) them.

### Available metrics

Here are the relevant metrics that you can track in order to understand your users' current consumption levels.

#### Project-level metrics

- `active_time_seconds`
- `compute_time_seconds`
- `written_data_bytes`
- `data_transfer_bytes`

These consumption metrics represent total cumulative usage across all branches and computes in a given project, accrued so far in a given monthly billing period. Metrics are refreshed on the first day of the following month, when the new billing period starts.

<Admonition type="note" title="Not for billing">
These fields are approximate and not intended for billing or metering. For billing, use the [consumption history API](/docs/guides/consumption-metrics) (`/consumption_history/v2/projects`).
</Admonition>

#### Branch-level metric

There is an additional value that you also might want to track: `logical_size`, which gives you the current size of a particular branch.

Neon updates all metrics every 15 minutes but it could take up to 1 hour before they are reportable.

To find the current usage level for any of these metrics, see [querying metrics](#querying-metrics-and-quotas).

### Corresponding quotas

You can set quotas for these consumption metrics per project using the `quota` settings object in the [Create project](/docs/reference/api/projects/create-project) or [Update project](/docs/reference/api/projects/update-project) API.

The `quota` object includes an array of parameters used to set threshold limits. Their names generally match their corresponding metric:

- `active_time_seconds`: Sets the maximum amount of time your project's computes are allowed to be active during the current billing period. It excludes time when computes are in an idle state due to [scale to zero](/docs/reference/glossary#scale-to-zero).
- `compute_time_seconds`: Sets the maximum amount of CPU seconds allowed in total across all of a project's computes. This includes any computes deleted during the current billing period. Note that the larger the compute size per endpoint, the faster the project consumes `compute_time_seconds`. For example, 1 second at .25 CU costs .25 compute seconds, while 1 second at 4 CU costs 4 compute seconds.

  | CU   | active_time_seconds | compute_time_seconds |
  | :--- | :------------------ | :------------------- |
  | 0.25 | 1                   | 0.25                 |
  | 4    | 1                   | 4                    |

- `written_data_bytes`: Sets the maximum amount of data in total, measured in bytes, that can be written across all of a project's branches for the month.
- `data_transfer_bytes`: Sets the maximum amount of egress data, measured in bytes, that can be transferred out of Neon from across all of a project's branches using the proxy.

There is one additional `quota` parameter, `logical_size_bytes`, which applies to individual branches, not to the overall project. You can use `logical_size_bytes` to set the maximum size (measured in bytes) that any one individual branch is allowed to reach. Note that this limit is _not_ refreshed once per month: it is a strict size limit that applies for the life of the branch.

The `quota` object replaces all existing quota values on each `PATCH`. Include every quota you want to keep in each update. Any quota you leave out is removed.

These customer-set quotas behave differently from Neon's own platform storage. On paid plans, each branch has a default size ceiling of 16 TiB on the Scale plan, far above typical use, and your storage grows with your usage. A `logical_size_bytes` quota you set yourself is a hard limit on writes, as described in [Branch size quota](#branch-size-quota).

### Sample quotas

Let's say you want to set limits for an application with two tiers, Trial and Pro, you might set limits like the following:

| Parameter (project)  | Trial (.25 CU)                   | Pro (max 4 CU)                                 |
| -------------------- | -------------------------------- | ---------------------------------------------- |
| active_time_seconds  | 633,600 (business month 22 days) | 2,592,000 (30 days)                            |
| compute_time_seconds | 158,400 (approx 44 hours)        | 10,368,000 (4 times the active hours for 4 CU) |
| written_data_bytes   | 1,000,000,000 (approx. 1 GB)     | 50,000,000,000 (approx. 50 GB)                 |
| data_transfer_bytes  | 500,000,000 (approx. 500 MB)     | 10,000,000,000 (approx. 10 GB)                 |

| Parameter (branch) | Trial                         | Pro                            |
| ------------------ | ----------------------------- | ------------------------------ |
| logical_size_bytes | 100,000,000 (approx. 100 MiB) | 10,000,000,000 (approx. 10 GB) |

### Guidelines

Generally, the most effective quotas for controlling spend per project are those controlling maximum compute (`active_time_seconds` and `compute_time_seconds`) and maximum written storage (`written_data_bytes`). In practice, it is possible that `data_transfer_bytes` could introduce unintended logical constraints against your usage. For example, let's say you want to run a cleanup operation to reduce your storage. If part of this cleanup operation involves moving data across the network (for instance, to create an offsite backup before deletion), the `data_transfer_bytes` limit could prevent you from completing the operation. This is an undesirable situation where two measures meant to control cost interfere with one another.

### Neon default limits

In addition to the configurable limits that you can set, Neon also sets certain branch size limits by default. You might notice these limits in a [Get Project](/docs/reference/api/projects/get-project) response:

- `branch_logical_size_limit` (MiB)
- `branch_logical_size_limit_bytes`(Bytes)

On the Scale plan, `branch_logical_size_limit` is 16 TiB (16777216 MiB) by default. These limits are not directly configurable. You can query the limits by running the [Get project details](/docs/reference/api/projects/get-project) or [Get project list](/docs/reference/api/projects/list-projects) endpoints.

## Suspending active computes

_**What happens when a quota is met?**_

When a project-level metric (`active_time_seconds`, `compute_time_seconds`, `written_data_bytes`, or `data_transfer_bytes`) reaches its quota limit, all active computes for that project are automatically suspended. It is important to understand, this suspension is persistent. It works differently than the inactivity-based [scale to zero](/docs/guides/scale-to-zero-guide), where computes restart at the next interaction: this suspend will _not_ restart at the next API call or incoming connection. If you don't take explicit action otherwise, the suspension remains in place until the next billing period starts (`consumption_period_end`). To lift it sooner, raise the quota with a `PATCH` request; the project's computes accept connections again within seconds.

While a project is suspended, connection attempts fail with a quota error, and the endpoint start API call returns `423` with the message `quota exceeded`. See [Querying metrics and quotas](#querying-metrics-and-quotas) to find the reset date, billing period, and other values related to a project's consumption.

<Admonition type="note">
Neon tracks these consumption metrics on a monthly cycle. To track usage on a different cycle or across billing periods, use the [consumption history API](/docs/guides/consumption-metrics) (`/consumption_history/v2/projects`), which returns hourly, daily, or monthly metrics.
</Admonition>

## Branch size quota

The `logical_size_bytes` quota limits the size of each branch. When a branch exceeds its limit:

- Writes to that branch fail with an error that says the project size limit has been exceeded.
- The branch's compute can still start, and reads still work.
- Other branches in the project aren't affected.

Neon checks branch size periodically, not on every write. A branch can grow somewhat past its `logical_size_bytes` quota before writes start to fail, and bulk operations such as `CREATE TABLE AS` can briefly pass the limit.

To recover, raise the branch's `logical_size_bytes` quota with a `PATCH` request (writes work again within seconds), or delete data until the branch is below the limit. Neon doesn't reset this quota each billing period.

The limit counts every database on the branch, including the default `postgres` database. A new, empty project already uses about 30 MB, so a very small quota can block writes, including `CREATE TABLE`, from the start.

## Configuring quotas

You can set quotas using the Neon API either in a `POST` when you create a project or a `PATCH` to update an existing project:

- [Set quotas when you create the project](#set-quotas-when-you-create-the-project)
- [Update an existing project](#update-an-existing-project)

### Set quotas when you create the project

For performance reasons, you might want to configure these quotas at the same time that you create a new project for your user using the [Create a project](/docs/reference/api/projects/create-project) API, reducing the number of API calls you need to make.

Here is a sample `POST` in `curl` that creates a new project called `UserNew` and sets the `active_time_seconds` quota to a total allowed time of 10 hours (36,000 seconds) for the month, and a total allowed `compute_time_seconds` set to 2.5 hours (9,000 seconds) for the month. This 4:1 ratio between active and compute time is suitable for a fixed compute size of 0.25 CU.

```bash {11,12}
curl --request POST \
     --url https://console.neon.tech/api/v2/projects \
     --header 'Accept: application/json' \
     --header "Authorization: Bearer $NEON_API_KEY" \
     --header 'Content-Type: application/json' \
     --data '
{
  "project": {
    "settings": {
      "quota": {
        "active_time_seconds": 36000,
        "compute_time_seconds": 9000
      }
    },
    "pg_version": 15,
    "name": "UserProject"
  }
}
' | jq
```

When Neon creates the project, it saves the quota on the project. It also applies any `default_endpoint_settings` (compute size and `suspend_timeout_seconds`) to the first compute, so that compute starts with those settings. You can't create a project without a compute: the request always creates one on the default branch and starts it. The response shows the quota under `project.settings.quota`, the compute's settings under `endpoints`, and a `start_compute` operation. If nothing connects, the compute suspends after the scale-to-zero timeout (`suspend_timeout_seconds`, 5 minutes by default), like any other compute. See [Scale to zero](/docs/introduction/scale-to-zero).

### Update an existing project

If you need to change the quota limits for an existing project (for example, if a user switches their plan to a higher usage tier), you can reset those limits via `PATCH` request. See [Update a project](/docs/reference/api/projects/update-project) in the Neon API.

Here is a sample `PATCH` that updates both the `active_time_seconds` and `compute_time_seconds` quotas to 30 hours (108,000). Because the update replaces the whole `quota` object, add any other quota values you want to keep to the same request:

```bash {11,12}
curl --request PATCH \
     --url https://console.neon.tech/api/v2/projects/[project_ID]\
     --header 'Accept: application/json' \
     --header "Authorization: Bearer $NEON_API_KEY" \
     --header 'Content-Type: application/json' \
     --data '
{
  "project": {
    "settings": {
      "quota": {
        "active_time_seconds": 108000,
        "compute_time_seconds": 108000
      }
    }
  }
}
' | jq
```

## Querying metrics and quotas

You can use the Neon API to retrieve consumption metrics for your organization and projects using the [Retrieve project consumption metrics](/docs/reference/api/consumption/get-consumption-history-per-project-v2) endpoint (`/consumption_history/v2/projects`), which provides detailed metrics for each project at hourly, daily, or monthly granularity. See [Query consumption metrics](/docs/guides/consumption-metrics) for details.

## Resetting a project after suspend

Projects remain suspended until the next billing period. It is good practice to notify your users when they are close to reaching a limit; if the user is then suspended and loses access to their database, it will not be unexpected. If you have configured no further actions, the user will have to wait until the next billing period starts to resume usage.

Alternatively, you can actively reset a suspended compute by changing the impacted quota to `0`: this effectively removes the limit entirely. Connections work again after the quota is set to `0`. You will need to reset this quota at some point if you want to maintain limits.

### Using quotas to actively suspend a user

If you want to suspend a user for any reason (for example, suspicious activity or payment issues), you can use these quotas to actively suspend a given user. For example, setting `active_time_seconds` to a very low threshold (for example, `1`) will force a suspension if the user has 1 second of active compute for that month. To remove this suspension, you can set the threshold temporarily to `0` (infinite) or some value larger than their currently consumed usage.

## Other consumption related settings

In addition to setting quota limits against the project as a whole, there are other sizing-related settings you might want to use to control the amount of resources any particular endpoint is able to consume:

- `autoscaling_limit_min_cu`: Sets the minimum compute size for the endpoint. The default minimum is .25 CU but can be increased if your user's project could benefit from a larger compute start size.
- `autoscaling_limit_max_cu`: Sets a hard limit on how much compute an endpoint can consume in response to increased demand. For more info on min and max cpu limits, see [Autoscaling](/docs/guides/autoscaling-guide).
- `suspend_timeout_seconds`: Sets how long an endpoint's allotted compute will remain active with no current demand. After the timeout period, the endpoint is suspended until demand picks up. For more info, see [Scale to Zero](/docs/guides/scale-to-zero-guide).

There are several ways you can set these endpoint settings using the Neon API: you can set project-level defaults that apply for any new computes created in the project, you can define the endpoint settings when creating a new branch, or you can adjust these settings when creating or updating an endpoint for an existing branch.

See these sample CURL requests for each method.

<Tabs labels={["Project", "Branch","Endpoint"]}>

<TabItem>
In this sample, we are setting defaults for all new endpoints created in the project as a whole. The minimum compute size is at **1 CU**, the max size at **3 CU**, and a 10 minute (**600 seconds**) inactivity period before the endpoint is suspended.

The sample doesn't set `org_id`, so the project is created in your personal account. On a Free plan account, the request fails with `computes of this size must have min_cu == max_cu` when the min and max CU values differ. Set the same value for both, or add `org_id` for an organization on a plan that allows autoscaling ranges.

These default values are set in the
`default_endpoint_settings` object.

```bash {9-12}
curl --request POST \
     --url https://console.neon.tech/api/v2/projects \
     --header 'Accept: application/json' \
     --header "Authorization: Bearer $NEON_API_KEY" \
     --header 'Content-Type: application/json' \
     --data '
{
  "project": {
    "default_endpoint_settings": {
      "autoscaling_limit_min_cu": 1,
      "autoscaling_limit_max_cu": 3,
      "suspend_timeout_seconds": 600
    },
    "pg_version": 15
  }
}
' | jq
```

</TabItem>
<TabItem>
In this POST request, we are creating a new endpoint at the same time that we create our new branch called `Development`. We've sized the endpoint at **1 CU** min, **3 CU** max, and with a timeout period of 10 minutes (**600 seconds**).

```bash {14-16}
curl --request POST \
     --url https://console.neon.tech/api/v2/projects/noisy-pond-28482075/branches \
     --header 'Accept: application/json' \
     --header "Authorization: Bearer $NEON_API_KEY" \
     --header 'Content-Type: application/json' \
     --data '
{
  "branch": {
    "name": "Development"
  },
  "endpoints": [
    {
      "type": "read_write",
      "autoscaling_limit_min_cu": 1,
      "autoscaling_limit_max_cu": 3,
      "suspend_timeout_seconds": 600
    }
  ]
}
' | jq
```

</TabItem>
<TabItem>
In this example, we are creating a new endpoint for an already existing branch with ID `br-wandering-field-12345678`, with a min compute of **2 CU**, a max of **6 CU**, and a suspend timeout of 5 minutes (**300** seconds).

```bash {10-13}
curl --request POST \
     --url https://console.neon.tech/api/v2/projects/noisy-pond-28482075/endpoints \
     --header 'Accept: application/json' \
     --header "Authorization: Bearer $NEON_API_KEY" \
     --header 'Content-Type: application/json' \
     --data '
{
  "endpoint": {
    "type": "read_write",
    "autoscaling_limit_min_cu": 2,
    "autoscaling_limit_max_cu": 6,
    "suspend_timeout_seconds": 300,
    "branch_id": "br-wandering-field-12345678"
  }
}
' | jq
```

</TabItem>
</Tabs>

<NeedHelp/>
