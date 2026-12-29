---
title: Glossary
summary: >-
  The Neon glossary defines platform-specific and Postgres terms including
  branch, Compute Unit (CU), WAL, autoscaling, pooled connection string, instant
  restore, and logical replication. Look up Neon concepts like scale-to-zero,
  Pageserver, history window, Safekeeper, or GB-month, or distinguish
  Neon-specific usage from standard Postgres terminology. Billing metrics,
  organization roles, branch types, and Control Plane operations are all
  defined here.
enableTableOfContents: true
redirectFrom:
  - /docs/conceptual-guides/glossary
  - /docs/cloud/concepts
updatedOn: '2026-12-29T13:14:51.003Z'
---

## Core Neon terms

The terms most Neon tasks depend on: the Neon object model and each product area. Each links to its full entry below.

**Structure**

- [Neon](#neon): The backend for apps and agents.
- [Organization](#organization): A shared account that lets a team manage projects, billing, and members together.
- [Project](#project): The top-level container for your app's backend: its branches, settings, Postgres database, and backend services.
- [Branch](#branch): An isolated copy of your data and backend services, similar to a Git branch.
- [Region](#region): The geographic location that hosts a Neon project's resources.

**Backend services**

- [Lakebase Postgres](#lakebase-postgres): The serverless Postgres database at the core of [Neon](#neon), built on the [lakebase architecture](#lakebase-architecture).
- [Managed Better Auth](#managed-better-auth): Neon's authentication service, built on Better Auth, that stores users and sessions in your database and branches with it.
- [Object Storage](#object-storage): Branch-aware file storage built into your Neon project, so each branch can have its own files.
- [Neon Functions](#neon-functions): Long-running serverless Node.js functions that you deploy to a branch, next to your data.
- [Realtime](#realtime): Neon's realtime service, with live SQL and reactive DX for building apps and agents on standard Postgres.
- [AI Gateway](#ai-gateway): A Neon service built into your project that gives your app one API for models from multiple AI providers.
- [Data API](#data-api): A REST interface to your Neon database, compatible with PostgREST, where Postgres roles and row-level security control access.
- [Lakebase Search](#lakebase-search): Vector, keyword, and hybrid search that runs inside your Lakebase Postgres database.

**Compute**

- [Compute](#compute): The Postgres server that runs your workloads in Neon, with its supporting components and extensions.
- [Compute Unit (CU)](#compute-unit-cu): A unit of compute capacity in Neon.
- [Autoscaling](#autoscaling): A Neon feature that adjusts a compute's resources with load, between a minimum and maximum size that you set.
- [Scale to Zero](#scale-to-zero): A Neon feature that suspends a compute after a period of inactivity, so an idle compute uses no compute resources.
- [Read replica](#read-replica): A read-only compute that uses the same storage as the branch's primary compute, so you can move read queries off the primary.

**Connecting**

- [Connection string](#connection-string): A string with the details for connecting to a database: role, password, compute hostname, and database name.
- [Connection pooling](#connection-pooling): A method of keeping a pool of database connections open for reuse. Neon uses PgBouncer in transaction mode.

**Data recovery**

- [Instant restore](#instant-restore): Restoring a branch's Postgres data to its state at an earlier point in time, using Neon's change history.
- [Snapshot](#snapshot): A point-in-time copy of a branch's schema and data.

**Tools**

- [Neon Console](#neon-console): The browser-based interface for managing Neon projects and resources.
- [Neon CLI](#neon-cli): The command-line tool for managing Neon projects, branches, and other resources, installed as the `neon` package.
- [Neon API](#neon-api): The Neon REST API, for any operation you can perform in the Neon Console.
- [Neon MCP Server](#neon-mcp-server): A Model Context Protocol server that lets AI assistants manage Neon projects, run queries, and make schema changes.

## Access token

See [Token](#token).

## Active hours

A legacy usage metric that counts the time a compute is active rather than suspended. It doesn't match invoices on usage-based plans, where compute is billed in [CU-hours](#cu-hours). See [Usage calculations](/docs/introduction/usage-calculations).

## Activity Monitor

A Neon process that watches a compute for activity, suspends it after a period of inactivity, and reactivates it when a connection arrives. See [Compute lifecycle](/docs/introduction/compute-lifecycle).

## Admin

An [organization](#organization) role with full access to all projects, permissions, invitations, and billing. Admins manage members, assign roles, and can delete the organization. See [Organizations](/docs/manage/organizations).

## Agent plan

A Neon plan for platforms that provision and manage databases for their users or agents at scale. See [Agent plan](/docs/introduction/agent-plan).

## AI Gateway

A Neon service built into your project that gives your app one API for models from multiple AI providers. See [AI Gateway](/docs/ai-gateway/overview).

## API

See [Neon API](#neon-api).

## API key

A secret token that authenticates requests to the [Neon API](#neon-api). See [Manage API keys](/docs/manage/api-keys).

## apply_config

A Neon [Control Plane](#control-plane) operation that applies a new configuration to a Neon object or resource. For example, creating, deleting, or updating Postgres roles and databases starts this operation. See [System operations](/docs/manage/operations).

## Archive storage

Cost-efficient storage where Neon moves branches that have been inactive for a while. See [Branch archiving](/docs/guides/branch-archiving).

## autoscaler-agent

A component of Neon's autoscaling system that collects metrics from compute VMs, makes scaling decisions, and requests the resources to carry them out. See [Autoscaling architecture](/docs/introduction/autoscaling-architecture).

## Autoscaling

A Neon feature that adjusts a compute's resources with load, between a minimum and maximum size that you set. See [Autoscaling](/docs/introduction/autoscaling).

## Availability Checker

A periodic load that the [Control Plane](#control-plane) generates to confirm that a compute can start and read and write data. It queries a system database, not your data. You can see these checks in the **System operations** view on the **Monitoring** page in the Neon Console.

## Backup branch

A branch that saves a branch's previous state when you restore it with [instant restore](#instant-restore). See [Instant restore](/docs/postgres/backup-restore/branch-restore).

## Branch

An isolated copy of your data and backend services, similar to a Git branch. Each branch has its own Postgres databases, schemas, tables, and roles, plus its own [Managed Better Auth](#managed-better-auth) users, [Object Storage](#object-storage) namespace, [Neon Functions](#neon-functions) deployments, [AI Gateway](#ai-gateway) endpoint, [Realtime](#realtime) setting, and [Data API](#data-api) configuration. You create a branch from the current or a past state of another branch, and connect to its database through its [compute](#compute). See [Branching](/docs/introduction/branching).

## Branch archiving

The automatic move of inactive branches to [archive storage](#archive-storage). See [Branch archiving](/docs/guides/branch-archiving).

## Branch expiration

A setting that deletes a [branch](#branch) automatically at a time you choose, so temporary branches clean themselves up. See [Branch expiration](/docs/guides/branch-expiration).

## Branching

A Neon feature that creates [branches](#branch), isolated copies of your data and backend services for development, testing, and other workflows. See [Branching](/docs/introduction/branching).

## Business plan

A legacy paid plan that's no longer offered. See [Neon plans](/docs/introduction/plans).

## check_availability

A Neon [Control Plane](#control-plane) operation, run by the [Availability Checker](#availability-checker), that checks that a branch's data is available and that a compute can start on it. Branches without a compute aren't checked. See [System operations](/docs/manage/operations).

## Child branch

A [branch](#branch) created from a [root branch](#root-branch) or another branch. The source branch is its parent branch.

## CI/CD

Continuous integration and continuous delivery or continuous deployment.

## Claimable Neon

A way for an agent to create a Neon project before the user has an account. The user can claim the project later to keep it. See [Claimable Neon](/docs/reference/claimable-neon).

## Collaborator

An [organization](#organization) role with no access by default. A Collaborator sees only the projects they're granted. See [Organizations](/docs/manage/organizations).

## Compute

The Postgres server that runs your workloads in Neon, with its supporting components and extensions. A branch can have one primary read-write compute and [read replica](#read-replica) computes, and you connect to a compute through its [compute endpoint](#compute-endpoint). See [Manage computes](/docs/manage/computes).

## Compute cache

A cache on the compute that holds frequently accessed data from storage, so queries avoid repeated storage reads. It spans Postgres [shared buffers](#shared-buffers) in memory and, on most compute sizes, a file cache on the compute's local disk. See [What is the compute cache?](/docs/extensions/neon#what-is-the-compute-cache).

## Compute endpoint

The network access point for a [compute](#compute), represented by a hostname such as `ep-cool-darkness-123456.us-east-2.aws.neon.tech`. See [Manage computes](/docs/manage/computes).

## Compute hours

See [CU-hours](#cu-hours).

## Compute lifecycle

The states a [compute](#compute) moves through, active and idle, including suspension after inactivity by [Scale to Zero](#scale-to-zero). See [Compute lifecycle](/docs/introduction/compute-lifecycle).

## Compute size

The number of [Compute Units (CU)](#compute-unit-cu) allocated to a compute, which sets its processing capacity. See [Compute size and autoscaling configuration](/docs/manage/computes#compute-size-and-autoscaling-configuration).

## Compute Unit (CU)

A unit of compute capacity in Neon. Each CU allocates about 4 GB of RAM, with matching CPU and local SSD resources, and resources scale linearly with CU. See [Compute size and autoscaling configuration](/docs/manage/computes#compute-size-and-autoscaling-configuration).

## Concurrently active compute limit

A per-project limit on how many computes can run at the same time on non-default branches, which protects against accidental surges. Computes on the [default branch](#default-branch) don't count. When a project reaches the limit, new computes stay suspended and connections to them fail. See [Concurrently active compute limit](/docs/manage/computes#concurrently-active-compute-limit).

## Connection pooling

A method of keeping a pool of database connections open for reuse. Neon uses PgBouncer in transaction mode. See [Connection pooling](/docs/connect/connection-pooling).

## Connection string

A string with the details for connecting to a database: role, password, compute hostname, and database name. You can copy one from **Connect** in the Neon Console. See [Connect from any application](/docs/connect/connect-from-any-app).

## Console

See [Neon Console](#neon-console).

## Context file

A `.neon` JSON file that stores the project and organization the Neon CLI uses by default, so you don't pass `--project-id` or `--org-id` each time. [`neon link`](/docs/cli/link) creates it. The CLI looks for it in the current directory, then in each parent directory up to your home directory.

## Control Plane

The part of Neon's architecture that manages projects, computes, and storage, and runs system operations such as starting and suspending computes. See [Architecture overview](/docs/introduction/architecture-overview).

## Copy-on-write

A technique for copying data efficiently, where copies share data until it's written. When you create a [branch](#branch), parent and child share the same physical data, and Neon copies a portion only when a write changes it.

## create_branch

A Neon [Control Plane](#control-plane) operation that creates a branch in a project. See [System operations](/docs/manage/operations).

## create_timeline

A Neon [Control Plane](#control-plane) operation that sets up storage and creates the default branch when you create a [project](#project). See [System operations](/docs/manage/operations).

## CU-hours

A usage metric for compute: the compute size in CU multiplied by the hours it runs. For example, a 0.25 CU compute that runs for 4 hours uses 1 CU-hour. See [Neon plans](/docs/introduction/plans).

## Data API

A REST interface to your Neon database, compatible with PostgREST, where Postgres roles and row-level security control access. See [Data API](/docs/data-api/overview).

## Data transfer

See [Public network transfer](#public-network-transfer).

## Data-at-rest encryption

Encryption of stored data so it's unreadable without a key. Neon stores data on NVMe SSD volumes, encrypted with AES-256 in a hardware module on the instance. See [Data-at-rest encryption](/docs/security/compliance#data-at-rest-encryption).

## Database

A named collection of database objects. A Neon project starts with a database named `neondb`, and it can hold more. You can't change system databases such as `postgres`, `template0`, and `template1`.

## Database branching

See [Branching](#branching).

## Decoder plugin

A Postgres logical replication component that decodes WAL entries into a format the subscriber understands, such as `pgoutput` (the default) or `wal2json`. See [Postgres logical replication concepts](/docs/guides/logical-replication-concepts).

## Default branch

The [branch](#branch) Neon uses as the parent when you create a branch without naming one. A project's [root branch](#root-branch) starts as the default branch. You can change the default branch, but you can't delete it. See [Default branch](/docs/manage/branches#default-branch).

## Default organization

The organization the Neon CLI uses when you don't pass `--org-id`, stored in a [context file](#context-file). Set it with [`neon link`](/docs/cli/link), or save one when the CLI asks you to choose an organization.

## delete_tenant

A Neon [Control Plane](#control-plane) operation that deletes stored data when you delete a project. See [System operations](/docs/manage/operations).

## Editor

An [organization](#organization) role with access to all projects that can't change organization settings, delete projects, or transfer them out of the organization. Formerly called Member. See [Organizations](/docs/manage/organizations).

## Egress

See [Public network transfer](#public-network-transfer).

## Endpoint ID

A string that identifies a [compute endpoint](#compute-endpoint), such as `ep-calm-flower-a5b75h79`. It always starts with `ep-`, and you can find it on the branch's page in the Neon Console. See [Manage computes](/docs/manage/computes).

## Enterprise plan

A legacy paid plan offered by Neon. See [Neon plans](/docs/introduction/plans).

## Free plan

A Neon plan with no monthly cost that includes usage allowances. See [Neon plans](/docs/introduction/plans).

## Function trigger

A cron schedule or an [Object Storage](#object-storage) event that makes Neon call one of your [Neon Functions](#neon-functions) with an HTTP POST. See [Function Triggers](/docs/compute/functions/triggers/overview).

## GB-month

A unit of storage usage: 1 gigabyte stored for one month. Storing 10 GB for a full month is 10 GB-months, and storing it for half a month is 5 GB-months. See [Usage calculations](/docs/introduction/usage-calculations).

## High Availability

Neon's design for keeping your database available when infrastructure fails, including WAL replicated across availability zones by [Safekeepers](#safekeeper). See [High Availability](/docs/introduction/high-availability).

## History

The record of data changes for all branches in a project, which powers [instant restore](#instant-restore) and [Time Travel](#time-travel). Your [history window](#history-window) sets how long Neon keeps it.

## History window

The project setting, under **Settings** > **Postgres** in the Neon Console, that controls how long Neon keeps change [history](#history). It sets how far back [instant restore](#instant-restore) and [Time Travel](#time-travel) can reach, and it affects history storage on your bill. See [History window](/docs/postgres/backup-restore/history-window).

## Import Data Assistant

A Neon Console tool that imports an existing Postgres database into Neon from its connection string. See [Import Data Assistant](/docs/import/import-data-assistant).

## Instant restore

Restoring a branch's Postgres data to its state at an earlier point in time, using Neon's change [history](#history). [Object Storage](#object-storage) buckets and objects stay as they are. How far back you can go depends on your [history window](#history-window). See [Instant restore](/docs/postgres/backup-restore/branch-restore).

## IP Allow

A Neon feature that blocks Postgres connections from IP addresses that aren't on the project's [IP allowlist](#ip-allowlist). It doesn't apply to other Neon services, such as the Data API or Object Storage. See [IP Allow](/docs/introduction/ip-allow).

## IP allowlist

The list of IP addresses and ranges that [IP Allow](#ip-allow) lets connect to a project. See [Configure IP Allow](/docs/manage/projects#configure-ip-allow).

## Lakebase architecture

A database architecture that separates compute from storage and keeps data on cloud object storage. It's what lets Neon branch, scale, and recover data quickly. See [Architecture overview](/docs/introduction/architecture-overview).

## Lakebase Postgres

The serverless Postgres database at the core of [Neon](#neon), built on the [lakebase architecture](#lakebase-architecture). See [Why Neon?](/docs/get-started/why-neon).

## Lakebase Search

Vector, keyword, and hybrid search that runs inside your [Lakebase Postgres](#lakebase-postgres) database. See [Lakebase Search](/docs/ai/lakebase-search).

## Launch plan

A usage-based Neon plan for startups and growing teams. See [Neon plans](/docs/introduction/plans).

## Live migration

A hypervisor feature, used by Neon's autoscaling, that moves a running VM to another host with minimal interruption. See [Autoscaling architecture](/docs/introduction/autoscaling-architecture).

## Live SQL

Queries that clients subscribe to, so their results update in realtime as data changes. [Realtime](#realtime) provides them on standard Postgres. See [Live SQL queries](/docs/introduction/live-sql-queries).

## Live SQL API

The WebSocket API that [Realtime](#realtime) uses to deliver [Live SQL](#live-sql) subscriptions to clients. Use the Realtime clients rather than building on the protocol directly. See [How Realtime works](/docs/realtime/how-it-works).

## Logical data size

The size of a Postgres database, including its tables, indexes, views, and stored procedures. For a branch, it's the total logical size of all databases on the branch.

## Logical replication

A method of replicating data between databases or platforms by sending transactional changes (`INSERT`, `UPDATE`, `DELETE`) instead of the whole database, so you can replicate selected tables or rows. See [Logical replication](/docs/guides/logical-replication-guide).

## LSN

Log Sequence Number. A byte offset to a location in the [WAL stream](#wal-stream). You can create a Neon branch with data up to a specific LSN.

## Managed Better Auth

Neon's authentication service, built on Better Auth, that stores users and sessions in your database and branches with it. See [Managed Better Auth](/docs/auth/overview).

## Member

Former name for the [Editor](#editor) organization role.

## Monitoring page

The page in the Neon Console with graphs of system and database metrics for a compute. See [Monitoring page](/docs/introduction/monitoring-page).

## Neon

The backend for apps and agents. Includes Lakebase Postgres, Managed Better Auth, Data API, [AI Gateway](/docs/ai-gateway/overview), [Object Storage](/docs/storage/overview), and [Functions](/docs/compute/functions/overview). Lakebase Postgres is serverless, with autoscaling, branching, instant restore, and scale-to-zero. For more information, see [Why Neon?](/docs/get-started/why-neon).

## Neon API

The Neon REST API. Any operation you can perform in the Neon Console, you can also perform with the API. See [Neon API](/docs/reference/api).

## Neon CLI

The command-line tool for managing Neon projects, branches, and other resources, installed as the `neon` package. See [Neon CLI](/docs/cli).

## Neon Console

The browser-based interface for managing Neon projects and resources.

## Neon Free plan

See [Free plan](#free-plan).

## Neon Functions

Long-running serverless Node.js functions that you deploy to a [branch](#branch), next to your data. See [Neon Functions](/docs/compute/functions/overview).

## Neon MCP Server

A Model Context Protocol server that lets AI assistants manage Neon projects, run queries, and make schema changes. See [Neon MCP Server](/docs/ai/neon-mcp-server).

## Neon org

See [Organization](#organization).

## Neon Proxy

A Neon component that sits between connecting clients and the computes where Postgres runs. It handles connection routing, authentication, and metrics collection.

## Neon serverless driver

The `@neondatabase/serverless` JavaScript driver for connecting to Neon over HTTP or WebSockets from serverless and edge environments. See [Neon serverless driver](/docs/serverless/serverless-driver).

## Neon Twin

A full or partial copy of a production or staging database, kept in sync, for isolated development. See [Neon Twin](/docs/guides/neon-twin-intro).

## Neon user

The account that signs in to Neon with an email, GitHub, Google, or partner account, and creates and manages projects and their resources.

## NeonVM

A QEMU-based tool that Neon uses to create and manage compute VMs in Kubernetes, so compute resources can be allocated and released. See [Autoscaling architecture](/docs/introduction/autoscaling-architecture).

## Non-default branch

Any branch in a Neon project that isn't the [default branch](#default-branch). See [Non-default branch](/docs/manage/branches#non-default-branch).

## Object Storage

Branch-aware file storage built into your Neon project, so each [branch](#branch) can have its own files. See [Object Storage](/docs/storage/overview).

## Organization

A shared account that lets a team manage projects, billing, and members together. Roles such as [Admin](#admin), Editor, Viewer, and [Collaborator](#collaborator) set what each member can do. See [Organizations](/docs/manage/organizations).

## Page

An 8 KB unit of data, the smallest unit Postgres uses to store tables and indexes on disk. In Neon, a page is also the smallest unit of data on a [Pageserver](#pageserver). See [Database Page Layout](https://www.postgresql.org/docs/current/storage-page-layout.html) in the PostgreSQL documentation.

## Pageserver

A storage component of Neon's lakebase architecture that reads WAL records from [Safekeepers](#safekeeper), stores them as immutable files, and uploads them to cloud storage. It can rebuild any version of a [page](#page) within your [history window](#history-window). See [Architecture overview](/docs/introduction/architecture-overview).

## Paid plan

A paid Neon plan. See [Neon plans](/docs/introduction/plans).

## Passwordless authentication

Connecting to Neon without entering a password. See [Passwordless auth](/docs/connect/passwordless-connect).

## Peak usage

The highest amount of storage you used during a billing period. It applies to pre-2025 custom contracts, where extra storage is billed by peak usage. See [Monitor usage](/docs/introduction/monitor-usage).

## Point-in-time restore (PITR)

Restoring data to a specific moment in the past using Write-Ahead Log (WAL) records. Neon provides it through [instant restore](#instant-restore).

## Pooled connection string

A connection string whose hostname includes `-pooler`, which sends connections to a pooled port on the [Neon Proxy](#neon-proxy). Use it for many concurrent connections, such as from serverless functions. In the Neon Console, **Connect** shows it when the **Connection pooling** toggle is on. See [Connection pooling](/docs/connect/connection-pooling).

## Postgres role

An entity that can own database objects and has privileges to perform database actions. Each project starts with a `neondb_owner` role that owns the `neondb` database. Roles created in the Neon Console or API, or with `neon roles create` unless you pass `--access`, get the [`neon_superuser`](/docs/manage/roles#the-neonsuperuser-role) role, while roles created with SQL get standard Postgres privileges. See [Manage database access](/docs/manage/database-access).

## PostgreSQL

An open-source relational database management system (RDBMS) emphasizing extensibility and SQL compliance.

## Prepaid credits

Credits you buy in advance to pay for [AI Gateway](#ai-gateway) usage. See [Prepaid credits](/docs/ai-gateway/prepaid-credits).

## Private Networking

A Neon feature that connects your app to Neon databases through AWS PrivateLink, so traffic stays off the public internet. See [Private Networking](/docs/guides/neon-private-networking).

## Project

The top-level container for your app's backend: its branches, settings, [Lakebase Postgres](#lakebase-postgres) database, and backend services such as [Managed Better Auth](#managed-better-auth), [Object Storage](#object-storage), [Neon Functions](#neon-functions), the [AI Gateway](#ai-gateway), [Realtime](#realtime), and the [Data API](#data-api). Each branch has its own primary [compute](#compute) and can have [read replicas](#read-replica). An [organization](#organization) can have multiple projects. See [Manage projects](/docs/manage/projects).

## Project collaboration

Project sharing, a deprecated way to give other Neon users access to a single project. To give someone limited access, add them to your organization as a [Collaborator](#collaborator) and grant them per-project permissions. See [Organizations](/docs/manage/organizations).

## Project ID

A string that identifies a Neon project, such as `cool-forest-86753099`. You can find it under **Settings** in the Neon Console, or in the Console URL for the project.

## Project permissions

Per-project grants that give an organization member more access to a specific project than their organization role allows. See [User permissions](/docs/manage/user-permissions).

## Project storage

The total volume of data stored in your Neon project.

## Prorate

Charging for part of a billing period instead of the full amount, for example when extra storage is added partway through a month.

## Protected branches

A Neon feature that guards a [branch](#branch) that holds production or sensitive data. A protected branch can't be deleted or reset, isn't archived, and gives new Postgres role passwords to branches created from it. See [Protected branches](/docs/guides/protected-branches).

## Proxy

See [Neon Proxy](#neon-proxy).

## Public network transfer

A usage metric for the data sent over the public internet in a billing period, from your databases, Object Storage, and Neon Functions. Also called egress. See [Neon plans](/docs/introduction/plans).

## Publisher

In logical replication, the database where changes occur and that sends them to one or more [subscribers](#subscriber). A Neon database can act as a publisher. See [Logical replication](/docs/guides/logical-replication-guide).

## Reactive DX

A development model where an app binds its client to live data, and the system handles data transfer and synchronization. [Realtime](#realtime) brings it to standard Postgres. See [Reactivity](/docs/introduction/reactivity).

## Read replica

A read-only compute that uses the same storage as the branch's primary compute, so you can move read queries off the primary. See [Read replicas](/docs/introduction/read-replicas).

## Realtime

Neon's realtime service, with [live SQL](#live-sql) and [reactive DX](#reactive-dx) for building apps and agents on standard Postgres. See [Realtime](/docs/realtime/overview).

## Region

The geographic location that hosts a Neon project's resources. See [Regions](/docs/introduction/regions).

## Replication slot

In logical replication, a record on the publisher that tracks replication progress, so WAL isn't removed before the subscriber has received it. See [Postgres logical replication concepts](/docs/guides/logical-replication-concepts).

## Reset from parent

An operation that replaces a child branch's databases and [Object Storage](#object-storage) buckets with the latest state of its parent branch, discarding changes on the child. See [Reset from parent](/docs/guides/reset-from-parent).

## Root branch

A branch with no parent. Each project starts with one, named `production` in the Console or `main` from the API and CLI, which is also the [default branch](#default-branch). [Backup branches](#backup-branch) and [schema-only branches](#schema-only-branch) are also root branches. See [Root branch](/docs/manage/branches#root-branch).

## Safekeeper

A component of Neon's lakebase architecture that makes database changes durable. Postgres streams WAL records to Safekeepers, and a Paxos-based quorum stores each committed transaction on most of them, across availability zones. See [Architecture overview](/docs/introduction/architecture-overview).

## Scale plan

A Neon plan for scaling production workloads. See [Neon plans](/docs/introduction/plans).

## Scale to Zero

A Neon feature that suspends a compute after a period of inactivity, so an idle compute uses no compute resources. A suspended compute starts again when a connection arrives. See [Scale to Zero](/docs/introduction/scale-to-zero).

## Schema Diff

A Neon feature that compares database schemas between branches, for debugging, code review, and team collaboration. See [Schema Diff](/docs/guides/schema-diff).

## Schema-only branch

A [root branch](#root-branch) that copies only the database schema from a source branch, without its data. Use it to work with the structure of a database that holds sensitive data. See [Schema-only branches](/docs/guides/branching-schema-only).

## Scoped credential

A credential tied to a [branch](#branch) and limited to its scopes, such as Object Storage, AI Gateway, or function invocation, for your running app to use. See [Credentials & access](/docs/concepts/credentials-access).

## Serverless

A cloud development model for building and running applications without managing servers.

## Shared buffers

A Postgres memory area that caches data blocks from storage, so frequently accessed data doesn't have to be read again. In Neon, `shared_buffers` is the in-memory tier of the [compute cache](#compute-cache), and its value [differs by compute size](/docs/reference/compatibility#parameter-settings-that-differ-by-compute-size).

## Snapshot

A point-in-time copy of a branch's schema and data. Snapshots work on [root branches](#root-branch), and on child branches if your account supports them. See [Backup & restore](/docs/guides/backup-restore).

## SNI

Server Name Indication. A TLS extension that lets a client name the hostname it wants at the start of a TLS handshake. Neon uses SNI to route connections, so clients that don't send it must pass the [endpoint ID](#endpoint-id) in the connection options.

## SQL Editor

A feature of the Neon Console for running queries on a Neon database. It also saves queries, keeps query history, and explains and analyzes queries.

## start_compute

A Neon [Control Plane](#control-plane) operation that starts a compute when an event or action needs it, such as a connection to a suspended compute. See [System operations](/docs/manage/operations) and [Compute lifecycle](/docs/introduction/compute-lifecycle).

## Storage

Where Neon keeps your data: Pageservers for recently used data, and cloud object storage for durability. Also a usage metric for the data and [history](#history) stored in a project. See [Neon plans](/docs/introduction/plans).

## Subscriber

In logical replication, the database or platform that receives changes from the [publisher](#publisher) and applies them to its own data. A Neon database can act as a subscriber or a publisher. See [Logical replication](/docs/guides/logical-replication-guide).

## Subscription

The subscriber side of logical replication: a connection to the publisher that subscribes to one or more publications to receive changes. See [Postgres logical replication concepts](/docs/guides/logical-replication-concepts).

## suspend_compute

A Neon [Control Plane](#control-plane) operation that suspends a compute after a period of inactivity. See [System operations](/docs/manage/operations) and [Compute lifecycle](/docs/introduction/compute-lifecycle).

## tenant_attach

A Neon [Control Plane](#control-plane) operation that attaches a Neon project to storage. See [System operations](/docs/manage/operations).

## tenant_detach

A Neon [Control Plane](#control-plane) operation that detaches a project from storage after it has been idle for an extended period. See [System operations](/docs/manage/operations).

## tenant_reattach

A Neon [Control Plane](#control-plane) operation that reattaches a detached project to storage when the project receives a request. See [System operations](/docs/manage/operations).

## Time Travel

A Neon feature that lets you connect to any point in time within your [history window](#history-window) and run queries against your data as it was then. See [Time Travel](/docs/postgres/backup-restore/time-travel-assist).

## Token

An access token that authenticates you to the [Neon API](#neon-api), generated when you create an [API key](#api-key). See [Manage API keys](/docs/manage/api-keys).

## Unpooled connection string

A connection string that connects directly to your compute, without [connection pooling](#connection-pooling). Direct connections count toward the compute's `max_connections` limit. In the Neon Console, **Connect** shows it when the **Connection pooling** toggle is off. See [How to size your compute](/docs/manage/computes#how-to-size-your-compute).

## User

See [Neon user](#neon-user) and [Postgres role](#postgres-role).

## Viewer

An [organization](#organization) role with read-only access to organization and project metadata. A Viewer can create projects but can't see connection strings or run SQL on projects they didn't create. See [Organizations](/docs/manage/organizations).

## vm-monitor

A program that runs inside the compute VM alongside Postgres. It asks the [autoscaler-agent](#autoscaler-agent) for more resources and checks that a proposed downscale leaves enough memory.

## WAL

See [Write-Ahead Logging (WAL)](#write-ahead-logging-wal).

## WAL receiver

In logical replication, the process on the subscriber that receives the replication stream (decoded WAL data) and applies the changes to the subscriber's database. See [Postgres logical replication concepts](/docs/guides/logical-replication-concepts).

## WAL sender

In logical replication, the process on the publisher that reads the WAL and sends the relevant changes to the subscriber. See [Postgres logical replication concepts](/docs/guides/logical-replication-concepts).

## WAL stream

The stream of data written to the Write-Ahead Log (WAL) as transactions are processed.

## Working set

The data and indexes a workload uses most often, which ideally fit in memory for fast access. See [How to size your compute](/docs/manage/computes#how-to-size-your-compute) to choose a minimum compute size that holds your working set.

## Write-Ahead Logging (WAL)

A standard Postgres mechanism that makes your data durable by logging every change before it's applied. Neon relies on WAL to separate storage and compute, and for features such as branching and instant restore. In logical replication, the WAL is the source of the changes that get replicated.

## Written data

A legacy usage metric for the volume of data written from compute to storage in a billing period. It's billed only on custom contracts signed before 2025. See [Monitor usage](/docs/introduction/monitor-usage).
