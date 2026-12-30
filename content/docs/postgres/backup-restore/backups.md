---
title: Backups
subtitle: An overview of backup strategies for Lakebase Postgres
summary: >-
  Neon supports built-in point-in-time restore (PITR), manual backups using
  `pg_dump` and `pg_restore`, and automated nightly `pg_dump` exports to AWS
  S3 via GitHub Actions. Choose PITR for instant recovery without additional
  tooling; choose `pg_dump` workflows for business continuity, disaster
  recovery, or compliance. Each strategy links to a dedicated setup guide.
enableTableOfContents: true
redirectFrom:
  - /docs/manage/backups
  - /docs/introduction/backups
  - /docs/guides/backups
updatedOn: '2026-12-28T14:12:31.059Z'
---

<InfoBlock>
<DocsList title="What you will learn:">
<p>About backup strategies</p>
<p>About built-in backups with instant restore</p>
<p>Creating and automating backups using pg_dump</p>
</DocsList>

<DocsList title="Related resources" theme="docs">
  <a href="/docs/postgres/backup-restore/branch-restore">Instant restore</a>
</DocsList>

</InfoBlock>

Neon supports different backup strategies, which you can use separately or in combination, depending on your requirements.

<Steps>

## Instant restore

With Neon's instant restore capability, also known as point-in-time restore or PITR, you can automatically retain a "history" of changes: up to 6 hours on the Free plan, 7 days on Launch, or 30 days on Scale ([history window limits](/docs/postgres/backup-restore/history-window#defaults-and-plan-limits)). This feature lets you restore your Postgres database and Managed Better Auth data to any specific moment without the need for traditional database backups or separate backup automation. It's ideal if your primary concern is fast recovery after an unexpected event.

With this strategy, the only required action is setting your desired [history window](/docs/postgres/backup-restore/history-window). Please keep in mind that increasing your history window also increases storage, as changes to your data are retained for a longer period.

![History window](/docs/manage/history_retention.png)

To get started, see [Instant restore](/docs/postgres/backup-restore/branch-restore).

## Backups with `pg_dump`

For business continuity, disaster recovery, or compliance, you can use standard Postgres tools to back up and restore your database. Neon supports traditional backup workflows using `pg_dump` and `pg_restore`.

To learn how, see [Backups with pg_dump](/docs/manage/backup-pg-dump).

## Automated backups with `pg_dump`

If you need to automate `pg_dump` backups to remote storage, we provide a two-part guide that walks you through setting up an S3 bucket and a GitHub Action to automate `pg_dump` backups on a recurring schedule. You'll also learn how to configure retention settings to manage how long `pg_dump` backups are stored before being deleted.

1. [Create an S3 bucket to store Postgres backups](/docs/manage/backups-aws-s3-backup-part-1)
2. [Set up a GitHub Action to perform nightly Postgres backups](/docs/manage/backups-aws-s3-backup-part-2)

</Steps>

## Frequently asked questions

<Faq>

<FaqItem question="Does Neon automatically back up my database?">
Yes. Every project keeps a history of changes for [instant restore](/docs/postgres/backup-restore/branch-restore) (point-in-time restore) on every plan, with nothing to configure. You can restore a branch to any moment inside its [history window](/docs/postgres/backup-restore/history-window).

[Snapshots](/docs/guides/backup-restore) add restore points that don't depend on the history window. You can create them manually on any plan, and paid plans can also create them on a backup schedule. Snapshots and backup schedules work on root branches, which is usually your `production` branch. On child branches, they depend on your account supporting them.
</FaqItem>

<FaqItem question="How far back can Neon restore?">
It depends on your plan and your history window setting:

| Plan   | Default history window | Maximum history window              | Manual snapshots | Backup schedules |
| ------ | ---------------------- | ----------------------------------- | ---------------- | ---------------- |
| Free   | 6 hours                | 6 hours (capped at 1 GB of history) | 1                | Not available    |
| Launch | 1 day                  | 7 days                              | 100              | Available        |
| Scale  | 1 day                  | 30 days                             | 100              | Available        |

