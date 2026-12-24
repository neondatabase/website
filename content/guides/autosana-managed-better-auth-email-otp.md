---
title: Test Managed Better Auth email OTP sign-in with Autosana
subtitle: Deploy a sign-in app as a Neon Function, lease a test inbox for each Autosana run, and reset the branch to clear the users
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-24T18:00:00.000Z'
updatedOn: '2026-12-24T20:06:47.678Z'
---

An end-to-end test of email sign-in needs an inbox it can read, and when tests run in parallel, each needs a separate inbox so one run doesn't read another run's code.

[Managed Better Auth](/docs/auth/overview) sends one-time codes with its [Email OTP plugin](/docs/auth/guides/plugins/email-otp), and Autosana's [Lease email address hook](https://docs.autosana.ai/guides-otp-testing) gives each run its own inbox.

In this guide, you'll deploy a small sign-in app as a [Neon Function](/docs/compute/functions/overview) on a branch, then run Autosana tests against it. You'll use three Neon services:

- Managed Better Auth, which sends the codes and stores the users
- Lakebase Postgres, which holds the users on the branch
- Neon Functions, which serve the app at a public URL

## Prerequisites

- [Node.js](https://nodejs.org/en/download/) 20.19.0 or later, the minimum for the Neon config package
- A [Neon](https://console.neon.tech/signup) account, and the [Neon CLI](/docs/cli/install) installed and signed in with `neon login`. Use version 9.23.0 or later, because the `auth` object in `neon.ts` needs it:

  ```bash filename="Terminal"
  npm i -g neon@latest
  ```

- `curl` in your shell
- An [Autosana](https://autosana.ai) account and the [Autosana CLI](https://docs.autosana.ai/install-cli):

  ```bash filename="Terminal"
  curl -fsSL https://get.autosana.ai | sh
  ```

## Architecture

<InlineSvg src="/docs/guides/autosana-managed-better-auth-email-otp/autosana-managed-better-auth-email-otp-flow.svg" title="An Autosana run leases an email address with the Lease email address hook and opens the sign-in app in its cloud browser. The app is a Neon Function on the otp-test branch, and it asks Managed Better Auth on the same branch to send a code, which Managed Better Auth emails to the leased address. The agent reads the code from the inbox and enters it, and the app signs in. Managed Better Auth stores the user in neon_auth in Lakebase Postgres on the branch, and a reset of otp-test clears the users." />

The branch `otp-test` is a child of `main`. Managed Better Auth gives each branch its own endpoint and its own users. A reset changes only the branch you name, as described in [Reset from parent](/docs/guides/reset-from-parent).

<Steps>

## Create the project and the branches

Create a folder for the app, and create the project in it with `--set-context` so later commands don't need the project ID:

```bash filename="Terminal"
mkdir autosana-otp-app && cd autosana-otp-app
neon projects create \
  --name autosana-otp \
  --region-id aws-us-east-2 \
  --set-context
neon neon-auth enable --branch main
neon branches create --name otp-test --parent main
neon neon-auth status --branch otp-test
```

## Set up the app folder

Autosana matches the uploaded build to the Git branch name, so start the repository on `main`. Linking writes the branch's variables to `.env.local`:

```bash filename="Terminal"
git init -b main
neon link --branch otp-test
npm init -y
npm install @neon/config@1.19.0
mkdir functions
```

## Write the sign-in app

Save this as `functions/app.ts`:

```ts filename="functions/app.ts" collapse={5-27, 30-50, 132-157}
// Serves the sign-in page at / and the signed-in page at /account.
// Managed Better Auth runs on the same branch and handles the codes.
const AUTH_URL = process.env.NEON_AUTH_BASE_URL!;

const styles = `
  body {
    font-family: system-ui, sans-serif;
    margin: 0;
    padding: 48px 24px;
    color: #111;
  }
  main { max-width: 360px; margin: 0 auto; }
  label { display: block; margin: 16px 0 8px; }
  input {
    width: 100%;
    box-sizing: border-box;
    padding: 10px;
    font-size: 16px;
  }
  button {
    margin-top: 16px;
    padding: 10px 16px;
    font-size: 16px;
    cursor: pointer;
  }
  [hidden] { display: none; }
`;

function page(title: string, body: string, script: string): Response {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${styles}</style>
</head>
<body>
<main>
${body}
</main>
<script type="module">
const AUTH_URL = ${JSON.stringify(AUTH_URL)};
${script}
</script>
</body>
</html>`;
  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}

const signInBody = `
<h1>Sign in</h1>
<form id="send-form">
  <label for="email">Email</label>
  <input
    id="email"
    name="email"
    type="email"
    autocomplete="email"
    required
  >
  <button type="submit">Send code</button>
</form>
<form id="verify-form" hidden>
  <label for="code">Code</label>
  <input
    id="code"
    name="code"
    inputmode="numeric"
    autocomplete="one-time-code"
    required
  >
  <button type="submit">Verify</button>
</form>
<p id="message" role="status"></p>
`;

const signInScript = `
import { createAuthClient } from
  'https://esm.sh/@neon/neon-js@0.10.3/auth';

const authClient = createAuthClient(AUTH_URL);
const message = document.querySelector('#message');
const sendForm = document.querySelector('#send-form');
const verifyForm = document.querySelector('#verify-form');
let email = '';

const { data } = await authClient
  .getSession()
  .catch(() => ({ data: null }));
if (data?.session) location.replace('/account');

sendForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  email = document.querySelector('#email').value;
  try {
    const { error } = await authClient.emailOtp
      .sendVerificationOtp({ email, type: 'sign-in' });
    if (error) {
      message.textContent = error.message ?? error.code;
      return;
    }
  } catch (err) {
    message.textContent = err.message;
    return;
  }
  sendForm.hidden = true;
  verifyForm.hidden = false;
  message.textContent = 'Enter the code from your email.';
});

verifyForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const otp = document.querySelector('#code').value;
  try {
    const { error } = await authClient.signIn
      .emailOtp({ email, otp });
    if (error) {
      message.textContent = error.message ?? error.code;
      return;
    }
  } catch (err) {
    message.textContent = err.message;
    return;
  }
  location.replace('/account');
});
`;

const accountBody = `
<h1>Signed in</h1>
<p>Signed in as <span id="user-email"></span></p>
<button id="sign-out" type="button">Sign out</button>
<p id="message" role="status"></p>
`;

const accountScript = `
import { createAuthClient } from
  'https://esm.sh/@neon/neon-js@0.10.3/auth';

const authClient = createAuthClient(AUTH_URL);
const { data } = await authClient.getSession();
if (!data?.session) {
  location.replace('/');
} else {
  document.querySelector('#user-email')
    .textContent = data.user.email;
}

document.querySelector('#sign-out')
  .addEventListener('click', async () => {
    await authClient.signOut();
    location.replace('/');
  });
`;

const handler = {
  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/') {
      return page('Sign in', signInBody, signInScript);
    }
    if (pathname === '/account') {
      return page('Account', accountBody, accountScript);
    }
    return new Response('Not found', { status: 404 });
  },
};

