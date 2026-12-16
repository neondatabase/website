---
title: Manage billing
subtitle: Invoices, payment methods, changing your plan, and other actions around
  managing your bill
summary: >-
  The Neon Billing page in the Neon Console centralizes account billing
  actions: viewing charges to date, updating payment methods and billing
  email, downloading invoices, and upgrading or downgrading plans. Use it to
  stop monthly charges by switching to the Free plan, fix a failed payment, or
  request billing support (available on paid plans only). Legacy Enterprise
  plan downgrades require a support ticket. Indian customers must pay invoices
  manually because Stripe does not support e-Mandate recurring payments in
  India.
enableTableOfContents: true
redirectFrom:
  - /docs/manage/billing
updatedOn: '2026-12-16T15:27:54.234Z'
---

<InfoBlock>
<DocsList title="What you will learn:">
<p>How to access the Billing page</p>
<p>How to update payment method, billing email, and billing details</p>
<p>How to download invoices</p>
<p>How to pay an invoice manually</p>
<p>How to request billing support</p>
<p>How to change plans</p>
<p>How to prevent further monthly charges</p>
<p>How to delete your account</p>
</DocsList>

<DocsList title="Related topics" theme="docs">
<a href="/docs/introduction/plans">Neon plans</a>
<a href="/docs/introduction/monitor-usage">Monitoring billing and usage</a>
<a href="/docs/introduction/support">Support</a>
</DocsList>
</InfoBlock>

## View the Billing page

You can view and manage billing from the **Billing** page in the Neon Console.

To access your **Billing** page:

1. Navigate to the Neon Console.
1. Select your organization from the profile menu in the top-right of the console.
1. Select **Billing** from the menu to view the charges to date.

The **Billing** page has a sidebar with **Billing summary** and **Payment info**. **Billing summary** shows **This month's summary**: your billing period, plan details (including **Change plan**), and **Charges to date**. **Payment info** shows how you pay, your billing email, and company or address details (see [Update your payment method](#update-your-payment-method) and [Update billing details](#update-billing-details-company-and-address)).

