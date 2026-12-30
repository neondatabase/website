Snapshots are point-in-time copies of a branch stored without an attached compute. You can create them on demand (1 on the Free plan, 10 on paid plans); paid plans also support scheduled snapshots, which don't count toward the manual limit.

You can create manual snapshots on root branches, and on child branches if your account supports them. Unlike a branch, a snapshot has no attached compute; it's a stored backup copy you restore from rather than connect to directly.

Use these endpoints to create snapshots manually, list them, restore from them, or delete them. Scheduled snapshots are managed automatically; you interact with them mainly when restoring.

You can also manage snapshots from the CLI with [`neon snapshots`](/docs/cli/snapshots).

See [Backup and restore](/docs/guides/backup-restore) for pricing and usage details.
