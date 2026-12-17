---
title: Neon keeps getting better, hardware included
description: >-
  Why a serverless architecture lets us upgrade the servers under your Postgres,
  and what the newest generation delivers
excerpt: >-
  Serverless Lakebase Postgres on Neon is rolling out a new generation of
  compute across the fleet. Computes that moved to it did the same work with
  about 20% less CPU.
date: '2026-12-17T12:00:00'
category: engineering
categories:
  - engineering
authors:
  - david-wein
  - lassi-polonen
cover:
  image: https://cdn.neonapi.io/public/images/pages/blog/neon-keeps-getting-better-hardware-included/cover.jpg
  alt: Server chip labeled more throughput next to the post title, Neon keeps getting better, hardware included
isFeatured: false
seo:
  title: 'Neon compute upgrades: new hardware, 20% less CPU - Neon'
  description: >-
    Lakebase Postgres computes on Neon are moving to a new generation of
    servers: about 20% less CPU per unit of work and up to 1.5x TPROC-C throughput.
  keywords: []
  noindex: false
  ogTitle: Neon keeps getting better, hardware included - Neon
  ogDescription: >-
    Lakebase Postgres computes on Neon are moving to a new generation of
    servers: about 20% less CPU per unit of work and up to 1.5x TPROC-C throughput.
  image: null
---

**Summary**

- Serverless Lakebase Postgres on Neon is rolling out a new generation of compute across the fleet
- Computes that moved to it did the same work with about 20% less CPU
- No resizing, migration, or configuration change: it arrives during your next scheduled maintenance window

When you create a project on Lakebase, you get a branch with an endpoint backed by a compute: Postgres running with some number of compute units (CU) that scale up and down with your load. It is natural to picture that as a machine. It is closer to a promise of capacity. You choose how much you need, and we decide where it runs.

That distinction lets us do something that is hard on a traditional Postgres server: we continuously improve the infrastructure under your database without asking you to do anything. This post covers why that works, what we are rolling out now, and what we have measured so far.

## Why upgrades are simple in a serverless architecture

On a traditional Postgres server, the data lives on a disk attached to the machine, and that decides how every upgrade goes. A minor version is a restart. An operating system patch is a maintenance window. Moving to newer hardware is a project: provision a new machine, build a replica, wait for it to catch up, and fail over. Every step moves data, and moving data is slow and risky.

