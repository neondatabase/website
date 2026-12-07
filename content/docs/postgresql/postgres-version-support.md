---
title: Postgres version support
summary: >-
  Postgres version support tracks the latest major versions,
  applies minor releases automatically at the next compute restart, and
  aligns end-of-life with the official PostgreSQL five-year support window.
  Minor release downgrades and version skipping are not supported. Upgrading
  to a new major version requires creating a new project and migrating data.
enableTableOfContents: true
redirectFrom:
  - /docs/postgresql/postgres-version-policy
  - /docs/introduction/postgres-versions
  - /docs/postgresql/postgres-version
  - /docs/postgres/postgres-versions
  - /docs/postgres/postgres-version-policy
updatedOn: '2026-12-07T14:34:25.584Z'
---

This topic outlines [PostgreSQL version support on Neon](#postgresql-version-support-on-neon).

## The official PostgreSQL versioning policy

To better understand [PostgreSQL version support on Neon](#postgresql-version-support-on-neon), it’s helpful to first familiarize yourself with the official PostgreSQL versioning policy and numbering system. You can refer to the official [PostgreSQL Versioning Policy](https://www.postgresql.org/support/versioning/) documentation for details, but here’s a condensed summary:

### Major versions

- The PostgreSQL Global Development Group releases a new major version approximately once per year.
- Each major version is supported for five years from its initial release.
- After five years, a final minor version is released, and the major version reaches end-of-life (EOL) and is no longer supported.

### Minor releases

- Minor releases include only bug fixes and security patches, and are issued _at least_ once every three months. Minor releases do not introduce new features.
- The minor release schedule is available in the [official PostgreSQL roadmap](https://www.postgresql.org/developer/roadmap/).
- Critical bugs or security issues may result in an unscheduled release outside the regular minor release roadmap if the issue is deemed too urgent to delay.
- A minor release is issued for all supported major versions simultaneously.
- Occasionally, manual actions are necessary after a minor version upgrade. The PostgreSQL Global Development Group strives to minimize these situations, but they do occur. Any exceptions, required manual steps, or incompatibilities introduced in minor releases are detailed in the [PostgreSQL release notes](https://www.postgresql.org/docs/release/).

### PostgreSQL version numbering

- The major version is indicated by the first part of the version number, such as the "18" in "18.1".
- The minor release is indicated by the second part of the version number, such as the "1" in "18.1".

## PostgreSQL version support on Neon

Neon is committed to providing stability and hassle-free maintenance. You select the major version of Postgres when [creating a Neon project](/docs/manage/projects#create-a-project), and Neon automatically updates your chosen Postgres version to the latest minor release soon after it becomes available. Typically, no user action is required for minor release updates.

Minor release updates are announced in the [Neon Changelog](/docs/changelog).

### How to check which Postgres version you're running

To check your current Postgres major and minor version, run the following query from the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor) or any SQL client connection to your database:

```sql
SELECT version();
```

The first number is the major version. The second is the minor version, which Neon updates automatically.

Your Postgres major version is also displayed in the **Postgres** panel on your project's **Overview** page. With the [Neon CLI](/docs/cli) installed and authenticated, `neon projects get <project_id> --output json` returns the same value in its `pg_version` field.

### Minor releases (#minor-releases-2)

In Neon, an instance of Postgres runs on each compute in your Neon project. When the PostgreSQL Global Development Group releases a new minor version, Neon automatically updates your computes to the new minor version. Typically, no user action is required for minor version updates. While we aim to make the new minor version available at the same time as the official PostgreSQL release, these updates may occur a few days later than the official release date.

Once a new minor version is available on Neon, it is applied the next time your compute restarts (for any reason). For example, if your compute suspends due to inactivity, the compute will be updated to the new minor version the next time it restarts due to a user-initiated or control-plane initiated action that wakes the compute. If your compute is always active (i.e., it never stops due to regular database activity or because you disabled [scale to zero](/docs/introduction/scale-to-zero)), and you want to force a restart to pick up the latest update, see [Restart a compute](/docs/manage/computes#restart-a-compute).

Neon only supports the latest minor release for each major Postgres version. For example, when 18.4 is the latest minor release of Postgres version 18, you cannot choose to run a Neon compute on version 18.3.

Neon does not support skipping minor releases or downgrading to a previous minor release.

#### Recent version rollouts (#recent-minor-version-rollouts)

The table below shows when recent Postgres releases became available on Neon, including new major versions and minor releases. Each version links to its PostgreSQL release notes, which list the changes in that release. For minor releases, the notes include the bug fixes and CVE patches.

| Postgres release date | Versions in the release                                                                                                                                                                                                                                                                   | First available on Neon | Time to availability |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | -------------------- |
| 2026-11-19            | [19.0](https://www.postgresql.org/docs/release/19.0/)                                                                                                                                                                                                                                     | 2026-11-19              | Same day             |
| 2026-11-12            | [18.7](https://www.postgresql.org/docs/release/18.7/), [17.12](https://www.postgresql.org/docs/release/17.12/), [16.16](https://www.postgresql.org/docs/release/16.16/), [15.20](https://www.postgresql.org/docs/release/15.20/), [14.25](https://www.postgresql.org/docs/release/14.25/) | 2026-11-12              | Under 30 minutes     |
| 2026-08-13            | [18.6](https://www.postgresql.org/docs/release/18.6/), [17.11](https://www.postgresql.org/docs/release/17.11/), [16.15](https://www.postgresql.org/docs/release/16.15/), [15.19](https://www.postgresql.org/docs/release/15.19/), [14.24](https://www.postgresql.org/docs/release/14.24/) | 2026-08-18              | 5 days               |
| 2026-05-14            | [18.4](https://www.postgresql.org/docs/release/18.4/), [17.10](https://www.postgresql.org/docs/release/17.10/), [16.14](https://www.postgresql.org/docs/release/16.14/), [15.18](https://www.postgresql.org/docs/release/15.18/), [14.23](https://www.postgresql.org/docs/release/14.23/) | 2026-05-19              | 5 days               |
| 2026-02-12            | [18.2](https://www.postgresql.org/docs/release/18.2/), [17.8](https://www.postgresql.org/docs/release/17.8/), [16.12](https://www.postgresql.org/docs/release/16.12/), [15.16](https://www.postgresql.org/docs/release/15.16/), [14.21](https://www.postgresql.org/docs/release/14.21/)   | 2026-02-13              | 1 day                |
| 2025-11-13            | [18.1](https://www.postgresql.org/docs/release/18.1/), [17.7](https://www.postgresql.org/docs/release/17.7/), [16.11](https://www.postgresql.org/docs/release/16.11/), [15.15](https://www.postgresql.org/docs/release/15.15/), [14.20](https://www.postgresql.org/docs/release/14.20/)   | 2025-12-03              | 20 days              |

The **First available on Neon** date marks when a release first became available to run, not the point at which every compute is running it; each compute picks it up on the next restart, as described above.

As of November 2026, Neon runs the latest community release for every supported major version: 19.0, 18.7, 17.12, 16.16, 15.20, and 14.25. For the current version list, see [Compatibility](/docs/reference/compatibility).

#### Manual actions after minor release upgrades

As a managed service, Neon strives to manage all minor version updates automatically, minimizing the need for user intervention. However, certain updates, such as security fixes, may require decisions that depend on your application and cannot be fully automated.

In such cases, your action may occasionally be required. When this occurs, which is infrequent, we will notify you through appropriate communication channels to ensure you are aware of any necessary steps.

### Supported major versions

Neon currently supports Postgres 14, 15, 16, 17, 18, and 19. Postgres 18 is the default version for new projects. To use Postgres 19, select it when you [create a project](/docs/manage/projects#create-a-project). Postgres 14 has reached community end of life. See [Postgres 14 end of life](#postgres-14-end-of-life).

Postgres 19 doesn't support the [Data API](/docs/data-api/overview), [Realtime](/docs/realtime/overview), or [data anonymization](/docs/workflows/data-anonymization) yet, and some extensions aren't available yet, including `anon`. Check [Postgres extensions](/docs/extensions/pg-extensions) before you create a Postgres 19 project. Advice stashes created with `pg_stash_advice` aren't saved across compute restarts on Postgres 19 yet.

### Postgres 14 end of life

Postgres 14 reached end of life on November 12, 2026, when the PostgreSQL community released its final version, 14.25. The community no longer releases security or bug fixes for Postgres 14.

What this means for your Neon projects:

- Your Postgres 14 projects keep running on Neon. Nothing changes for them today.
- Plan to move your Postgres 14 projects to a newer major version. For new projects, use Postgres 18 (the default) or 19. Postgres 15 reaches end of life on November 11, 2027.
- Neon is building a way to upgrade a project to a newer major version in place, without creating a new project or changing your connection string. We'll announce it when it's available. Until then, you can move to a newer version by [migrating your data to a new project](/docs/postgresql/postgres-upgrade).

To check a project's version, run `SELECT version();`.

### Major version upgrades

Each Neon project is created with a specific Postgres major version. Upgrading to a newer major version requires [creating a new Neon project](/docs/manage/projects#create-a-project) with the desired Postgres version and migrating your data to the new Neon project. For more information, see [Upgrading your Postgres version](/docs/postgresql/postgres-upgrade).

<NeedHelp/>