At the top of the page, **View/Pay invoices** opens your invoices, where you can download them or pay an outstanding invoice (see [Pay an invoice](#pay-an-invoice)). If you are on a **paid** plan, **Request billing support** appears next to it (see [Request billing support](#request-billing-support)).

## Update your payment method

The **Payment info** view explains that **charges are applied to your card on the first day of the month**.

To update your payment method:

1. Navigate to the Neon Console.
1. Select your organization from the profile menu in the top-right of the console.
1. Select **Billing** from the menu.
1. In the sidebar, select **Payment info**.
1. In the **Payment method** card, select **Edit**.

If you are unable to update your payment method, please [contact support](/docs/introduction/support).

## Payment issues

### Missed payments

If an auto-debit payment transaction fails, Neon sends a request to update your payment method. You can also pay an outstanding invoice manually at any time from **View/Pay invoices** (see [Pay an invoice](#pay-an-invoice)). Late fees and payment policies are described in the [Neon Platform Terms](/platform-terms).

### Failing payments for Indian customers

Neon’s billing system uses **Stripe Checkout**, which does not currently support **e-Mandates** (a requirement from the Reserve Bank of India) (RBI) for automatic recurring payments. Because of this, customers in India cannot set up automatic monthly payments. If a payment fails, you can complete it yourself: organization admins (or the account owner on a personal account) can select **Pay invoice** on the unpaid invoice. See [Pay an invoice](#pay-an-invoice).

## Update your billing email

To update your billing email:

1. Navigate to the Neon Console.
1. Select your organization from the profile menu in the top-right of the console.
1. Select **Billing** from the menu.
1. In the sidebar, select **Payment info**.
1. In the **Billing email** card, select **Edit**.

If you are unable to update your billing email, please [contact support](/docs/introduction/support).

## Update billing details (company and address)

To update the company name, address, postal or ZIP code, country, or VAT or tax ID shown on your account:

1. Navigate to the Neon Console.
1. Select your organization from the profile menu in the top-right of the console.
1. Select **Billing** from the menu.
1. In the sidebar, select **Payment info**.
1. In the **Billing Info** card, select **Edit**.

If you are unable to update this information, please [contact support](/docs/introduction/support).

<Admonition type="note">
Updating your billing details (company name, address, or tax or VAT ID) applies to invoices generated after the change. Invoices that were already issued keep the details they had when they were created.
</Admonition>

## Invoices

A Neon invoice includes the charges and the amount due for the billing period. For an explanation of what you've been billed for, see [Usage metrics](/docs/introduction/plans#usage-metrics).

### Pay an invoice

Invoices are charged automatically to your payment method on the first day of the month. A downgrade to the Free plan works differently: it issues a final invoice shortly after you downgrade (see [How to prevent further monthly charges to your account](#how-to-prevent-further-monthly-charges-to-your-account)). If an automatic payment didn't go through, organization admins (or the account owner on a personal account) can pay an outstanding invoice manually at any time.

To pay an invoice manually:

1. Navigate to the Neon Console.
1. Select your organization from the profile menu in the top-right of the console.
1. Select **Billing** from the menu.
1. Select **View/Pay invoices**.
1. On an unpaid invoice, select **Pay invoice** to open its secure payment page and complete the payment.

<Admonition type="note">
**Pay invoice** appears only on unpaid invoices, and only for organization admins (or the account owner on a personal account). Other members can view the invoice without the payment action. Paying an invoice manually settles it immediately instead of waiting for the automatic monthly charge.
</Admonition>

### Download invoices

To download an invoice:

1. Navigate to the Neon Console.
1. Select your organization from the profile menu in the top-right of the console.
1. Select **Billing** from the menu.
1. Select **View/Pay invoices**.
1. Find the invoice you want and open its actions menu, then select **Download**.

<Admonition type="note">
When an invoice is paid, Neon's billing system sends a payment confirmation email to the address associated with the Neon account.
</Admonition>

### Request billing support

If you have a question or problem with billing or an invoice, you can contact the billing team from the **Billing** page. This is available on **paid** plans.

#### From the Billing page header

1. Navigate to the Neon Console.
1. Select your organization from the profile menu in the top-right of the console.
1. Select **Billing** from the menu.
1. Select **Request billing support**.
1. In the form, choose the **related invoice** (if you have invoices) and describe how we can help, then submit.

If you have no invoices yet, **Request billing support** may appear disabled with a short explanation.

#### From past invoices

1. On the **Billing** page, select **View/Pay invoices**.
1. For the invoice you care about, open the actions menu (`...`) and select **Request support**. The same form opens with that invoice pre-selected.

You can still use **Download** from the invoice menu to save a PDF. For other support paths (for example **Launch** plan limits on ticket topics), see [Support](/docs/introduction/support).

#### What billing support can and can't help with

Billing support can help with questions about a specific invoice or charge, refunds and credits, and questions about your plan or subscription.

Updating your billing details applies to new invoices only. Invoices that were already issued keep the company name, address, and tax or VAT ID they had when they were created, and Neon does not reissue or re-address a past invoice. Update your details on the Billing page so your future invoices reflect them.

## Change your plan

<Admonition type="note" title="Restart required for new limits">
If you're upgrading your plan, your compute will only pick up the new plan limits (such as max compute size and project storage) after the compute restarts. See [Restart a compute](/docs/manage/computes#restart-a-compute).
</Admonition>

To upgrade or downgrade your plan:

1. Navigate to the Neon Console.
1. Select your organization from the profile menu in the top-right of the console.
1. Select **Billing** from the menu.
1. Select **Change plan**.

Changing your plan to one with lower usage allowances may affect the performance of your applications. To compare plan allowances, see [Neon plans](/docs/introduction/plans#plan-overview).

If you are downgrading your plan, you will be required to remove any projects, branches, or data that exceed your new plan allowances.

To downgrade from a **legacy Enterprise plan**, please open a support ticket. Cancellation of a legacy Enterprise plan is handled according to the Master Subscription Agreement (MSA) outlined in the Customer Agreement.

## How to prevent further monthly charges to your account

If you're on a Neon paid plan, you need to downgrade to the Free plan to avoid further monthly charges. You can do so from the [Billing](https://console.neon.tech/app/billing#change_plan) page in the Neon Console.

When you downgrade to the Free plan, Neon closes your current billing period and issues a final invoice shortly after, usually within a few hours. The invoice covers the charges you've accrued so far in the current month and is charged to your payment method when it's issued, not on the first day of the next month.

## Delete your account

If you would like to delete your Neon account entirely, please refer to the steps described here: [Deleting your account](/docs/manage/accounts#delete-account).

## Frequently asked questions

<Faq>

<FaqItem question="When will I receive my first invoice?">
Neon bills on a monthly billing period. The invoice for each period is sent on the first day of the following month and covers the usage from the month that just ended (see [Pay an invoice](#pay-an-invoice)). If you downgrade to the Free plan, the final invoice is issued shortly after you downgrade instead.

On the Launch and Scale plans, you pay only for what you use and there's no minimum monthly fee, so nothing is charged when you sign up. Your first invoice arrives on the first day of the month after you start and covers your usage up to that point.

AI Gateway credits are billed separately from this monthly cycle. They are prepaid, so each credit purchase is charged at the time you buy it and generates its own invoice (see [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)).
</FaqItem>

</Faq>

<NeedHelp/>