On Launch and Scale, the history window starts at 1 day, so increase it if you need to restore from further back. A longer window stores more change history, which adds to your History usage. On the Agent plan, the window goes up to 7 days, and you can request backup schedules. To choose a size for production, see [Size the history window for instant restore](/docs/get-started/production-checklist#size-the-history-window-for-instant-restore).
</FaqItem>

<FaqItem question="Can I restore from Neon's 30-day backup retention?">
No. The 30-day retention in the [Security overview](/docs/security/security-overview) covers previous versions of Neon's storage files, which Neon keeps for its own recovery. How far back you can restore a branch depends on your history window and the snapshots you keep.
</FaqItem>

<FaqItem question="How do I keep a backup outside Neon?">
Export a logical backup with [`pg_dump`](/docs/manage/backup-pg-dump) and store the file somewhere you control. Use it for compliance, disaster recovery, or moving your data to another provider, since instant restore and snapshots both keep your data inside Neon. To run the export every night, follow the two-part guide that [creates an S3 bucket](/docs/manage/backups-aws-s3-backup-part-1) and [sets up a GitHub Action](/docs/manage/backups-aws-s3-backup-part-2) to upload each dump.
</FaqItem>

<FaqItem question="Does the Free plan include automatic backups?">
Yes. Instant restore is on for Free projects, with a 6-hour history window capped at 1 GB of history. Each Free project can also keep 1 manual snapshot. Backup schedules and longer history windows need a paid plan. You can export a `pg_dump` backup on any plan.
</FaqItem>

<FaqItem question="When should I use instant restore, snapshots, or pg_dump?">

| Option                   | Use it for                                                                           | Result                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Instant restore          | Undoing accidental writes or a bad migration, to any point in your history window    | The branch is restored in place, and its previous state is kept in a backup branch |
| Snapshots                | Restore points before risky changes, or on a backup schedule on paid plans           | A restore into the existing branch, or a new branch you can check before switching |
| `pg_dump` / `pg_restore` | A copy outside Neon for compliance, disaster recovery, or moving to another provider | A dump file in storage you control                                                 |

</FaqItem>

<FaqItem question="Does restoring my database cause downtime?">
Briefly. An instant restore usually takes a few seconds and interrupts connections to the branch while it runs. The branch keeps its connection string, so applications that retry can reconnect as soon as the restore finishes. The restore applies to every database on the branch, not only the one you're fixing. See [How instant restore works](/docs/postgres/backup-restore/branch-restore#how-instant-restore-works).
</FaqItem>

<FaqItem question="How much data could I lose in a restore?">
You choose the restore point down to the millisecond, so you can restore to the moment before a bad change and keep every transaction committed before it. The restore removes every change after the restore point from the branch. The backup branch that the restore creates still has them, so you can copy back any rows you need.
</FaqItem>

<FaqItem question="Can I restore to a new branch instead of overwriting my current one?">
Yes. Create a branch from a past point in time. The new branch starts from your default branch's history at that timestamp, and the default branch doesn't change:

```bash
neon branches create --name data_recovery --parent 2026-12-01T10:00:00Z
```

Instant restore overwrites the target branch, but it keeps the branch's previous state in a [backup branch](/docs/postgres/backup-restore/branch-restore#automatic-backups) so you can undo the restore. You can also restore a snapshot to a new branch with a [multi-step restore](/docs/guides/backup-restore#multi-step-restore). The new branch is a root branch and counts toward your plan's root branch limit.
</FaqItem>

<FaqItem question="What doesn't instant restore revert?">
Instant restore replaces all Postgres data and schema on the branch, including Managed Better Auth data in the `neon_auth` schema. It doesn't revert Object Storage contents or Functions, because they aren't part of the database timeline.
</FaqItem>

<FaqItem question="What happens to my backups if I delete a project?">
You can recover a deleted project within the 7-day [deletion recovery period](/docs/manage/projects#recover-a-deleted-project). Recovery restores its branches, snapshots, computes, and settings. The Data API, some integrations, and scoped credentials need setup again. No storage costs or recovery fees apply during those 7 days, and after that the deletion is permanent. You can't recover projects with HIPAA compliance enabled.
</FaqItem>

<FaqItem question="Are my backups and change history encrypted?">
Yes. Neon encrypts customer data at rest with AES-256 and uses TLS 1.2 or 1.3 for data in transit. Neon stores backups in Amazon S3 and Azure Blob Storage with server-side encryption, and AWS KMS and Azure Key Vault manage the keys. See [Data-at-rest encryption](/docs/security/compliance#data-at-rest-encryption).
</FaqItem>

</Faq>

<NeedHelp/>
