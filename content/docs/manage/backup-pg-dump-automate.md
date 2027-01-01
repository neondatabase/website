---
title: Automate pg_dump backups
subtitle: Automate backups of your Neon database to S3 with pg_dump and GitHub Actions
summary: >-
  Automated pg_dump backups combine GitHub Actions and AWS S3 to store nightly
  exports beyond Neon's built-in point-in-time restore window. Read this before
  following the setup steps. Suited to teams that need long-term retention,
  disaster recovery, or compliance-driven backup files outside of Neon's native
  restore feature.
enableTableOfContents: true
updatedOn: '2026-11-04T20:10:08.844Z'
---

Keeping regular backups of your database is critical for protecting against data loss. While Neon offers an [instant restore](/docs/postgres/backup-restore/branch-restore) feature (point-in-time restore) that keeps up to 30 days of history, depending on your plan, there are scenarios (such as business continuity, disaster recovery, or regulatory compliance) where maintaining independent and longer-lived backup files may be necessary. In these cases, using the Postgres `pg_dump` tool to create backups and storing them on a reliable external service (like an AWS S3 bucket) gives you control over long-term retention and recovery of your data.

Manually performing backups can be tedious and time consuming, so automation is key to ensure you're taking backups consistently. An automated backup process also lets you enforce retention policies by automatically cleaning up old backups, saving storage, and keeping your backup repository tidy.

This two-part guide walks you through setting up an automated backup pipeline using `pg_dump` and GitHub Actions. You will configure everything needed to run nightly backups and store them in S3, ensuring your data is available to restore if needed.

<Admonition type="important">
Avoid using `pg_dump` over a [pooled connection string](/docs/reference/glossary#pooled-connection-string). Use an [unpooled connection string](/docs/reference/glossary#unpooled-connection-string) (the hostname without the `-pooler` suffix) for the backup connection.
</Admonition>

<DetailIconCards>

<a href="/docs/manage/backups-aws-s3-backup-part-1" description="Set up an AWS S3 bucket for storing backups" icon="database">Part 1: Create an S3 bucket to store backups</a>

<a href="/docs/manage/backups-aws-s3-backup-part-2" description="Schedule nightly backups with GitHub Actions and pg_dump" icon="stopwatch">Part 2: Automate with GitHub Actions</a>

</DetailIconCards>
