---
title: 'Neon CLI command: login'
subtitle: Authenticate to Neon via browser or API key and manage credentials
summary: >-
  The `neon login` command authenticates the Neon CLI to a Neon account by
  launching a browser OAuth flow that saves credentials to
  `~/.config/neon/credentials.json`. Use this command when setting up
  the CLI for the first time or when not using an API key. `neon auth` is a
  legacy alias for `neon login`. Vercel-Managed Integration users must
  authenticate via API key (`--api-key` or `NEON_API_KEY`) instead. The CLI
  resolves authentication in priority order: `--api-key` flag, then
  `--profile` flag, then `NEON_API_KEY` env var, then `NEON_PROFILE` env var,
  then the credentials file, then triggers browser login if none are found. When no terminal is attached (stdin, stdout, and
  stderr are all piped or redirected) and `CI` is not set, as in a coding
  agent's shell or a script, commands other than `neon login` fail with a
  sign-in hint instead of starting the browser login.
enableTableOfContents: true
updatedOn: '2026-12-23T09:44:55.576Z'
redirectFrom:
  - /docs/reference/cli-auth
  - /docs/cli/auth
---

The `login` command authenticates you to Neon. `neon auth` is a legacy alias for `neon login`.

## Usage

<CliUsage command="login" />

The command launches a browser window where you authorize the Neon CLI to access your Neon account. Your credentials are then saved locally to `credentials.json`:

```text filename="Output"
~/.config/neon/credentials.json
```

<Admonition type="note">
If you use Neon through the [Vercel-Managed Integration](/docs/guides/vercel-managed-integration), authenticate with a Neon API key instead (see below). The `neon login` command requires an account registered through Neon rather than Vercel.
</Admonition>

Instead of running `neon login`, you can provide an API key with the global `--api-key` option or the `NEON_API_KEY` environment variable. See [Global options](/docs/cli#global-options).

<Admonition type="info">

The Neon CLI resolves authentication in this order:

- The `--api-key` option, if provided.
- The `--profile` option, if provided. Passing both `--api-key` and `--profile` is an error.
- The `NEON_API_KEY` environment variable, if set.
- The `NEON_PROFILE` environment variable, if set. If `NEON_API_KEY` is also set, the CLI uses the key and warns that it ignored the profile.
- The `credentials.json` file created by `neon login`, which is the `DEFAULT` [profile](/docs/cli/profile).
- If none are found, the CLI starts the `neon login` web authentication flow. When no terminal is attached (stdin, stdout, and stderr are all piped or redirected) and `CI` is not set, as in a coding agent's shell or a script, it exits with an error that names `neon login` and the API key options instead, and `neon login` itself still starts the web flow there. When `CI` is set, it exits with `Cannot run interactive auth in CI`. `neon me` reports that you're signed out.
- If the saved sign-in has expired and Neon no longer accepts its refresh token, a command run in a terminal, including a coding agent's shell that has one, prints `Profile "DEFAULT" holds a session that has expired. Signing in again.`, starts the browser sign-in, and then finishes. In CI, the command exits with `Cannot run interactive auth in CI` and points to `NEON_API_KEY`. Outside CI, when stdin, stdout, and stderr are all pipes or files, it exits with `Not signed in: profile "DEFAULT" holds a session that has expired` and the same `neon login` and API key options. The expired credential stays in `credentials.json` until a new sign-in replaces it.

</Admonition>

## Options

<CliOptions command="login" />

Pass `--keyring` to store the credential in your operating system's keyring instead of the `credentials.json` file. The choice is saved per profile, so once set, `neon login` keeps using the keyring for that profile even without the flag. Along with this option, `login` accepts the [global options](/docs/cli#global-options).
