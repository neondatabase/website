---
title: "Where can I find Neon's list of subprocessors?"
subtitle: 'Neon uses the subprocessors on the Databricks subprocessor list, plus Grafana Labs in the United States for infrastructure services.'
createdAt: '2026-12-07T00:00:00.000Z'
updatedOn: '2026-12-07T16:00:28.768Z'
isDraft: false
previousLink:
  title: 'How do I get Neon''s SOC 2 report or penetration test results?'
  slug: neon-soc-2-report-penetration-test
nextLink:
  title: 'Is there an OpenRouter alternative without a markup or credit fee?'
  slug: openrouter-alternative-no-markup-credit-fee
---

On the [Databricks subprocessor list](https://www.databricks.com/legal/databricks-subprocessors). Neon is a Databricks product, and the [Neon Platform Terms](/platform-terms) (section 3.2) say Neon uses every subprocessor on that list plus one more: Grafana Labs, in the United States, for infrastructure services. Under the [Databricks DPA](https://www.databricks.com/legal/dpa), Databricks gives at least 30 days' notice before a new subprocessor starts processing personal data, and you can object on reasonable data protection grounds (sections 4.3 and 4.4).

## How do I get notified when subprocessors change?

Use the **Subscribe to be notified** link on the [Databricks subprocessor list](https://www.databricks.com/legal/databricks-subprocessors). The DPA sends its 30-day notices to people who sign up through the mechanism that list names (section 4.3). To object to a new subprocessor, write to [privacy@databricks.com](mailto:privacy@databricks.com) (section 4.4).

## What kinds of subprocessors are on the list?

The list gives each third-party subprocessor's purpose, country, and processing location. It includes:

- **Cloud providers**, such as Amazon Web Services. Neon projects run on AWS ([regions](/docs/introduction/regions)).
- **AI services**, such as Anthropic and OpenAI. The list shows their processing location as customer selected, without the regional-processing note it gives cloud providers.
- **Customer communications and support tools**, such as Twilio, Atlassian, Salesforce, and Slack.
- **Databricks affiliates** that provide technical and operational support.

List checked on 2026-12-07. It changes over time, so check the [list](https://www.databricks.com/legal/databricks-subprocessors) for current entries.

## Where do subprocessors process my data?

It depends on the subprocessor. For cloud providers, the list says designated services are processed on a geo basis consistent with your selected region. Your Neon database runs in the AWS region you pick when you create a project ([regions](/docs/introduction/regions)). For other subprocessors, the processing location may be your region, your end users' location, the subprocessor's country, or the locations in its own documentation. Grafana Labs is in the United States. See [Can I keep my Postgres data in the EU with Neon?](/faqs/keep-postgres-data-eu-neon)

## How are subprocessors held to Neon's data protection terms?

Databricks signs a written agreement with each subprocessor that includes data protection and security measures no less protective than the DPA, and it stays liable for their breaches to the same extent as if Databricks had caused them (section 4.2). All subprocessors are reviewed annually and must comply with contractual security and privacy requirements ([security](/security)).

<CTA title="See the subprocessor list" description="Every subprocessor's purpose, country, and processing location, with a link to subscribe to changes." buttonText="View the list" buttonUrl="https://www.databricks.com/legal/databricks-subprocessors" />
