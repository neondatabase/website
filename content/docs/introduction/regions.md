---
title: Regions
summary: >-
  Neon projects deploy to AWS regions. The region is fixed at project creation
  and cannot be changed afterward. Use this page to choose a region close to your
  application server, or to find NAT gateway IP addresses for outbound
  connection allowlists. To move data to a different region, create a new project
  there and migrate.
enableTableOfContents: true
isDraft: false
redirectFrom:
  - /docs/conceptual-guides/regions
  - /docs/manage/regions
updatedOn: '2026-11-21T12:35:41.819Z'
---

Neon offers project deployment in multiple AWS regions. To minimize latency between your Neon database and application, we recommend choosing the region closest to your application server.

Each Neon **project** exists in exactly one region. Your database runs in that region. **You cannot change the region** for an existing project. If you need your **data** in a different region, you **create a new Neon project** in that region and **migrate your database** there. You are not moving the project; region is fixed when the project is created.

## AWS regions

- AWS US East (N. Virginia): `aws-us-east-1`
- AWS US East (Ohio): `aws-us-east-2`
- AWS US West (Oregon): `aws-us-west-2`
- AWS Europe (Frankfurt): `aws-eu-central-1`
- AWS Europe (London): `aws-eu-west-2`
- AWS Asia Pacific (Singapore): `aws-ap-southeast-1`
- AWS Asia Pacific (Sydney): `aws-ap-southeast-2`
- AWS South America (São Paulo): `aws-sa-east-1`

## Azure regions

<AzureRegionsDeprecation/>

## Product availability

You can create a project in any region listed above, but not every backend product is available in every region yet. Postgres and Managed Better Auth run in all regions. Object Storage, Functions, the AI Gateway, and [Realtime](/docs/realtime/overview) are rolling out region by region.

| Region                           | Postgres | Managed Better Auth | Object Storage | Functions | AI Gateway | Realtime |
| :------------------------------- | :------: | :-----------------: | :------------: | :-------: | :--------: | :------: |
| `aws-us-east-1` (N. Virginia)    |    ✅    |         ✅          |       ✅       |    ✅     |     ✅     |    ✅    |
| `aws-us-east-2` (Ohio)           |    ✅    |         ✅          |       ✅       |    ✅     |     ✅     |    ✅    |
| `aws-us-west-2` (Oregon)         |    ✅    |         ✅          |       —        |     —     |     —      |    —     |
| `aws-eu-central-1` (Frankfurt)   |    ✅    |         ✅          |       ✅       |    ✅     |     ✅     |    ✅    |
| `aws-eu-west-2` (London)         |    ✅    |         ✅          |       —        |     —     |     —      |    —     |
| `aws-ap-southeast-1` (Singapore) |    ✅    |         ✅          |       ✅       |    ✅     |     ✅     |    ✅    |
| `aws-ap-southeast-2` (Sydney)    |    ✅    |         ✅          |       —        |     —     |     —      |    —     |
| `aws-sa-east-1` (São Paulo)      |    ✅    |         ✅          |       —        |     —     |     —      |    —     |

The AI Gateway is available on any plan with [prepaid credits](/docs/ai-gateway/prepaid-credits).

For the latest details and usage limits, see each product's overview: [Lakebase Postgres](/docs/postgres/overview), [Managed Better Auth](/docs/auth/overview), [Object Storage](/docs/storage/overview), [Functions](/docs/compute/functions/overview), [AI Gateway](/docs/ai-gateway/overview).

## Request a region

<RequestForm type="region" />

## Select a region for your Neon project