export default handler;
```

Sign-in with Email OTP creates the account when the code is verified, as the [Email OTP limitations](/docs/auth/guides/plugins/email-otp#limitations) describe, so the first sign-in for an address also creates its user row. The Email OTP docs say the shared email sender is for development only, so production apps should set up their own [email provider](/docs/auth/production-checklist#email-provider).

Neon injects `NEON_AUTH_BASE_URL` into the function at runtime.

## Declare Managed Better Auth and the function

Create `neon.ts`. It builds the app's origin from `.env.local` and adds it to the trusted domains. The `emailOTP` entry requires `overrideDefaultEmailVerification`:

```ts filename="neon.ts"
import { defineConfig } from '@neon/config/v1';

const host = process.env.NEON_FUNCTION_HOST_SUFFIX;
const appOrigin = `https://${process.env.NEON_BRANCH_ID}-otpapp${host}`;

export default defineConfig({
  auth: {
    appName: 'Email OTP demo',
    trustedOrigins: [appOrigin],
    plugins: { emailOTP: { overrideDefaultEmailVerification: true } },
  },
  functions: {
    otpapp: {
      name: 'OTP app',
      source: './functions/app.ts',
    },
  },
});
```

Deploy the function and the auth settings:

```bash filename="Terminal"
neon deploy --env .env.local --update-existing
```

`--update-existing` is needed when the branch's Managed Better Auth settings differ from `neon.ts`, as they do on a child branch of `main`. Load the variables, then check the page:

```bash filename="Terminal"
set -a && . ./.env.local && set +a
export APP_URL=https://$NEON_BRANCH_ID-otpapp$NEON_FUNCTION_HOST_SUFFIX/
curl -s -o /dev/null -w "%{http_code}\n" $APP_URL
```

```text filename="Output"
200
```

## Create the Autosana API key and app

Log in to Autosana, then create an API key:

```bash filename="Terminal"
autosana login
export AUTOSANA_API_KEY="$(autosana keys create \
  --name 'Email OTP demo' --print)"
