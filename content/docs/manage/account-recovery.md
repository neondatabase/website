---
title: Account recovery
subtitle: Learn how to recover access to a Neon account
summary: >-
  How to regain access to a Neon account when you lose access to your email or
  login method, or when a former employee owned the account. Covers password
  reset, third-party login recovery, updating your email while you can still
  sign in, contacting Neon Support, and steps that prevent lockouts.
enableTableOfContents: true
updatedOn: '2026-12-22T00:00:04.812Z'
---

How you recover a Neon account depends on how the account signs in and whether you can still reach that login method. Start with the section that matches your situation:

- [Recover your own account](#recover-your-own-account)
- [Recover a former employee's account](#recover-a-former-employees-account)

## Recover your own account

### If you forgot your password

1. Go to the [Neon login page](https://console.neon.tech/login).
2. Click **Forgot Password?**.
3. Enter your account email address.
4. Open the password reset link in your inbox.
5. Set a new password and sign in.

### If you signed in with a third-party provider

If you signed up with Google, GitHub, Microsoft, or another identity provider and sign-in fails (for example, after an email migration or with an error such as `Your account is already linked to the identity provider Google`):

1. Go to the [Neon login page](https://console.neon.tech/login) and click **Forgot Password?**.
2. Enter the email address associated with your Neon account. If you changed or migrated emails, try both your old and new addresses.
3. Open the password reset link from your inbox and set a password.
4. Sign in with your email address and new password. Once signed in, you can [update your email address](/docs/manage/accounts#update-personal-information) in **Account settings** if needed.

If you don't receive a reset email or no longer have access to that inbox, recover access through your third-party identity provider first. Neon can't bypass third-party authentication.

If you can't recover the provider account but still have the connection string for your database, you can copy your data into a new account. Create a new Neon account, then use the [Import Data Assistant](/docs/import/import-data-assistant) to import the database into a new project. The assistant supports databases smaller than 10 GB. For larger databases, use [`pg_dump` and `pg_restore`](/docs/import/migrate-from-postgres). Use a direct connection string, without the `-pooler` suffix, for a role with the [privileges the assistant needs](/docs/import/import-data-assistant#before-you-start). This copies your data only. It doesn't give you access to the original project.

### If you're losing access to your email

If you can still sign in to Neon but are about to lose access to your email address, for example because you're leaving a job, [update your email address](/docs/manage/accounts#update-personal-information) now. Your new address becomes your login.

## Recover a former employee's account

If a former employee owned a Neon account and didn't transfer access before leaving, regain access through the account's original login method.

- **Third-party login:** If the former employee signed up with a third-party identity provider, such as Google, GitHub, or Microsoft, recover access to that account through your organization's identity provider.
- **Email and password:** If you have access to the former employee's company email account, reset the password with **Forgot Password?** on the [Neon login page](https://console.neon.tech/login) and open the reset link from their inbox.

Once signed in, you can:

- [Update the email address](/docs/manage/accounts#update-personal-information)
- [Transfer project ownership](/docs/manage/orgs-project-transfer)
- [Add an admin](/docs/manage/orgs-manage#set-permissions) to your projects or organization
- [Update billing details](/docs/introduction/manage-billing)

<Admonition type="note">
For security reasons, revoke access to company email accounts as soon as employees leave your organization.
</Admonition>

## If you can't access the email or login method

If you can't reach the account's email or login method, how you get help depends on your plan:

- **Scale plan:** [Open a support ticket](/docs/introduction/support#support-tickets) from the Neon Console.
- **Free and Launch plans:** Ask for help in the **#support** channel on the [Neon Discord Server](https://neon.com/discord). Don't post account details or personal information in the channel.

Neon reviews each request and may ask for more information to verify that you own the account before taking any action.

<Admonition type="important">
Account recovery without access to the original login method is a sensitive procedure that protects your data from unauthorized access.
</Admonition>

## Prevent lockouts

A few steps now make recovery much less likely to be needed later:

- **Turn on [two-factor authentication](/docs/manage/accounts#two-factor-authentication) or add a [passkey](/docs/manage/accounts#passkeys).** This protects your account if someone gets your password.
- **Sign up with an email address you'll keep.** If you use a work email, update it before you leave the company.
- **Keep a second admin in your organization.** If one admin loses access, another [admin](/docs/manage/orgs-manage#set-permissions) can still manage members, projects, and billing, so you don't need to recover the original account.

<NeedHelp />
