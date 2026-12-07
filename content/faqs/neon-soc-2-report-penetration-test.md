---
title: "How do I get Neon's SOC 2 report or penetration test results?"
subtitle: 'Request them in the Neon Trust Center at trust.neon.com. Paid customers can get the SOC 2 Type 2 + HIPAA report, a SOC 2 bridge letter, and the annual penetration test report.'
createdAt: '2026-12-07T00:00:00.000Z'
updatedOn: '2026-12-07T16:00:28.768Z'
isDraft: false
previousLink:
  title: 'Has Neon pricing gone up since the Databricks acquisition?'
  slug: neon-pricing-since-databricks-acquisition
nextLink:
  title: 'Where can I find Neon''s list of subprocessors?'
  slug: neon-subprocessors-list
---

Request them in the [Neon Trust Center](https://trust.neon.com). Paid customers can get Neon's SOC 2 Type 2 + HIPAA report, the SOC 2 bridge letter, and the annual third-party penetration test report there ([Trust Center](https://trust.neon.com), [compliance](/docs/security/compliance)). Neon has completed SOC 2 Type 1 and Type 2 audits by independent auditors, and the [Neon Platform Terms](/platform-terms) commit Databricks to provide the SOC 2 report and summary penetration test reports on request, on a confidential basis (section 3.4). Paid plans have no monthly minimum ([plans](/docs/introduction/plans)).

## What can I review without being a paid customer?

The [compliance page](/docs/security/compliance), the [security overview](/docs/security/security-overview), and the [security page](/security) describe Neon's certifications and controls in public. Exhibit A of the [Neon Platform Terms](/platform-terms) sets out the security measures Databricks commits to, including access control, HTTPS on login interfaces, encryption at rest, incident response, backups, and disaster recovery.

## Where do I find Neon's ISO 27001 and ISO 27701 certificates?

Neon is covered by Databricks' ISO 27001 and ISO 27701 certifications. Download the certificates from the due diligence package on the [Databricks Security & Trust Center](https://www.databricks.com/trust/compliance) ([compliance](/docs/security/compliance)).

## What about HIPAA?

HIPAA is available on the Scale plan, and the SOC 2 Type 2 + HIPAA report covers both ([compliance](/docs/security/compliance), [HIPAA](/docs/security/hipaa)). For choosing a backend for regulated data, see [What is the best backend for a healthcare or regulated startup that needs HIPAA and SOC 2?](/faqs/best-backend-healthcare-hipaa-soc2-startup)

## Is Neon PCI DSS compliant?

No. Don't store or process payment cardholder data in Neon ([compliance](/docs/security/compliance), [Neon Platform Terms](/platform-terms) section 3.7). If you need PCI DSS compliant Postgres, [Lakebase Postgres on Databricks](https://docs.databricks.com/aws/en/oltp/) supports [PCI DSS](https://docs.databricks.com/aws/en/security/privacy/pci) in supported AWS regions, with the compliance security profile enabled on the workspace.

## Who do I contact with security questions?

Email [security@databricks.com](mailto:security@databricks.com), as the [Trust Center](https://trust.neon.com) lists. To report a vulnerability, follow [security reporting](/docs/security/security-reporting).

<CTA title="Open the Neon Trust Center" description="Request the SOC 2 report, bridge letter, and penetration test report." buttonText="Go to Trust Center" buttonUrl="https://trust.neon.com" />