```

Create an environment for the app:

```bash filename="Terminal"
autosana environments create "Email OTP demo"
```

Upload the app URL as a web build:

```bash filename="Terminal"
curl -s -X POST https://backend.autosana.ai/api/ci/upload-web-build \
  -H "X-API-Key: $AUTOSANA_API_KEY" \
  -H 'Content-Type: application/json' \
  -d @- <<EOF
{
  "app_id": "email-otp-demo-app",
  "name": "Email OTP demo app",
  "url": "$APP_URL",
  "environment": "Email OTP demo",
  "branch_name": "main"
}
EOF
```

## Write the flow

Save this as `.autosana/config.yaml`, with an `app_id` that matches the upload:

```yaml filename=".autosana/config.yaml"
apps:
  web:
    app_id: email-otp-demo-app
```

Save this as `.autosana/sign-in.flow.yaml`. The built-in `lease-email-address` setup hook gives each run its inbox:

```yaml filename=".autosana/sign-in.flow.yaml"
name: Sign in with an email code
setup_hooks:
  - lease-email-address
instructions:
  - Go to the sign-in page at the app's home URL
  - Enter $AUTOSANA_EMAIL_ADDRESS in the Email field
  - Click "Send code"
  - Check the inbox for the one-time code sent to $AUTOSANA_EMAIL_ADDRESS
  - Enter the code in the Code field
  - Click "Verify"
  - Test passes if the page shows "Signed in" and $AUTOSANA_EMAIL_ADDRESS
```

Validate the folder, then run the flow:

```bash filename="Terminal"
autosana flows validate
autosana run sign-in --cloud --wait
```

The run uses the newest `main` build from the upload, so the command doesn't name a build.

## Read the run

The **Agent Actions** panel starts with the setup hook, which leases the address:

![The Agent Actions panel with the Setup section, the Lease email address hook expanded and its response naming the leased address, then steps 1 to 4, with the output of the inbox check under step 3](/docs/guides/autosana-managed-better-auth-email-otp/autosana-setup-hook-output.png)

After **Send code**, the agent reads the code and enters it:

![The sign-in page with the Code field and the Verify button, with the message to enter the code from your email](/docs/guides/autosana-managed-better-auth-email-otp/autosana-code-entry.png)

The flow passes on the signed-in page:

![The signed-in page with the heading Signed in, the leased email address, and a Sign out button](/docs/guides/autosana-managed-better-auth-email-otp/autosana-signed-in.png)

## Run flows in parallel

Put the sign-ins in a suite with `parallelize_flows` set to `true`, and attach the lease hook to the suite. Each member then gets its own inbox.

Save this as `.autosana/otp-suite/_suite.yaml`:

```yaml filename=".autosana/otp-suite/_suite.yaml"
name: Email OTP sign-in suite
parallelize_flows: true
setup_hooks:
  - lease-email-address
flows:
  - otp-suite/sign-in-a
  - otp-suite/sign-in-b