In the [lakebase architecture](https://neon.com/docs/introduction/architecture-overview), the compute does not hold your data. Storage is a separate, durable service, and the compute is a Postgres process with a cache in front of it. A compute can be stopped and started on a different machine, and the new one reads the pages it needs from storage. Each time an idle compute scales to zero and wakes up, our control plane starts it fresh on a server chosen by our placement algorithm.

Once "start a compute" and "move a compute" are the same operation, upgrading what runs underneath is a handoff rather than a migration. Computes that have scaled to zero simply start fresh on a newer server, as described above. For always-on computes, during your [maintenance window](https://neon.com/docs/manage/updates) we create a new compute attached to the same storage, [prewarm its cache](https://neon.com/blog/prewarming), and fail over connections.

Everything we ship takes this path: Postgres minor versions, security patches, changes to how the compute caches data, and new generations of the servers that computes run on.

## What is rolling out now

We are rolling out a new generation of AWS instances that run our computes across the Neon fleet. As endpoints are updated in their maintenance windows, they move to the newer servers. Compute units are the same size and the same price, and nothing you configured changes.

These new instances offer better throughput-per-core, decreasing the number of CPU cycles needed to run your workload and improving the achievable top end performance. On a 16 CU endpoint, we saw up to 50% higher throughput at high concurrency in the HammerDB TPROC-C benchmark.

## What we measured

**Same compute, before and after.** The cleanest comparison is a compute against itself. Across thousands of real customer computes, we compared the CPU each spent per unit of database work before and after the move. The workload is its own control.

| CPU per unit of work (median change) | Change |
| :----------------------------------- | :----- |
| Per buffer hit                       | -20.7% |
| Per row written                      | -16.6% |
| Per WAL byte                         | -16.8% |

Less CPU per unit of work matters on Neon because computes [autoscale](https://neon.com/docs/introduction/autoscaling) partly on CPU load. A workload that needed 3 CU to stay responsive can need less to do the same job. For a steady workload that is headroom. For a variable one it can mean a smaller average compute if your autoscaling is being driven by CPU load instead of memory load.

**Throughput at fixed latency.** We ran HammerDB TPROC-C (250 warehouses, 16 CUs with 64 GB RAM, same Postgres build) on a compute on the previous generation and a compute on the new generation, sweeping from 4 to 256 connections.

| Connections | Previous NOPM | New NOPM | Ratio | Previous p95 | New p95 |
| :---------- | :------------ | :------- | :---- | :----------- | :------ |
| 64          | 375K          | 453K     | 1.21x | 7.4 ms       | 6.1 ms  |
| 96          | 427K          | 575K     | 1.35x | 10.4 ms      | 7.2 ms  |
| 128         | 438K          | 631K     | 1.44x | 14.1 ms      | 8.9 ms  |

![Chart: HammerDB TPROC-C throughput on a 16 CU compute at 64, 96, and 128 connections. The new generation reaches 453K, 575K, and 631K new orders per minute against 375K, 427K, and 438K on the previous generation](https://cdn.neonapi.io/public/images/pages/blog/neon-keeps-getting-better-hardware-included/tprocc-throughput.png)

![Chart: HammerDB TPROC-C new-order p95 latency on a 16 CU compute at 64, 96, and 128 connections. The new generation stays at 6.1, 7.2, and 8.9 ms while the previous generation climbs from 7.4 to 10.4 to 14.1 ms](https://cdn.neonapi.io/public/images/pages/blog/neon-keeps-getting-better-hardware-included/tprocc-p95-latency.png)

At high concurrency the new generation delivered up to 1.5x the throughput, with lower new-order p95 latency at every step from 64 connections up. The previous generation levelled off at roughly 427K to 438K from 96 connections.

The cause is CPU load. As concurrency climbs, a 16 CU compute runs out of CPU and the load average rises far above the number of cores. Under that load, backends hold locks longer and wait longer for log flush responses, so each commit takes longer and latency climbs. The new generation does the same work with less CPU, so it reaches that point later.

| Connections | Previous load average | New load average |
| :---------- | :-------------------- | :--------------- |
| 64          | 18.7                  | 9.1              |
| 96          | 36.6                  | 19.2             |
| 128         | 55.4                  | 36.2             |

![Chart: Linux 1-minute load average during HammerDB TPROC-C on a 16 CU compute. The new generation runs at 9.1, 19.2, and 36.2 at 64, 96, and 128 connections against 18.7, 36.6, and 55.4 on the previous generation](https://cdn.neonapi.io/public/images/pages/blog/neon-keeps-getting-better-hardware-included/tprocc-load-average.png)

Load average is the Linux 1-minute load average.

The wait profile shows the effect. Contention on the WAL locks was roughly half as large through 128 connections (4.6% of wait time against 10.8%), and the wait for each commit to be acknowledged was about 31% shorter at 128 connections (2.5 ms against 3.6 ms).

Benchmark results depend on workload, compute size, and concurrency. Workloads that keep the CPU lightly loaded, such as small computes or low concurrency, will see smaller improvements, while larger and busier ones see the most.

## What this means for you

The point is not any one generation of hardware, because that will change again. Because a Lakebase compute holds no data, we can keep moving it onto better infrastructure, and you keep the gains without a migration, a maintenance project, or a change to your bill. The same maintenance-window update that moved your compute to the new servers will carry the next Postgres minor version and the next improvement to how your compute caches data.

## Try it

You can run Lakebase Postgres in two places, with the same engine in different surroundings:

- On [Neon](https://neon.com), as backend primitives for developers, startups, and agent platforms
- On [Databricks](https://www.databricks.com/product/lakebase), integrated with Unity Catalog governance, lakehouse analytics, notebooks, and AI workflows

Start a project, and the compute you get will already be the newest we have.
