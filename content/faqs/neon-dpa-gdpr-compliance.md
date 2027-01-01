---
title: 'Does Neon offer a DPA, and is it GDPR compliant?'
subtitle: 'Yes. Neon adheres to GDPR, and the Databricks Data Processing Addendum is part of the agreement the Neon terms sit on, covering personal data Databricks processes for you.'
createdAt: '2026-12-07T00:00:00.000Z'
updatedOn: '2026-12-07T16:00:28.768Z'
isDraft: false
previousLink:
  title: 'Who is my contract with when I use Neon, now that Databricks owns it?'
  slug: neon-contract-with-databricks
nextLink:
  title: 'Has Neon pricing gone up since the Databricks acquisition?'
  slug: neon-pricing-since-databricks-acquisition
---

Yes. Neon adheres to GDPR and CCPA ([compliance](/docs/security/compliance)). The [Neon Platform Terms](/platform-terms) are subject to the [Databricks Master Cloud Services Agreement](https://www.databricks.com/legal/mcsa) (MCSA), which incorporates the [Databricks Data Processing Addendum](https://www.databricks.com/legal/dpa) (DPA) by reference. The DPA applies to personal data Databricks processes for you in Neon. It commits Databricks to:

- notify you of a security breach without undue delay, and within 72 hours of becoming aware of it (DPA section 6.2);
- give 30 days' notice before a new subprocessor starts, with a right to object (sections 4.3 and 4.4);
- use the EU Standard Contractual Clauses for restricted transfers (section 8.1).

To keep your database in the EU, pick an EU region ([Can I keep my Postgres data in the EU with Neon?](/faqs/keep-postgres-data-eu-neon)).

## How do the Neon terms change the DPA?

The Neon DPA is the Databricks DPA as amended by the [Neon Platform Terms](/platform-terms):

- **Section 3.2** adds Grafana Labs, in the United States, to the subprocessor list.
- **Section 3.3** points the security measures to Exhibit A of the Neon terms.
- **Section 3.4** replaces the DPA's audit section. Databricks makes available information reasonably necessary to show compliance, contributes to audits where the law requires them, and on request provides the SOC 2 report for Neon and summary penetration test reports, on a confidential basis. You exercise your audit rights through these measures.

Section 4 also puts Jev, the AI Gateway model TypeSafe AI hosts, under TypeSafe AI's terms and data processing addendum, not the Databricks agreement.

## Which certifications back up Neon's privacy and security claims?

- **SOC 2 Type 1 and Type 2** audits, completed by independent auditors.
- **ISO 27001 and ISO 27701**, through Databricks' certifications that cover Neon. ISO 27701 is the privacy extension of ISO 27001, aligned with GDPR.
- **HIPAA** on the Scale plan ([HIPAA](/docs/security/hipaa)).

Source: [compliance](/docs/security/compliance). Reports and certificates are covered in [How do I get Neon's SOC 2 report or penetration test results?](/faqs/neon-soc-2-report-penetration-test)

## Who processes my data besides Neon?

The subprocessors on the [Databricks subprocessor list](https://www.databricks.com/legal/databricks-subprocessors), plus Grafana Labs ([Neon Platform Terms](/platform-terms), section 3.2). Databricks holds each one to data protection terms no less protective than the DPA, and stays liable for their breaches to the same extent as if Databricks had caused them (DPA section 4.2). See [Where can I find Neon's list of subprocessors?](/faqs/neon-subprocessors-list)

## Who handles GDPR requests?

Requests from people whose personal data is in your database are yours to answer. If you can't access or delete the data yourself, Databricks reasonably cooperates, and it forwards any such request it receives to you (DPA section 5.1). To exercise your own rights as a Neon customer, use the request options in the [Databricks Privacy Notice](https://www.databricks.com/legal/privacynotice). Send other privacy questions to [privacy@databricks.com](mailto:privacy@databricks.com) ([compliance](/docs/security/compliance)).

<CTA title="Read Neon's compliance overview" description="SOC 2, ISO 27001 and 27701, GDPR, CCPA, and HIPAA in one page." buttonText="View compliance" buttonUrl="/docs/security/compliance" />
