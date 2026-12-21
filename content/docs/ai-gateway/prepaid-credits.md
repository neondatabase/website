---
title: AI Gateway prepaid credits
subtitle: Buy credits, understand pricing and limits, and manage your balance for the Neon AI Gateway
summary: >-
  Learn how AI Gateway prepaid credits work, who can buy them, how to purchase
  credits, how to set up automatic top-up, how to check your balance, and how
  usage limits and metering affect access.
enableTableOfContents: true
updatedOn: '2026-12-21T19:37:02.953Z'
---

The Neon AI Gateway is billed with **prepaid credits**. You buy credits up front,
and AI Gateway usage draws down your balance. This page explains who can buy
credits, how pricing and usage limits work, how to purchase or top up, and how to
check your balance.

<Admonition type="note">
The AI Gateway is available on **every Neon plan**, including Free. On the Free
plan, you add a payment card and buy credits without upgrading. Your
organization stays on the Free plan. See [Neon plans](/docs/introduction/plans) and
[About billing](/docs/introduction/about-billing).
</Admonition>

## How credits and pricing work

- **1 credit = $1 USD.** Credits are prepaid, purchased before use.
- **No markup.** Usage is billed at each provider's published per-token price,
  with no Neon markup. See the [model catalog](/docs/ai-gateway/overview#available-models)
  for per-model rates.
- **Minimum purchase: $5.**
- **Minimum balance: $2.** Once your balance drops below $2, new requests return
  HTTP 429 until you add credits.
- **Credits expire 12 months after purchase.**
- Your balance can go **below $2, or negative**. Usage is metered after a
  request is served, so a long or large request, or several running at once,
  can take the balance below $2 or below zero before new requests are blocked.

Your balance **draws down as usage is metered**. Each request consumes credits
based on its token usage, so your balance decreases as you send requests. For
example, a small request might reduce a $25.00 balance to $24.99.

## Who can buy credits

- Only **organization admins** can purchase credits.
- The organization must be billed directly by payment card. On the Free plan,
  add a payment card first. Adding a card doesn't change your plan.
- Members, editors, and viewers cannot purchase credits.
- Sales-invoiced, marketplace, trial, sponsored, and shared-token accounts cannot
  purchase credits through this self-service flow. Contact your account team for
  assistance.

## Buy or top up credits

Buying credits is a Neon Console flow:

1. In the Neon Console, select **Billing**.
2. Find the **AI gateway credits** card and select **Add credits**. On the Free
   plan with no payment card on file, the card shows **Add a card** instead.
   Select it, add your card, and then select **Add credits**.
3. Select a preset amount: **$5**, **$10**, **$25**, **$50**, or **$100**. You can
   also select **Other** to enter a custom amount. The default selection is $25,
   and the minimum purchase is $5.
4. Confirm the purchase. Neon applies a **one-time charge** to the payment card
   already on file for your organization.

![AI Gateway credits purchase modal with preset and custom amounts](/docs/ai-gateway/ai-gateway-add-credits-modal.png)

Credits post to your balance promptly after the charge succeeds. The purchase
appears in your credit history as **Manual purchase**, with the date and amount.

<Admonition type="important">
Only **one purchase can be open at a time** per account. You can't start a second
purchase until the first completes. If an automatic top-up is in progress, a
manual purchase fails with "Another credit purchase is in progress. Try again in a
moment."
</Admonition>

**If a purchase fails.** If the payment card on file is declined, the purchase
fails and no credits are added to your balance. Neon doesn't leave a payable
invoice behind, and failed attempts don't appear in your credit history. Update
your card in **Billing** and try again.

## View your balance and usage history

In the Console, select **Billing** and find the **AI gateway credits** card. The
card shows:

- **Credits remaining**: your organization's current credit balance.
- **Credits added in last 30 days**: a history panel that lists each entry's date,
  source, and amount, plus the total credits added during the period. Automatic
  top-ups are listed with the source **Auto-reload**.

![AI Gateway credits balance and credits added in the last 30 days](/docs/ai-gateway/ai-gateway-credits-balance.png)

The balance is shown in **whole cents**, so small or occasional requests might not
visibly change it even though their metered usage still draws down the balance.

## Usage limits

AI Gateway usage is subject to **soft limits** that guard against runaway cost
and abuse:

- **Per-minute token limit.** A soft limit of **200,000 tokens per minute
  (TPM)** applies to input and output tokens separately, but this may vary by
  account.
- **Daily spend limit.** A **$20 per day** limit applies to total usage, but this
  may vary by account.

You can't see your account's current limits in the Console or API yet. A `429`
response with `REQUEST_LIMIT_EXCEEDED` means you've reached one of them.

Short-window rate limits, the daily spend limit, and balance depletion are distinct:

- **Short-window rate limits** return HTTP 429 with a `Retry-After` header that
  points to the start of the next minute. `x-ratelimit-*` headers, when present,
  come from the upstream provider, not from Neon's limits.
- The **daily spend limit** limits how much you can spend in a single day.
- **Balance depletion** happens when your prepaid credits run out.

If you're blocked and need a limit raised, you can request a limit increase. Scale plan users can [request a limit increase](/docs/introduction/support#request-a-limit-increase) from the Console.
See [Rate limits](/docs/ai-gateway/models#rate-limits) for details.

When you exceed a limit, the API returns **HTTP 429**:

```json
{
  "error_code": "REQUEST_LIMIT_EXCEEDED",
  "message": "You've reached your AI Gateway daily spend limit. You can retry after it resets, or ask Neon support to raise it (we review all increases to prevent abuse): https://console.neon.tech/app/projects?modal=support"
}
```

### Raise your limits with LinkedIn verification

You can raise your AI Gateway limits by verifying your identity with LinkedIn. This is optional, and you can verify now or any time. Neon is part of Databricks, so LinkedIn's consent screen asks you to share your information with Databricks.

Organization admins see the offer on the project's **AI Gateway** page in the Console when their organization isn't verified yet and uses AI Gateway credits or a paid plan. The credits card shows your current limits, with an **Unverified** or **Verified** badge. Below it, a line reads "Verify your identity to raise your limits to ..." and has a **Verify with LinkedIn** button. If you dismiss the line, **Raise limits** next to the limits brings it back.

To verify:

1. Select **Verify with LinkedIn**.
1. In the **Verify you're a real person** dialog, review what LinkedIn shares and select **Verify on LinkedIn**. Allow popups for the Console if your browser blocks the LinkedIn window.
1. Sign in to LinkedIn and allow access.
1. You return to the Console.

When verification succeeds, the Console shows "You're verified on LinkedIn", and higher limits apply within a few minutes. Otherwise, you see one of these messages:

- **One more step on LinkedIn**: your LinkedIn account needs additional verification. Complete it on LinkedIn, then verify again.
- **LinkedIn verification unavailable**: LinkedIn isn't currently offered in your region or for your account type.
- **Verification unavailable**: LinkedIn couldn't verify your account.

If you can't or don't want to use LinkedIn, [request a limit increase](/docs/introduction/support#request-a-limit-increase) instead.

> **What we keep:** LinkedIn will ask for permission to share your profile information and verification details. If your verification succeeds, we keep your LinkedIn member ID, profile URL, email domain (not your full email address), current job title and company, most recent education, and language and country settings. If verification doesn't succeed, we don't keep any of it.
>
> **How we use it:** This gives us signal that you are a real person, which may allow us to offer enhanced features, such as increased AI Gateway limits.
>
> **What we won't do:** Post on your behalf or access your connections.
>
> Your information is handled in accordance with our [Privacy Notice](https://www.databricks.com/legal/privacynotice).

## Model access

Any account with prepaid credits can use every AI Gateway model.
See [Model access](/docs/ai-gateway/models#model-access) for details.

After you buy credits, locked models unlock once Neon confirms access. If a
model still shows a padlock on the **AI Gateway** page, reload the page. See
[Locked models in the Console](/docs/ai-gateway/troubleshooting#some-models-are-restricted-in-the-console).

The model list is subject to change. See
[Supported models](/docs/ai-gateway/models) for the current catalog.

## Automatic top-up

Turn on **auto-reload** to keep your balance from running out. When your balance
drops below a threshold you set, Neon buys a fixed amount of credits with the
payment card on file, with no action needed from you.

Auto-reload is available on every plan, including the Free plan. Only
organization admins can set it up, and the organization must be billed directly
by payment card.

To set up auto-reload:

1. In the Neon Console, select **Billing**.
2. On the **AI gateway credits** card, select **Auto-reload**.
3. Turn on **Enable auto-reload** and set:
   - **When balance drops below (USD)**: the threshold that triggers a top-up. It
     must be higher than the $2 minimum balance. The default is $10.
   - **Automatically purchase (USD)**: how many credits to buy each time. The
     amount must be at least the threshold and within the same range as a manual
     purchase. The default is $25.
4. Click **Save**.

![Auto-reload credits dialog with a $10 threshold and a $25 purchase amount](/docs/ai-gateway/ai-gateway-auto-reload-modal.png)

You can also turn on auto-reload in the **Add credits** dialog when you buy
credits. Neon saves those settings only if the purchase succeeds.

The **Auto-reload** button shows **On** or **Off** so you can check its status at
a glance. If your balance is already below the threshold when you turn on
auto-reload, Neon tops it up right away.

Neon turns auto-reload off when it can't complete a top-up, for example when your
card is declined or a top-up keeps failing. It also turns off if your
organization no longer qualifies, such as after a downgrade to Free or removing
your payment card. When this happens, an alert on the **AI gateway credits** card
and in the **Auto-reload** dialog explains why. To resume, fix the issue and turn
auto-reload back on.

## Availability

The AI Gateway is available in AWS US East (Ohio), US East (N. Virginia), Europe (Frankfurt), and Asia Pacific (Singapore) (more [regions](/docs/introduction/regions) to follow).

[IP Allow](/docs/introduction/ip-allow#ip-allow-and-other-neon-services) and [Private Networking](/docs/guides/neon-private-networking#private-networking-and-other-neon-services) don't protect AI Gateway requests. Access is controlled by credentials.

## If you downgrade to Free

If your organization moves to the Free plan, your AI Gateway credits **remain on
your account** and you can keep using them. Auto-reload turns off when you
downgrade.

## Related

- [AI Gateway overview](/docs/ai-gateway/overview)
- [Supported models](/docs/ai-gateway/models)
- [AI Gateway troubleshooting](/docs/ai-gateway/troubleshooting)
- [About billing](/docs/introduction/about-billing)
- [Manage billing](/docs/introduction/manage-billing)

## Frequently asked questions

<Faq>

<FaqItem question="Who can use AI Gateway?">
Any Neon organization with prepaid credits, on any plan, including Free. On the Free plan, add a payment card to buy credits. You don't need to upgrade. Credits give you every model in the catalog.
</FaqItem>

<FaqItem question="How much do AI Gateway credits cost?">
1 credit equals $1 USD, with a $5 minimum purchase. You buy credits from the **Billing** page in the [Neon Console](https://console.neon.tech/app/billing).
</FaqItem>

<FaqItem question="Can my credit balance go negative?">
Yes, by a small amount. Usage can exceed your remaining balance before it's detected, so a minimum balance of $2 applies to account for this.
</FaqItem>

<FaqItem question="Can I top up credits automatically?">
Yes, on every plan, including the Free plan. Organization admins can turn it on from the **AI gateway credits** card on the **Billing** page. When your balance drops below the threshold you set, Neon buys the amount you chose with the payment card on file. See [Automatic top-up](#automatic-top-up).
</FaqItem>

<FaqItem question="Do credits expire?">
Credits are valid for 12 months from the date of purchase.
</FaqItem>

<FaqItem question="What happens to my credits if I downgrade to Free?">
Your credits stay on your account, and you can keep using AI Gateway on the Free plan. Auto-reload turns off when you downgrade.
</FaqItem>

<FaqItem question="What are the default usage limits?">
By default, each account has a soft limit of 200,000 tokens per minute (TPM), applied to input and output tokens separately, and a $20 per day spend limit, though both may vary by account. Both guard against runaway costs. If you're blocked, you can request a limit increase. Scale plan users can [request a limit increase](/docs/introduction/support#request-a-limit-increase) from the Console. See [Usage limits](#usage-limits) for details.
</FaqItem>

<FaqItem question="What happens if I hit a usage limit?">
Requests are blocked once you reach your per-minute token limit or daily spend limit, and the gateway returns an `HTTP 429` response with error code `REQUEST_LIMIT_EXCEEDED`. See [Usage limits](#usage-limits) for details, or [Troubleshooting](/docs/ai-gateway/troubleshooting#429-account-quota-exceeded) if you hit it.
</FaqItem>

</Faq>

<NeedHelp/>
