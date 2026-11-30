---
title: Test every nightly pg_dump backup by restoring it
subtitle: Use GitHub Actions to restore each nightly pg_dump from S3 into a temporary Postgres database and compare row counts table by table
author: super-lede
enableTableOfContents: true
createdAt: '2026-11-13T00:00:00.000Z'
updatedOn: '2026-11-30T00:00:00.000Z'
---

Neon's [Automate pg_dump backups](/docs/manage/backup-pg-dump-automate) guide sets up nightly backups in two parts. [Part 1](/docs/manage/backups-aws-s3-backup-part-1) creates the S3 bucket and the IAM role, and [part 2](/docs/manage/backups-aws-s3-backup-part-2) adds a GitHub Actions workflow that runs `pg_dump` and uploads a gzipped SQL file every night.

This guide adds a restore check to that workflow. After each upload, the job downloads the same `.sql.gz` file from S3, restores it into a temporary Postgres database, and compares each table's row count with the dump.

## What Neon already covers

- **Instant restore.** Neon retains a change history for your project and can restore a root branch to any point inside the [history window](/docs/postgres/backup-restore/history-window). The window is 6 hours on the Free plan, capped at 1 GB of history. On the Launch and Scale plans, it defaults to 1 day and can be raised to 7 days on Launch or 30 days on Scale.
- **Snapshots.** You can [snapshot a root branch](/docs/guides/backup-restore) before a risky change, and paid plans can schedule daily, weekly, or monthly snapshots.
- **Deleted projects.** You have 7 days to [recover a deleted project](/docs/manage/projects#recover-a-deleted-project). Projects with HIPAA compliance enabled can't be recovered.

For a bad migration or an accidental `DELETE` inside the history window, try instant restore first. You don't need a dump file for it. A `pg_dump` file covers a different case. It sits outside your Neon account and stays as long as your own retention policy says. You can restore it into another Neon project, a local container, or another compatible Postgres server that has the extensions your database uses.

## Why the backup job needs a restore step

A green backup job tells you that `pg_dump` exited 0 and the upload finished. It doesn't tell you the file in the bucket will restore. A few ways it can fail without a single red run:

- The file in the bucket is incomplete or corrupted, and nothing in the backup job reads it back.
- The connection string points at the wrong database. A new Neon project's first database is named `neondb` unless you pick another name. If your app's tables live in a database you created later, a dump of `neondb` is valid and nearly empty.
- The dump needs an extension that the restore target doesn't have.

Restoring catches the first and the third. The check also fails if the dump has no `COPY` blocks at all, but a dump of the wrong database with a few empty tables can still pass, so read the table list in the job log after the first run. If you also back up Postgres outside Neon, this host-agnostic guide to [pg_dump to S3](https://backupdrill.com/guides/pg-dump-to-s3) shows how to add checksums and encrypt the dump before upload, and compares storage costs.

## Prerequisites

- The backup workflow from part 2, running and uploading `.sql.gz` files to your bucket.
- The bucket policy from part 1. It already allows `s3:GetObject`, which the check needs to download the file.

## Add the restore check script

Save this as `scripts/restore-check.sh` in the repository that holds the backup workflow:

```bash
#!/usr/bin/env bash
# Restore a gzipped plain-SQL dump from S3 into an empty database and compare
# each table's row count with the number of rows the dump holds for it.
# Usage: restore-check.sh s3://<bucket>/<folder>/<file>.sql.gz
set -euo pipefail

: "${RESTORE_URL:?set RESTORE_URL to an empty scratch database}"
src="${1:?pass the s3:// path of the dump to check}"

workdir="$(mktemp -d)"
trap 'rm -rf "$workdir"' EXIT
aws s3 cp "$src" "$workdir/backup.sql.gz" --only-show-errors

# 1. A file cut short in transit fails here, before anything is restored.
gzip -t "$workdir/backup.sql.gz"

# 2. Restore. The roles from your Neon project, such as neondb_owner, don't
#    exist in the scratch server, so skip ownership and privilege statements
#    (outside COPY data only). ON_ERROR_STOP turns any other error into a failed job.
gunzip -c "$workdir/backup.sql.gz" | awk '
  /^COPY .* FROM stdin;$/ { in_copy = 1 }
  in_copy { if ($0 == "\\.") in_copy = 0; print; next }
  /^ALTER .* OWNER TO .*;$/ || /^(GRANT|REVOKE) .*;$/ || /^ALTER DEFAULT PRIVILEGES .*;$/ { next }
  { print }
' | psql --quiet --no-psqlrc -v ON_ERROR_STOP=1 --dbname="$RESTORE_URL" > /dev/null

# 3. Count the rows stored in the dump. Each table's data is one COPY block
#    with one line per row, ending in a line that is just "\.".
gunzip -c "$workdir/backup.sql.gz" | awk '
  BEGIN { OFS = "\t" }
  in_copy && $0 == "\\." { in_copy = 0; next }
  in_copy { rows[table]++; next }
  /^COPY .* FROM stdin;$/ {
    # schema.table right after COPY; either part may be a quoted identifier
    match($0, /^COPY ("([^"]|"")*"|[^ ".]+)\.("([^"]|"")*"|[^ ".]+)/)
    table = substr($0, 6, RLENGTH - 5)
    rows[table] += 0
    in_copy = 1
  }
  END { for (t in rows) print t, rows[t] }
' | sort > "$workdir/expected.tsv"

if [ ! -s "$workdir/expected.tsv" ]; then
  echo "FAIL: $src contains no table data" >&2
  exit 1
fi

# 4. Count the rows that came back and compare.
failed=0
printf '%-32s %10s %10s\n' "table" "in dump" "restored"
while IFS=$'\t' read -r table expected; do
  restored="$(psql --no-psqlrc "$RESTORE_URL" -Atc "select count(*) from only $table" 2> /dev/null)" || restored="missing"
  mark=""
  if [ "$restored" != "$expected" ]; then
    mark="  <-- mismatch"
    failed=1
  fi
  printf '%-32s %10s %10s%s\n' "$table" "$expected" "$restored" "$mark"
done < "$workdir/expected.tsv"

tables="$(wc -l < "$workdir/expected.tsv" | tr -d ' ')"
if [ "$failed" -ne 0 ]; then
  echo "FAIL: $src restored, but row counts differ"
  exit 1
fi
echo "PASS: $src restored, $tables tables match"
```

How it works:

- **Integrity.** `gzip -t` reads the whole file and checks the gzip trailer, so a file that was cut short fails before anything is restored.
- **Restore.** Part 2 saves a plain SQL dump, so the script restores it with `psql`, as part 2's restore section does. The dump includes `ALTER ... OWNER TO` and `GRANT` statements for roles from your Neon project, such as `neondb_owner`. Those roles don't exist in the temporary Postgres, so the first `awk` removes those single-line statements and passes `COPY` data through unchanged. `ON_ERROR_STOP=1` stops at the first error. Without it, `psql` keeps going after errors and still exits 0.
- **Expected row counts come from the dump itself.** The dump stores each table's data as one `COPY` block. Inside a block, every row is one line, because the `COPY` text format writes newlines in values as `\n`. The script counts those lines per block, and it treats every line inside a block as data, even one that looks like a `COPY` header. It restores and counts rows only in the database named by `RESTORE_URL`, so point that at an empty test database, never at production.
- **Comparison.** For each table that has a `COPY` block, the script counts rows in the restored database with `select count(*) from only`, so a parent table that uses `INHERITS` isn't credited with its children's rows. If the count query for a table fails, the script prints `missing` for it. Any difference fails the job.

The table names come from the `COPY` lines as `pg_dump` wrote them, already quoted where needed, so names like `"Audit Log"` or `"Audit (old)"` work as is. Partitioned tables are listed per partition, because that's how `pg_dump` stores their data.

## Add the check to the workflow

The check needs three additions to the `db-backup` job from part 2: a `postgres` service to restore into, a checkout step so the job can find the script, and a final step that runs it.

```yaml
jobs:
  db-backup:
    runs-on: ubuntu-latest
    permissions:
      id-token: write
      contents: read
    services:
      postgres:
        image: postgres:17 # same major version as PG_VERSION
        env:
          POSTGRES_PASSWORD: postgres
        ports:
          - 5432:5432
        options: >-
          --health-cmd "pg_isready -h 127.0.0.1 -U postgres"
          --health-interval 5s
          --health-timeout 5s
          --health-retries 20
    env:
      # unchanged from part 2
    steps:
      - uses: actions/checkout@v5

      # the steps from part 2, from Install PostgreSQL to Upload to bucket

      - name: Restore check
        run: PATH="$POSTGRES:$PATH" bash scripts/restore-check.sh "$UPLOAD_PATH"
        env:
          RESTORE_URL: postgresql://postgres:postgres@localhost:5432/postgres
```

Notes on the changes:

- **Same file.** `UPLOAD_PATH` is the object the previous step uploaded, and the check downloads it back from the bucket. The AWS credentials from part 2's **Configure AWS credentials** step are still set, so no new secrets are needed.
- **Permissions.** Once a job sets `permissions`, every scope it leaves out is denied. `contents: read` lets `actions/checkout` read the repository in a private repo.
- **Postgres version.** The `postgres:` image tag must name the same major version as `PG_VERSION`. `$POSTGRES` points at the client part 2 installs, so the check uses that version's `psql`.
- **Health check.** The `postgres` image runs a temporary server during initialization that only listens on a Unix socket. Checking over TCP with `-h 127.0.0.1` means the job starts only when the real server accepts connections.
- **Order.** The check is the last step. If it fails, the retention and upload steps have already run, the file stays in the bucket for you to inspect, and the run turns red in the **Actions** tab. If the `postgres` service fails to start, the job stops before any step runs, so that night's backup is skipped too.

## Run it and read the result

Commit and push the script and the workflow changes. In the **Actions** tab, open the backup workflow, choose **Run workflow**, and select the branch you pushed. A passing check prints one line per table:

```text
table                               in dump   restored
billing.invoices                       9000       9000
public."Audit Log"                      300        300
public.empty_queue                        0          0
public.events_2026_10                  2541       2541
public.events_2026_11                  2459       2459
public.orders                         12000      12000
public.users                           2000       2000
PASS: s3://neon-s3-backup/acme-co-prod-backup/November-30-2026@05:00:41.sql.gz restored, 7 tables match
```

An empty table shows `0` on both sides and passes. That's correct for a queue that drains, but if a table that should have data shows zeros, look at the source database.

Here is what the failures from earlier look like.

A file that was cut short fails the integrity check:

```text
gzip: /tmp/tmp.1f6hAUURi3/backup.sql.gz: unexpected end of file
```

When the restore succeeds but a table's row count differs from the dump, the line is flagged and the job fails:

```text
billing.invoices                       9000       8990  <-- mismatch
...
FAIL: s3://neon-s3-backup/acme-co-prod-backup/November-30-2026@05:00:41.sql.gz restored, but row counts differ
```

An extension the restore target doesn't have stops the restore at `CREATE EXTENSION`. With `pgvector` and the stock `postgres:17` image:

```text
ERROR:  extension "vector" is not available
HINT:  The extension must first be installed on the system where PostgreSQL is running.
```

<Admonition type="note" title="Extensions">
The stock `postgres` image ships only the extensions that come with Postgres itself. If your database uses `pgvector`, change the service image to `pgvector/pgvector:pg17` (with your major version). If no public image carries an extension you use, and Neon supports it on your Postgres version, restore into a Neon branch instead, as described below.
</Admonition>

## Restore into a Neon branch instead

If the container lacks an extension that Neon supports, restore into a temporary Neon branch. Create the branch, then add an empty database to it with [`neon databases create`](/docs/cli/databases) `--branch <branch> --name restore_check`. Add `--owner-name <role>` if the branch has more than one role. Get its direct connection string with [`neon connection-string`](/docs/cli/connection-string) `<branch> --database-name restore_check`. Pass that string to the script as `RESTORE_URL`, run `scripts/restore-check.sh` with the `s3://` path of the dump, and delete the branch when the check is done. The branch gets its own compute, so the restore doesn't compete with production for CPU.

## Summary

The part 2 workflow now checks each night's upload: it downloads the file it just stored, restores it into a temporary Postgres, and compares each table's row count with what the dump holds. A green run means the copy in S3 loaded into the test database and the row counts matched. Instant restore remains the quickest fix for mistakes inside the history window.

## Resources

- [Automate pg_dump backups](/docs/manage/backup-pg-dump-automate)
- [Part 1: Create an S3 bucket to store backups](/docs/manage/backups-aws-s3-backup-part-1)
- [Part 2: Automate with GitHub Actions](/docs/manage/backups-aws-s3-backup-part-2)
- [Backups with pg_dump](/docs/manage/backup-pg-dump)
- [Instant restore](/docs/postgres/backup-restore/branch-restore)
- [History window](/docs/postgres/backup-restore/history-window)
- [PostgreSQL documentation: pg_dump](https://www.postgresql.org/docs/current/app-pgdump.html)
- [PostgreSQL documentation: psql](https://www.postgresql.org/docs/current/app-psql.html)
- [GitHub Docs: the schedule event](https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows#schedule)

<NeedHelp/>
