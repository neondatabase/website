---
title: Accounts
subtitle: Manage your Neon account
summary: >-
  Neon account settings let you update your profile, change your password, and
  configure two-factor authentication (2FA) or passkeys. Use this page to
  switch login methods, enable or remove TOTP-based 2FA, add or remove
  passkeys, manage personal API keys, or permanently delete your account. 2FA
  and passkey removal both have a 24-hour security delay. Deleted accounts can
  be reactivated within 30 days, after which all data is permanently removed.
enableTableOfContents: true
updatedOn: '2026-12-05T08:23:06.367Z'
---

Your **Neon account** is your personal identity for logging in, managing your profile, and authenticating actions across all organizations you belong to.

## Account settings

You can access your Neon account settings at [https://console.neon.tech/app/settings](https://console.neon.tech/app/settings) or from anywhere in the Console. Click your profile avatar in the top-right and select **Settings**.

Here's what you can do from **Account settings**.

<Steps>

## Update personal information

Change your name or email address.

![Personal information section in Account settings](/docs/manage/personal_profile.png)

**If you signed up with email**

By default, your email will be used as your first name. You may want to add your first and last name here to complete your profile. Your email is your login and where we'll send all account communications.

**If you signed up with Google, GitHub, or another provider**

Your name and email come from your social account. Feel free to change your name to whatever works for you. If you change your email, we'll unlink your social account and switch you to email sign-in. After that, you'll use your new email and password to log in.

**Changing your email**

If you change your email (whether you started with email or social login), you'll get a verification email to confirm. Once confirmed, your new address becomes your login. If you're using a social login and change your email, we'll unlink your social account and switch you to email sign-in.

[Change your email in the Neon Console](https://console.neon.tech/app/settings?modal=change_email)

### Need to switch your login method?

**If you signed up with Google or GitHub**, you can switch to email login by changing your email and setting a password.

**If you signed up with email,** it's not currently possible to switch to a social login. [Contact Support](/docs/introduction/support) and we'll help you out.

## Change password

No surprises here: just enter your current password, then your new one (twice). We'll enforce our current password rules for your security.

## Two-factor authentication

Protect your account with two-factor authentication (2FA). Once enabled, you'll enter a 6-digit code from your authenticator app each time you log in.

If your organization admin requires 2FA for the organization, you must enroll in 2FA or set up a [passkey](#passkeys) to continue accessing that organization.

### Enable 2FA

1. Go to **Account settings**, scroll to the **[Two-factor authentication](https://console.neon.tech/app/settings#two-factor)** section, and click **Set up two-factor authentication**.
2. Scan the QR code with your authenticator app (for example, Google Authenticator, Authy, or 1Password). If you can't scan it, enter the setup key shown below the QR code manually.
3. Enter the 6-digit code from your app and click **Verify and enable**.

After setup, Neon will prompt you for a code from your authenticator app every time you log in.

<Admonition type="tip" title="iPhone users">
Scanning the QR code with an iPhone camera opens Apple's **Passwords** app, which requires a username and password alongside each authenticator setup. If you sign in with an OAuth provider like Google or GitHub and don't have a Neon password, you'll need to create a placeholder entry in Passwords. Dedicated authenticator apps handle standalone codes without this limitation.
</Admonition>

### Remove 2FA

1. Click **Remove two-factor authentication** in your account settings.
2. Enter a 6-digit code from your authenticator app to confirm.

For security, removal is **delayed by 24 hours**. During the cooldown:

- You'll receive an email notification with a link to cancel the removal.
- You can also cancel from your account settings.
- 2FA remains active until the cooldown expires.

<Admonition type="note">
Recovery codes are not currently supported. Keep your authenticator app backed up or synced across devices. If you lose access to your authenticator, see [Locked out of your account](#locked-out-of-your-account).
</Admonition>

## Passkeys

A passkey lets you verify it's you when you sign in, using your device's built-in biometrics (like Touch ID or Windows Hello) or a security key, instead of typing a code. Passkeys are saved through your browser or operating system's passkey manager, such as Google Password Manager or iCloud Keychain.

You can set up both a passkey and two-factor authentication (2FA) on your account. At sign-in, use whichever one you have available.

### Add a passkey

1. Go to **Account settings** and scroll to the **[Passkeys](https://console.neon.tech/app/settings#passkeys)** section.
2. Click **Add passkey**.
3. Give the passkey a name, then click **Continue**.
4. Follow your browser or device's prompts to save the passkey, for example, to Google Password Manager, iCloud Keychain, or a security key.

Your new passkey appears in the list on this page. Click **Add another passkey** to register a passkey for another device.

### Sign in with a passkey

After you enter your email and password, click **Sign in with Passkey** to verify with your passkey instead of entering a code from your authenticator app. Follow your browser or device's prompts to complete verification. If you have more than one passkey saved, your browser may first ask which one to use.

### Remove a passkey

1. Go to **Account settings** and scroll to the **[Passkeys](https://console.neon.tech/app/settings#passkeys)** section.
2. Click **Remove** next to the passkey you want to remove.
3. Verify your identity with an existing passkey.

For security, removal is **delayed by 24 hours**. During the cooldown, the entry shows the time remaining and a **Cancel removal** button in place of **Remove**.

- You'll receive an email notification saying someone requested to remove the passkey, with a link to cancel the removal if it wasn't you.
- You can also cancel anytime from your account settings by clicking **Cancel removal**.
- The passkey remains active until the cooldown expires.

<Admonition type="note">
If you lose access to your only passkey and have no other way to sign in, see [Locked out of your account](#locked-out-of-your-account).
</Admonition>

## Create personal API keys

Personal API keys let you securely interact with the [Neon API](/docs/reference/api), including through command-line tools, scripts, or third-party integrations that use the API. Your personal API key works for any organization you belong to, so you can manage projects, automate tasks, or use integrations across all your orgs with a single key. The actions you can perform with your key depend on your role in each org (admin, member, or collaborator). You can create, view, and revoke your personal API keys here in your account settings.

[Learn more about API keys](/docs/manage/api-keys)

![Personal API keys section in Account settings.](/docs/manage/personal_api_key.png)

## Delete account

Delete your Neon account after leaving or deleting all orgs and projects.

<Admonition type="important">
You are solely responsible for exporting your Projects and Content from the Neon Platform before the deactivation/deletion of your Account for any reason.
</Admonition>

**Leaving an org**

If you're the only admin, promote another member to admin first. You can then leave the org.

**Deleting an org**

Remove all members (so you're the only one left), delete all projects, and you can then delete the org.

Once you have no orgs left, you can then click **Delete**.

### What happens after you delete your account

- You'll receive a confirmation email.
- If you change your mind, you can reactivate your account by logging in again within 30 days. Your personal info will be restored, though not your API keys.
- After 30 days, your account and all related data will be permanently deleted.

For a privacy request about your personal data, such as a data deletion request under GDPR or CCPA, email [privacy@databricks.com](mailto:privacy@databricks.com).

</Steps>

## Locked out of your account

If you lost the authenticator app or passkey for your own account, you can't open a support ticket from the Neon Console, because that needs you to sign in. Instead:

1. Email support@neon.tech from the email address on your Neon account, so Neon Support can confirm the request comes from the account owner. Say which method you lost (authenticator or passkey).
2. On the Free plan, you can also ask in the **#support** channel on the [Neon Discord Server](https://neon.com/discord). A moderator asks you to send your account email by direct message and passes the request to Neon Support. Don't post your email address or IDs in the public channel.

To recover an account that belonged to someone who left your company, see [Account Recovery](/docs/manage/account-recovery).

## Need to recover access to an account?

See [Account Recovery](/docs/manage/account-recovery) for step-by-step instructions if you need to regain access to a Neon account.

<NeedHelp />
