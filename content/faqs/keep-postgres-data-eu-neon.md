---
title: 'Can I keep my Postgres data in the EU with Neon?'
subtitle: "Yes. Create your Neon project in AWS Europe (Frankfurt), aws-eu-central-1, and your Postgres database, with every branch, runs there. A project's region can't change later."
createdAt: '2026-12-07T00:00:00.000Z'
updatedOn: '2026-12-07T16:00:28.768Z'
isDraft: false
previousLink:
  title: 'How do I keep LLM API keys out of preview deployments and CI?'
  slug: keep-llm-api-keys-out-of-preview-deployments-ci
nextLink:
  title: 'How do I keep Postgres metadata in sync with files in a bucket?'
  slug: keep-postgres-metadata-in-sync-with-bucket
---

Yes. Pick AWS Europe (Frankfurt), `aws-eu-central-1`, when you create a Neon project, and your Postgres database runs in that region, along with every branch and database in the project ([regions](/docs/introduction/regions)). Frankfurt runs all of Neon's backend products, so Managed Better Auth, Object Storage, Functions, and Realtime run in the same region as your database. The AI Gateway is available there too, but Jev is hosted by TypeSafe AI in the United States, and OpenAI and Anthropic may retain some requests for safety purposes ([AI Gateway data retention](/docs/ai-gateway/data-retention)). For the UK, AWS Europe (London), `aws-eu-west-2`, runs Postgres and Managed Better Auth. Neon adheres to GDPR, and the Databricks DPA covers personal data it processes for you ([Does Neon offer a DPA, and is it GDPR compliant?](/faqs/neon-dpa-gdpr-compliance)).

## Which Neon products run in the European regions?

| Region                         | Postgres | Managed Better Auth | Object Storage | Functions | AI Gateway | Realtime |
| :----------------------------- | :------: | :-----------------: | :------------: | :-------: | :--------: | :------: |
| `aws-eu-central-1` (Frankfurt) |   Yes    |         Yes         |      Yes       |    Yes    |    Yes     |   Yes    |
| `aws-eu-west-2` (London)       |   Yes    |         Yes         |       No       |    No     |     No     |    No    |

Source: [regions](/docs/introduction/regions), which lists every region and product, with support expanding region by region. You can also [request a region](/docs/introduction/regions#request-a-region).

## Does any of my data leave the region I pick?

Some can. Your Postgres database runs in your project's region ([regions](/docs/introduction/regions)), but some services Neon relies on run elsewhere:

- **Grafana Labs**, in the United States, for infrastructure services ([Neon Platform Terms](/platform-terms), section 3.2).
- **Other subprocessors**, whose processing location may be their own country or your end users' location, and Databricks affiliates that provide support ([Databricks subprocessor list](https://www.databricks.com/legal/databricks-subprocessors)).
- **AI Gateway requests to Jev**, which TypeSafe AI processes in the United States, and requests OpenAI and Anthropic may retain for safety purposes ([AI Gateway data retention](/docs/ai-gateway/data-retention)).

Restricted transfers of personal data to Databricks are governed by the EU Standard Contractual Clauses ([Databricks DPA](https://www.databricks.com/legal/dpa), section 8.1). For a residency review, read the [subprocessor FAQ](/faqs/neon-subprocessors-list) and the DPA.

## Can I move an existing project to the EU?

Not in place. A project's region is fixed when you create it. To move, create a new project in Frankfurt or London and migrate your data ([region migration](/docs/import/region-migration), [How do I migrate an existing Neon project to a different AWS region?](/faqs/change-region-existing-neon-project)). To see where a project runs today, [check which region your project uses](/docs/introduction/regions#check-which-region-your-project-uses).

## How do I pick the EU region?

Choose it when you create the project. In the Neon Console, choose a **Region** in the project creation form ([create a project](/docs/manage/projects#create-a-project)). With the Neon CLI:

```bash
neon projects create --name my-eu-app --region-id aws-eu-central-1
```

The [API](/docs/manage/projects#create-a-project-with-the-api), the Neon MCP Server's `create_project` tool, the [TypeScript SDK](/docs/reference/typescript-sdk), and [Terraform](/docs/reference/terraform) all take a `region_id`. Set it explicitly in scripts and agent workflows: without `--region-id`, the CLI creates projects in `aws-us-east-2` ([`neon projects`](/docs/cli/projects)).

<CTA title="See all Neon regions" description="Region IDs, product availability by region, and NAT gateway IPs." buttonText="View regions" buttonUrl="/docs/introduction/regions" />
