---
title: Support
summary: >-
  Neon support plans map to pricing tiers. Free plan users get community
  (Discord) support only. Launch adds billing-only tickets. Scale unlocks
  Standard support. Higher-volume customers can access additional support
  options aligned with Databricks Support. Use this page to find which
  channels your plan includes and review the general support policy.
enableTableOfContents: true
updatedOn: '2026-12-15T20:14:28.485Z'
---

This page covers Neon's support plans, channels, and policies. To share ideas or report a docs gap without opening a support request, see [Send feedback](/docs/introduction/feedback).

## Get help

The help you can get depends on your plan:

- **Free**: Ask questions on the [Neon Discord Server](#neon-discord-server) or use [Neon AI chat assistance](#neon-ai-chat-assistance).
- **Launch**: Open [support tickets](#support-tickets) for billing questions.
- **Scale**: Open support tickets for any Neon issue.

On any plan, if you think you've found a bug in Neon, such as an unexpected error from Postgres, report it with [send feedback](/docs/introduction/feedback). Include the error message and what you ran, and leave out passwords, connection strings, and other secrets. Feedback reaches the Neon team, but it isn't a support channel. To get help with the problem, use the option for your plan above, such as **#support** on the [Neon Discord Server](#neon-discord-server).

To open a support ticket, go to the [Neon Console](https://console.neon.tech) and select **Help** > **Get help** from the organization menu in the top right corner. See [Open the support center](#open-the-support-center).

Check the [Neon status page](https://neonstatus.com/) first if you think there's a service disruption, or run [`neon incidents`](/docs/cli/incidents) to see the same report in your terminal.

## Support plans

Neon's support plans are mapped to [Neon Pricing Plans](/docs/introduction/plans), as outlined in the following table.

| Neon pricing plan | Support plan options |
| :---------------- | :------------------- |
| Free plan         | Community support    |
| Launch plan       | Billing support      |
| Scale plan        | Standard support     |

### Higher-volume customers

Higher-volume Neon customers have access to the same flexibility as other Databricks customers, including annual commits and additional support options. These options follow the [Databricks Support](https://www.databricks.com/support) plans (Business, Production, and Mission Critical), which add response-time SLAs and more support channels.

To learn whether you qualify and to discuss options, [contact our sales team](/contact-sales).

## Support channels

The support channels you can access differ according to your [Support Plan](#support-plans).

| Support channels                                                              | Community support | Billing support | Standard support |
| :---------------------------------------------------------------------------- | :---------------: | :-------------: | :--------------: |
| [Neon Discord Server](#neon-discord-server) (not an official channel)         |      &check;      |     &check;     |     &check;      |
| [Neon AI chat assistance](#neon-ai-chat-assistance) (not an official channel) |      &check;      |     &check;     |     &check;      |
| [Support tickets](#support-tickets)                                           |         -         |       \*        |     &check;      |
| [Slack channel](#slack-channel)                                               |         -         |        -        |       \*\*       |
| [Dedicated Support Engineer](#dedicated-support-engineer)                     |         -         |        -        |       \*\*       |

\* Under **Billing support** (Launch plan), you can only use [support tickets](#support-tickets) for **billing-related** issues. **Scale** plan and higher can use support tickets for **any** Neon issue. On paid plans, **Request billing support** on the [Billing](/docs/introduction/manage-billing#view-the-billing-page) page is the dedicated path for invoice and billing questions.

\*\* [Slack channels](#slack-channel) and [Dedicated Support Engineers](#dedicated-support-engineer) are available for an additional fee, and with some Databricks support plans for [higher-volume customers](#higher-volume-customers). [Contact sales](/contact-sales) to learn more.

### Neon Discord Server

All Neon users have access to the [Neon Discord Server](https://neon.com/discord), where you can ask questions in the **#support** channel or see what others are doing with Neon. You will find Neon users and members of the Neon team actively engaged.

<Admonition type="important">
The [Neon Discord Server](https://neon.com/discord) is not an official Neon Support channel.
</Admonition>

### Neon AI chat assistance

Neon AI chat assistance is available to all Neon users. You can access it from these locations:

- **Neon Console**: Open the [support center](#open-the-support-center) and select **Ask Neon Agent**.
- **Neon documentation**: Select **Ask AI** in the header of the [Neon documentation](/docs) site, or open search with **⌘K** (**Ctrl+K** on Windows and Linux) and ask Neon AI from there.
- **Neon CLI**: Run [`neon ask`](/docs/cli/ask) to ask questions about Neon from your terminal

Neon AI chat assistants are updated regularly and built on various sources including the Neon documentation, the Neon website, the Neon API, and Neon GitHub repositories.

<Admonition type="important">
Neon AI chat is not an official Neon Support channel.
</Admonition>

### Support tickets

**Launch** plan (**Billing support**): you can open support tickets for **billing-related** issues only, such as questions about an invoice, charge, refund, or your plan. For what billing support can and can't help with, see [What billing support can and can't help with](/docs/introduction/manage-billing#what-billing-support-can-and-cant-help-with).

**Scale** plan (**Standard support**): you can open support tickets for **any** Neon issue.

**Vercel-managed Neon integration**: if you use Neon through the Vercel-managed Neon integration and are on Neon's Scale plan, you can also open support tickets for any Neon issue.

You open support tickets from the support center in the Neon Console.

#### Open the support center

1. In the Neon Console, open the organization menu in the top right corner.
2. Select **Help** > **Get help**.

The **Support center** drawer opens. Under **Which organization needs support?**, select the organization the request is for. The options under **How can we help?** depend on that organization's plan:

- **Ask Neon Agent**: Get answers sourced from the Neon docs. See [Neon AI chat assistance](#neon-ai-chat-assistance).
- **Read the docs**: Browse Neon guides, references, and quickstarts.
- **Contact our support team**: Open a technical support ticket. Available on the **Scale** plan.
- **Ask a billing question**: Open a billing support ticket about an invoice, charge, refund, or your plan. Available on the **Launch** and **Scale** plans.
- **Increase your platform limits**: Raise project, branch, AI Gateway, and other limits. Available on the **Scale** plan. See [Request a limit increase](#request-a-limit-increase).
- **Get help from the community**: Join the [Neon Discord Server](#neon-discord-server).

On the **Free** plan, the support center offers Neon Agent, the docs, and the community. To unlock support tickets, [upgrade to a paid plan](/docs/introduction/manage-billing#change-your-plan).

#### Open a technical support ticket (Scale plan)

1. In the support center, select **Contact our support team**. The **Open a support ticket** form opens for the organization you selected.
2. Fill in:
   - **Subject**: A short summary of the issue. Required.
   - **Priority**: How urgent the issue is.
   - **Problem description**: A detailed description of the issue.
   - **Attachments**: Optional. Add screenshots, logs, or other files.
3. Leave **I consent to Neon employees connecting to my database to help resolve this support case** selected if you want support to be able to connect to your database. Clear it if you don't.
4. Optionally, select the affected **Project**, **Branch**, **Compute**, and **Affected Service** to help support find the problem faster.
5. Check **Your contact email**. Responses go to this address, which defaults to the email address for your Neon account.
6. Select **Submit support ticket**.

#### Open a billing support ticket (Launch and Scale plans)

1. In the support center, select **Ask a billing question**.
2. Under **Related invoice**, select the invoice your question is about, if any.
3. Under **How can we help?**, describe your question or problem.
4. Select **Submit request**.

You can also open a billing support ticket from the **Billing** page. Select **Request billing support** in the page header, or select **View past invoices**, open an invoice's actions menu, and select **Request support** to open the form with that invoice pre-selected. See [Request billing support](/docs/introduction/manage-billing#request-billing-support).

<a id="request-a-limit-increase" aria-hidden="true"></a>

#### Request a limit increase (Scale plan)

Some Neon limits are soft limits that protect your organization from runaway usage and costs. Organizations on the **Scale** plan can ask Support to raise these:

| Limit                                            | Learn more                                                                                      |
| :----------------------------------------------- | :---------------------------------------------------------------------------------------------- |
| Projects per organization                        | [Projects](/docs/introduction/plans#projects)                                                   |
| Unarchived branches per project                  | [Unarchiving a branch](/docs/guides/branch-archiving#unarchiving-a-branch)                      |
| AI Gateway tokens per minute and daily spend     | [AI Gateway usage limits](/docs/ai-gateway/prepaid-credits#usage-limits)                        |
| Managed Better Auth MAU per project              | [Auth](/docs/introduction/plans#auth)                                                           |
| Concurrently active computes                     | [Concurrently active compute limit](/docs/reference/glossary#concurrently-active-compute-limit) |
| Private Networking configurations per AWS region | [Private networking limits](/docs/guides/neon-private-networking#private-networking-limits)     |

To request an increase:

1. In the [support center](#open-the-support-center), select the Scale plan organization that needs the higher limit.
2. Select **Increase your platform limits**.
3. Under **How can we help?**, include:
   - The limit you need raised and the value you need
   - The project ID, if the limit applies to a project
   - What your workload does and why it needs the higher limit
4. Submit the request.

Support reviews each request against your use case and may ask follow-up questions or approve a different value than you asked for. If you're hitting compute or branch limits because you run a database per tenant or per agent, see [Multitenancy with Neon](/docs/guides/multitenancy) first. A different architecture is often a better fit than a higher limit.

A limit increase doesn't change your plan. Plan allowances, such as the maximum compute size or history window, change only when you [change your plan](/docs/introduction/manage-billing#change-your-plan). To ask about Postgres settings, such as `max_replication_slots`, [open a technical support ticket](#open-a-technical-support-ticket-scale-plan) instead.

<Admonition type="tip">
To ensure you receive responses from our support team, allowlist the `help@databricks.com` email address in your email client. This prevents support responses from being filtered to your spam or junk folder.
</Admonition>

### Slack channel

[Slack connect](https://slack.com/intl/en-ie/connect) channels are available for an additional fee for Standard support customers, and with some Databricks support plans for [higher-volume customers](#higher-volume-customers). To learn more, [contact our sales team](/contact-sales).

### Dedicated Support Engineer

A dedicated engineer can develop in-depth knowledge of your systems, leading to more efficient issue resolution. This service is available for an additional fee. To learn more, [contact our sales team](/contact-sales).

## General support policy

Neon provides Support for eligible plans under the terms of this Support Policy as long as the Customer maintains a current subscription to one of the following Neon plans: Launch, Scale. For more information, see [plans](/docs/introduction/plans). “Support” means the services described in this Support Policy and does not include one-time services or other services not specified in this Support Policy, such as training, consulting, or custom development. Support for Free plan users is provided through [Discord](/discord). See Neon [plans](/docs/introduction/plans) and [pricing](/pricing) for more information about our plans.

Unless described otherwise, defined terms mentioned in this policy shall have the same meaning as defined in the [Neon Platform Terms](/platform-terms).

We provide updates regarding any disruption in our Services on our [status page](https://neonstatus.com/). Please check this source first before seeking support.

### Issue resolution

Neon will make commercially reasonable efforts to resolve any Issues submitted by customers on eligible plans. Such efforts may (at our discretion) include helping with diagnosis, suggesting workarounds, or changing the Product in a new release. An “Issue” is a material and verifiable failure of the Product to conform to its Documentation. Support will not be provided for the following: (1) use of the Products in a manner inconsistent with the applicable Documentation, (2) modifications to the Products not provided by or approved in writing by Neon, (3) use of the Products with third-party software not provided or approved by Neon. The Customer shall not submit Issues arising from any products other than the Products or otherwise use Support for unsupported products; this includes issues caused by third-party integrations.

### Billing issues

If you, the Customer, believe that your invoice or billing receipt is incorrect, we strongly encourage you to contact our Support team rather than filing a dispute with your card provider. Paid plans can use **Request billing support** on the **Billing** page in the Neon Console; see [Request billing support](/docs/introduction/manage-billing#request-billing-support). Should a payment dispute be filed before getting in touch with us, we are limited in terms of the action we can take to resolve the matter. Once a dispute has been made with the card provider, the account associated with it and all deployments under it may be suspended until it has been resolved.

### Etiquette

Regardless of the method or location through which Neon provides Support, communication should be professional and respectful. Any communication that is deemed objectionable by Neon staff is not tolerated. This includes but is not limited to any communication that is abusive or contains profane language. Neon reserves the right to terminate Support Services in the event of any such objectionable communication.

### Customer responsibilities

To ensure efficient resolution of issues, customers are expected to (1) provide detailed information about the issue, (2) cooperate with the Support team during troubleshooting, and (3) use available self-service resources for basic inquiries.

### Changes to the support policy

We reserve the right to modify, amend, or update this Support Policy, including the types of support offered, support hours, response times, and support plans, at any time and at our sole discretion. Any changes to the Support Policy will be effective immediately upon posting a revised version of this Support Policy. Continued use of our services after such modifications will constitute acknowledgment and acceptance of the changes.

<a id="enterprise-support"></a>

## Legacy enterprise support

Customers on a legacy Enterprise plan can view support plan details in the following dropdown. These terms, including the target response times, apply only to legacy Enterprise contracts. They don't apply to the Free, Launch, or Scale plans.

<details>
<summary>**Enterprise support (legacy)**</summary>

### General support policy (#general-support-policy-2)

Neon provides Support for Enterprise plans under the terms of this Support Policy as long as the Customer maintains a current subscription to an Enterprise plan. "Support" means the services described in this Support Policy and does not include one-time services or other services not specified in this Support Policy, such as training, consulting, or custom development.

Unless described otherwise, defined terms mentioned in this policy shall have the same meaning as defined in the [Neon Platform Terms](/platform-terms).

We provide updates regarding any disruption in our Services on our [status page](https://neonstatus.com/). Please check this source first before seeking support.

### Issue resolution (#issue-resolution-2)

Neon will make commercially reasonable efforts to resolve any Issues submitted by Enterprise customers. Such efforts may (at our discretion) include helping with diagnosis, suggesting workarounds, or changing the Product in a new release. An "Issue" is a material and verifiable failure of the Product to conform to its Documentation. Support will not be provided for the following: (1) use of the Products in a manner inconsistent with the applicable Documentation, (2) modifications to the Products not provided by or approved in writing by Neon, (3) use of the Products with third-party software not provided or approved by Neon. The Customer shall not submit Issues arising from any products other than the Products or otherwise use Support for unsupported products; this includes issues caused by third-party integrations.

### Billing issues (#billing-issues-2)

If you, the Customer, believe that your invoice or billing receipt is incorrect, we strongly encourage you to contact our Support team rather than filing a dispute with your card provider. Where available in the Neon Console, paid plans can use **Request billing support** on the **Billing** page; see [Request billing support](/docs/introduction/manage-billing#request-billing-support). Should a payment dispute be filed before getting in touch with us, we are limited in terms of the action we can take to resolve the matter. Once a dispute has been made with the card provider, the account associated with it and all deployments under it may be suspended until it has been resolved.

### Response times

Neon aims to respond to all Enterprise subscription requests in a timely manner and as soon as practically possible. Enterprise customers are prioritized based on the Severity of their issue and their specific Enterprise support tier (Standard, Gold, or Platinum). Response times are outlined in the target response time guidelines below.

#### Enterprise target response times

The table below outlines Neon's guidelines for the various support tiers of our Enterprise support plan.

These times relate to the time it takes Neon to respond to the Customer's initial request. This guideline only applies when submitting a support ticket through the Neon Console.

| Severity Level        | Enterprise Standard                      | Enterprise Gold                         | Enterprise Platinum                     |
| --------------------- | ---------------------------------------- | --------------------------------------- | --------------------------------------- |
| Severity 1 (Critical) | < 2 hours (during Normal Business Hours) | < 1 hour                                | < 1 hour                                |
| Severity 2 (High)     | < 2 days (during Normal Business Hours)  | < 1 day                                 | < 4 hours                               |
| Severity 3 (Normal)   | < 3 days (during Normal Business Hours)  | < 3 days (during Normal Business Hours) | < 3 days (during Normal Business Hours) |
| Severity 4 (Low)      | < 3 days (during Normal Business Hours)  | < 3 days (during Normal Business Hours) | < 3 days (during Normal Business Hours) |

#### Severity levels

When the Customer submits an issue (with or without specifying a starting severity), Neon will reasonably assess its severity according to the appropriate severity levels defined below. Neon reserves the right to set, upgrade and downgrade severities of support tickets, on a case-by-case basis, considering any available mitigations, workarounds, and timely cooperation from Customers. Neon will explain the reasoning to the Customer and will resolve any disagreement regarding the severity as soon as is reasonably practicable. Critical and High-priority levels should not be used for low-impact issues or general questions!

A detailed explanation of each severity level, including several examples, is provided below.

##### Severity 1 (Critical)

Catastrophic problems in the Customer's production system leading to loss of service or impact on the Customer's business:

- Unavailability of the service
- Security breaches that compromise the confidentiality, integrity, or availability of the database or its data.

<Admonition type="note">
If Critical is selected during the case creation, the customer will be asked to provide in-depth details on the business impact the issue has caused.
</Admonition>

Examples:

- A complete outage of the service provided by Neon
- Security breaches
- Error impacting the project as a whole (all endpoints/db affected)
- Error impacting multiple projects
- EP/Branch/DB unreachable
- Data corruption/Data loss

##### Severity 2 (High)

Means a high-impact problem in a customer's production systems. Essential operations are seriously disrupted, but a workaround exists that allows for continued essential operations.

- Non-essential modifications to configuration, like adjusting database parameters or table schema
- Minor performance concerns that have minimal impact on database usability
- Minor issues related to application integrations, such as minor API connectivity problems
- Small-scale challenges with data import/export, data transformation, or data loading processes

Examples:

- Partial outage of the service provided by Neon: service usable, but key feature unusable, for example:
  - Cannot create a new branch
  - Cannot execute a branch restore
  - Cannot perform point-in-time recovery (PITR)
  - Etc.
- Any use case that would require a high load of manual work on the customer side to mitigate an issue on our end
- Any use case which massively and negatively affects the customer's business

##### Severity 3 (Normal)

A medium-impact problem on a production or non-production system that involves:

- Partial or limited loss of non-critical functionality
- A usage problem that involves no loss in functionality
- Customers can continue essential operations. Normal problems also include issues with non-production systems, such as test and development systems.

Examples:

- RCA for past outages or incidents (no disruption of the service at the moment)
- Sporadic connection failure/timeouts/retries
- Cannot connect with random third-party framework or tool (but can connect generally speaking)
- Any use case which has a minor impact on the customer's business
- Poor performing queries/ingestion
- Billing issues

##### Severity 4 (Low)

A general usage question; there is no impact on the product's quality, performance, or functionality in a production or non-production system:

- Any request for information, enhancement, or documentation clarification regarding the platform

Examples:

- Feature requests/feature enablement
- General questions ("active time," "how to backup a DB," "how to ingest data") and feedback
- Any use case that has no impact on the customer's business at all

</details>