```

Save the two member flows as `.autosana/otp-suite/sign-in-a.flow.yaml` and `.autosana/otp-suite/sign-in-b.flow.yaml`. The members don't set `setup_hooks`, since the suite provides the hook. The first one is:

```yaml filename=".autosana/otp-suite/sign-in-a.flow.yaml"
name: Sign in with an email code (a)
instructions:
  - Go to the sign-in page at the app's home URL
  - Enter $AUTOSANA_EMAIL_ADDRESS in the Email field
  - Click "Send code"
  - Check the inbox for the one-time code sent to $AUTOSANA_EMAIL_ADDRESS
  - Enter the code in the Code field
  - Click "Verify"
  - Test passes if the page shows "Signed in" and $AUTOSANA_EMAIL_ADDRESS
```

Create `sign-in-b.flow.yaml` the same way, with `(b)` in its name.

Run the suite:

```bash filename="Terminal"
autosana run --suite otp-suite --cloud --wait
```

![The batch view with the Email OTP sign-in suite expanded, listing two member flows, each marked as passed](/docs/guides/autosana-managed-better-auth-email-otp/autosana-suite-members-passed.png)

## Check where the users are

Query the users table on `otp-test`, and on `main` for comparison:

```bash filename="Terminal"
neon psql otp-test -- \
  -c 'SELECT email, "createdAt" FROM neon_auth."user" ORDER BY "createdAt";'
neon psql main -- -c 'SELECT count(*) FROM neon_auth."user";'
```

![A terminal showing the otp-test query with three rows, each an Autosana test address with a createdAt timestamp, and the main count query returning 0](/docs/guides/autosana-managed-better-auth-email-otp/neon-psql-users-before-reset.png)

## Reset the branch

Reset `otp-test` from its parent:

```bash filename="Terminal"
neon branches reset otp-test --parent
```

A reset also returns the branch's Managed Better Auth settings to the parent's. That removes the trusted origin, and the function stops serving the app until you deploy again. Deploy with the same `neon.ts` to restore both:

```bash filename="Terminal"
neon deploy --env .env.local --update-existing
```

Query the users table again:

```bash filename="Terminal"
neon psql otp-test -- \
  -c 'SELECT email, "createdAt" FROM neon_auth."user" ORDER BY "createdAt";'
```

![A terminal showing the same otp-test query returning zero rows after the reset](/docs/guides/autosana-managed-better-auth-email-otp/neon-psql-users-after-reset.png)

Run the flow again, then run the users query on `otp-test` again to list the new leased address.

</Steps>

When you finish, delete the branch with `neon branches delete otp-test`. The CLI has no command to delete the Autosana app or environment, so remove the **Email OTP demo app** and the **Email OTP demo** environment in the Autosana dashboard.

## Troubleshooting

- A page message of `Failed to fetch`, with a browser console error that says the request was `blocked by CORS policy`, means the function origin isn't on the trusted domain list. The page looks like this:

  ![The sign-in page with the message Failed to fetch under the Send code button](/docs/guides/autosana-managed-better-auth-email-otp/sign-in-page-origin-missing.png)

  A request whose origin isn't on the trusted list returns a `403` with `{"message":"Invalid origin","code":"INVALID_ORIGIN"}`. Check that `neon.ts` builds the origin from the same `.env.local`, and deploy again.

- A `400` with `{"message":"Invalid OTP","code":"INVALID_OTP"}` means the code is wrong, or it isn't valid anymore. Email OTP codes are time-limited, so request a new code and enter it soon after it arrives.
- The agent reports that no code arrived in the inbox. With sign-up turned off, Managed Better Auth doesn't send a code to a new address, and the verify step fails. Sign-up is off when `--disable-sign-up` is set on the branch. Turn it back on:

  ```bash filename="Terminal"
  neon neon-auth config email-password update \
  --branch otp-test --disable-sign-up=false
  ```

- A `404` with `function not found` on the function URL after a branch reset means the function isn't deployed on the branch. Run `neon deploy --env .env.local --update-existing`.

## Next steps

- Read the [Email OTP plugin](/docs/auth/guides/plugins/email-otp) reference for sign-in, verification, and password reset codes.
- Read [Reset from parent](/docs/guides/reset-from-parent) for the other reset options.
- Read the [Autosana OTP testing guide](https://docs.autosana.ai/guides-otp-testing) for SMS codes and the phone number hook.

<NeedHelp />