You can select the region for your Neon project during project creation. See [Create a project](/docs/manage/projects#create-a-project).

All branches and databases created in a Neon project are created in the region selected for the project.

<Admonition type="note">
After you select a region for a Neon project, it cannot be changed for that project. To run your database in a different region, create a **new** project there and migrate your data. See [Region migration](/docs/import/region-migration).
</Admonition>

## Check which region your project uses

To find the region an existing project runs in, use any of these:

- **Console:** open the project and check the **Project** panel on the **Overview** page. The region is listed in the **Region** row.
- **CLI:** run `neon projects list` or `neon projects get <project_id>`. The output includes the region ID (for example, `aws-us-east-2`).
- **Connection string:** the region is the segment before `.aws.neon.tech` in the hostname. For example, `us-east-2.aws.neon.tech` is AWS US East (Ohio).
- **API:** read the `region_id` field from `GET /projects/{project_id}`.

All branches and databases in a project share the project's region, so the project region is the region for everything inside it.

## NAT Gateway IP addresses

A NAT gateway has a public IP address that external systems see when private resources initiate outbound connections. Neon uses multiple IP addresses per region for this outbound communication, with the number varying by region. To ensure proper connectivity for setups such as replicating data to Neon, you should allow access to all the NAT gateway IP addresses associated with your Neon project's region.

If you are unsure of your project's region, see [Check which region your project uses](#check-which-region-your-project-uses).

<Admonition type="important" title="Keep your allowlist up to date">
Neon connects to external systems (for example, when replicating data into Neon from an external source) through NAT gateways, and adds NAT gateway IP addresses periodically as it expands capacity. If you allowlist Neon's outbound IPs on an external system and don't add the new addresses, those connections can fail intermittently, because Neon may route through a new IP your firewall hasn't allowed.

Allow **all** NAT gateway IP addresses listed for your project's region, not just the ones you connect through today, and add the new addresses to your allowlist after Neon expands a region. Expansions are announced in the [changelog](/docs/changelog).
</Admonition>

_NAT gateway IP lists last updated: November 16, 2026._

### AWS NAT Gateway IP Addresses

| Region               | NAT Gateway IP Addresses                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| :------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `aws-us-east-1`      | 100.25.69.105, 100.26.142.14, 100.30.82.73, 100.49.133.240, 100.50.65.216, 100.51.56.234, 100.56.36.16, 100.57.146.125, 100.57.146.156, 100.57.146.174, 100.57.146.193, 100.57.146.194, 100.57.146.196, 100.57.146.20, 100.57.146.203, 100.57.146.213, 100.57.146.22, 100.57.146.231, 100.57.146.235, 100.57.146.29, 100.57.146.40, 100.57.146.41, 100.57.146.61, 100.57.146.7, 100.57.146.71, 100.58.138.195, 100.60.103.89, 100.61.221.141, 13.219.161.141, 18.211.255.174, 18.215.104.21, 18.233.124.238, 23.23.0.232, 3.213.105.99, 3.213.96.50, 3.215.46.180, 3.220.221.222, 3.220.225.247, 3.220.64.214, 3.222.32.110, 3.225.140.235, 3.81.194.78, 3.91.130.130, 3.93.203.54, 32.193.167.21, 32.193.20.224, 32.196.179.35, 32.198.213.18, 32.199.39.215, 34.193.220.216, 34.197.57.145, 34.198.227.45, 34.199.194.48, 34.202.217.219, 34.224.137.41, 34.226.172.234, 34.233.170.231, 34.233.243.3, 34.235.208.170, 34.235.208.71, 34.235.42.99, 34.239.66.10, 35.168.244.148, 35.169.34.250, 35.170.12.67, 44.195.6.75, 44.206.116.254, 44.206.76.236, 44.207.191.162, 44.209.63.35, 44.212.153.181, 44.212.197.226, 44.214.123.25, 44.221.231.26, 50.17.232.215, 52.203.240.71, 52.203.31.78, 52.205.172.123, 52.205.179.214, 52.21.78.38, 52.4.26.44, 52.55.110.148, 52.6.163.215, 52.70.189.141, 52.70.242.229, 52.72.22.6, 52.73.235.120, 54.146.178.112, 54.146.212.225, 54.156.66.192, 54.158.31.163, 54.160.39.37, 54.172.132.182, 54.173.116.247, 54.197.227.141, 54.204.55.253, 54.205.208.153, 54.210.30.243, 54.225.186.135, 54.225.190.80, 54.236.248.73, 54.237.192.160, 54.82.237.132, 54.86.178.17, 54.88.155.118, 72.44.41.126, 98.84.215.244, 98.85.96.200, 98.87.212.88, 98.88.203.121, 98.88.212.99, 98.90.172.77, 98.90.4.167, 98.91.34.143 |
| `aws-us-east-2`      | 13.58.218.179, 16.58.110.124, 16.58.110.255, 16.58.110.55, 16.58.78.168, 16.59.182.226, 16.59.242.134, 16.59.254.197, 16.59.67.63, 18.116.233.216, 18.117.23.33, 18.117.39.4, 18.118.172.16, 18.118.228.124, 18.119.198.133, 18.119.21.3, 18.188.221.27, 18.189.209.105, 18.189.221.104, 18.190.115.7, 18.217.181.229, 18.218.224.116, 18.219.55.214, 18.220.57.29, 18.224.168.68, 18.224.238.162, 18.224.26.165, 18.225.188.55, 18.226.197.170, 18.227.101.127, 18.227.137.94, 18.227.138.172, 18.227.53.29, 3.128.125.142, 3.128.6.252, 3.129.145.179, 3.13.114.172, 3.131.221.179, 3.132.126.158, 3.133.42.168, 3.134.203.244, 3.135.156.130, 3.135.177.98, 3.139.144.249, 3.139.195.115, 3.139.7.20, 3.14.39.143, 3.141.218.87, 3.143.189.83, 3.143.90.29, 3.146.193.188, 3.146.251.119, 3.147.34.169, 3.150.222.149, 3.150.57.42, 3.150.90.85, 3.151.136.191, 3.151.182.111, 3.151.193.140, 3.151.209.139, 3.151.57.14, 3.16.227.37, 3.18.218.130, 3.19.194.45, 3.21.178.250, 3.21.225.88, 3.21.57.242, 3.22.45.111, 3.23.194.25, 52.14.237.223, 52.15.124.181, 52.15.165.218, 52.15.50.22, 52.15.67.98                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `aws-us-west-2`      | 184.32.127.134, 34.213.87.149, 35.155.141.113, 35.164.221.218, 35.81.108.172, 35.83.202.11, 44.229.51.71, 44.235.241.217, 44.236.56.140, 44.245.132.244, 44.255.125.141, 52.13.220.49, 52.32.22.241, 52.32.84.255, 52.37.48.254, 52.40.186.25, 52.40.99.9, 54.186.210.201, 54.213.57.47                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `aws-eu-central-1`   | 18.153.198.97, 18.156.24.144, 18.157.202.178, 18.158.27.131, 18.158.63.175, 18.159.15.226, 18.184.82.97, 18.185.247.229, 18.192.152.189, 18.192.200.167, 18.194.181.241, 18.196.18.71, 18.198.137.195, 3.120.216.35, 3.122.110.85, 3.122.126.22, 3.122.142.179, 3.122.49.6, 3.123.76.138, 3.124.70.9, 3.124.82.159, 3.125.214.237, 3.125.234.79, 3.125.243.227, 3.125.57.42, 3.126.104.76, 3.127.101.48, 3.127.13.64, 3.127.51.126, 3.66.63.165, 3.67.26.120, 3.69.245.56, 3.74.218.49, 3.75.79.55, 3.79.165.117, 3.79.211.200, 35.156.212.29, 35.157.100.242, 35.158.212.127, 35.158.79.127, 51.102.100.131, 52.57.110.56, 52.58.17.95, 54.93.82.216, 63.176.189.25, 63.176.236.186, 63.177.148.115, 63.181.154.218, 63.181.212.169, 63.181.222.221, 63.181.53.159, 63.182.111.227, 63.182.118.232, 63.182.177.224, 63.183.16.12, 63.183.171.185, 63.183.38.44, 63.183.46.134, 63.184.148.91, 63.184.208.180, 63.184.214.3, 63.184.241.74, 63.184.85.228, 63.185.11.51, 63.185.226.93, 63.185.233.67, 63.186.108.15, 63.186.14.220, 63.186.197.52, 63.186.82.13, 63.186.94.195, 63.187.135.62, 63.188.14.49, 63.188.151.173, 63.188.204.168                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `aws-eu-west-2`      | 13.135.118.99, 13.135.46.209, 16.60.68.174, 18.133.205.39, 18.134.194.79, 18.169.63.213, 3.10.42.8, 35.178.12.220, 52.56.191.86                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `aws-ap-southeast-1` | 13.213.177.117, 13.215.108.123, 13.215.52.240, 13.215.94.65, 13.228.45.172, 13.229.241.46, 13.250.216.32, 13.251.199.154, 18.136.184.152, 18.138.15.98, 18.138.155.57, 18.139.154.19, 18.139.156.176, 18.139.66.43, 18.140.146.148, 18.140.30.4, 18.141.120.105, 18.142.154.181, 18.142.176.97, 18.142.42.169, 18.142.99.112, 18.143.23.128, 3.0.221.17, 3.0.253.114, 3.1.147.11, 3.1.149.186, 3.1.239.32, 47.130.234.51, 47.131.172.51, 47.131.90.115, 52.220.104.111, 52.220.222.69, 52.220.224.111, 52.221.53.167, 52.74.190.151, 52.76.51.78, 52.77.36.157, 54.169.40.113, 54.251.60.246, 54.254.124.66, 54.254.50.26, 54.254.92.70, 54.255.161.23, 54.255.9.206, 56.10.27.206                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `aws-ap-southeast-2` | 13.237.134.148, 13.55.152.144, 15.134.57.202, 52.63.247.253, 54.153.185.87, 54.253.84.170                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `aws-sa-east-1`      | 177.71.176.208, 18.230.1.215, 52.67.111.132, 52.67.202.176, 54.207.221.89, 54.207.241.234, 54.232.117.41, 54.233.189.29, 56.126.102.242                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

### Azure NAT Gateway IP Addresses

| Region          | NAT Gateway IP Addresses                       |
| :-------------- | :--------------------------------------------- |
| `azure-eastus2` | 48.211.218.176, 48.211.218.194, 48.211.218.200 |
| `azure-gwc`     | 20.52.100.129, 20.52.100.208, 20.52.187.150    |
| `azure-westus3` | 20.38.38.171, 20.168.0.32, 20.168.0.77         |

<a id="move-project-data-to-a-new-region" aria-hidden="true"></a>

## Move your database to another region

A Neon project's region does not change after creation. To use another region, create a **new** project there and migrate your data. See **[Region migration](/docs/import/region-migration)** for paths, prerequisites, and steps.

<NeedHelp/>
