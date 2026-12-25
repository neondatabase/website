---
title: 'Neon CLI command: profile'
subtitle: Manage named sets of Neon credentials
summary: >-
  The `neon profile` CLI command creates, lists, rotates, and removes named
  credential sets, so one machine can hold logins for several Neon accounts. Use
  it to see which profile is active, which account each one holds, rotate a
  profile's key, and revoke a profile's token when you no longer need it.
redirectFrom:
  - /docs/cli/profiles
enableTableOfContents: true
updatedOn: '2026-12-23T09:44:55.576Z'
---

A profile is a pointer to a credentials file, so one machine can hold logins for several Neon accounts and pick between them per command.

Create one with `neon profile create`, or by authenticating with a name:

```bash
neon profile create work
```

`--profile` is a [global option](/docs/cli#global-options), so you can pass it to any command to act as that profile's account. `neon me` confirms which account a profile holds:

```bash
neon me --profile work
```

```text filename="Output"
Login           alex
Email           alex@domain.com
Name            Alex Lopez
Authentication  OAuth (profile work)
```

Naming a profile that doesn't exist is an error, not a silent fall back to `DEFAULT`.

Credentials resolve from `--api-key`, then `--profile`, then `NEON_API_KEY`, then `NEON_PROFILE`, then a profile named `DEFAULT`. An explicit flag beats an environment variable, so `--profile` wins over `NEON_API_KEY`, but `NEON_API_KEY` wins over `NEON_PROFILE`, and the CLI warns that it ignored the profile. Passing both `--api-key` and `--profile` is an error. Nothing persists between commands, so set `NEON_PROFILE` to avoid repeating the flag. `DEFAULT` is what a plain `neon login` gives you, with or without profiles.

Profiles live in `profiles.json` in the config directory, which is `~/.config/neon` by default (`XDG_CONFIG_HOME` moves it) and `--config-dir` overrides per command. That file maps each profile name to the credentials file that holds its token. The CLI manages it for you, so create and remove profiles with the commands below rather than editing it by hand.

<Admonition type="note" title="Profiles carry credentials, not context">
A profile sets which account you act as, not which organization or project. Commands that need one still resolve it from `--org-id` or the `.neon` context file. `neon projects list`, `neon projects create`, and `neon link` can also prompt for it. To pass it explicitly:

```bash
neon projects list --profile work --org-id org-example-12345678
```

See [set-context](/docs/cli/set-context) and [checkout](/docs/cli/checkout) for pinning an org or branch.
</Admonition>

<CliSubcommands command="profile" />

## neon profile create (#create)

Creates a profile. It holds either a browser sign-in or an API key, never both.

<CliUsage command="profile create" />

<CliOptions command="profile create" />

Most of the time you create a profile one of two ways: a browser sign-in, or a freshly minted key.

Sign in with the browser, the same as `neon login --profile work`:

```bash
neon profile create work
```

With `--mint`, sign in once in the browser, then store a freshly minted API key and nothing else. This leaves no browser session behind, which suits CI:

```bash
neon profile create ci --mint --org-id org-abc-123
```

Pass `--project-id` with `--mint` to mint a key that can access only one project, or `--org-id` to mint it for an organization instead of your account.

If you already have a key minted elsewhere, store it with `--api-key`. Pipe it to `--api-key -`, where `-` tells the CLI to read the key from stdin, so it stays out of the process arguments where `ps` would otherwise expose it. Here `$KEY` is a shell variable holding the key:

```bash
echo "$KEY" | neon profile create work --api-key -
```

Passing the key as the argument value works too, but avoid it outside a throwaway shell, since the key is then visible to other processes:

```bash
neon profile create work --api-key "$KEY"
```

`create` ignores `NEON_API_KEY`, so exporting that variable doesn't supply the key here. Pass it explicitly with `--api-key`.

For a new named profile, the credential is saved to a `credentials.<name>.json` file in the config directory. The `DEFAULT` profile uses `credentials.json`, and recreating an existing profile keeps its current file. Pass `--keyring` to store it in your operating system's keyring instead. The choice is saved per profile. `neon profile list` shows `keyring` in the `Credentials` column for a keyring profile, and `-o json` includes a `storage` field.

## neon profile list (#list)

Lists each profile, the account it holds, and where its credentials live. `Active` marks the profile this invocation would use.

<CliUsage command="profile list" />

<CliOptions command="profile list" />

```bash
neon profile list
```

```text filename="Output"
Profiles
Active  Name     Account                               Auth     Credentials               Scope
*       DEFAULT  3f8a1c2e-5b7d-4e9a-8c1f-2d6b9e0a4c53  oauth    credentials.json          account
        work     alex@example.com                      oauth    credentials.work.json     account
        ci       alex@example.com                      api key  credentials.ci.json       account
        org      org-example-12345678                  api key  credentials.org.json      org org-example-12345678
        project  org-example-12345678                  api key  credentials.project.json  project cool-darkness-12345678
        laptop   alex@example.com                      oauth    keyring                   account
```

Each column shows:

- `Account`: the recorded email label, the user ID when there's no label (as with a `DEFAULT` profile from a plain `neon login`), or the organization identifier for an organization- or project-scoped key.
- `Auth`: how the profile authenticates, `oauth` for a browser sign-in or `api key` for a stored key.
- `Credentials`: the credentials file's name, or `keyring` when the credential is kept in the OS keyring.
- `Scope`: what the credential can reach, `account` for a browser sign-in or an account key, or `org <org-id>` or `project <project-id>` for a key limited to that organization or project.
- `API Host`: the API host a profile remembers when it was created against a non-default one. The column appears only when a profile has one.

Pass `-o json` to also get two more fields: `file`, which reports whether the credential could be read (`ok`, or else `missing`, `invalid`, or `unreadable`), and `storage`, which is `file` or `keyring`.

## neon profile rotate-key (#rotate-key)

Mints a fresh API key for a profile, at the same scope, and revokes the one it replaces. Anything using the old key stops working immediately. If you supplied the old key with `--api-key` rather than letting the CLI mint it, the CLI can't identify it, so it stays live and the command warns you. Find it with [`neon api-keys list`](/docs/cli/api-keys#list) and revoke it with [`neon api-keys revoke`](/docs/cli/api-keys#revoke).

<CliUsage command="profile rotate-key" />

<CliOptions command="profile rotate-key" />

```bash
neon profile rotate-key ci
```

This works for account-scoped keys, where the profile's own credential can mint the replacement. An organization- or project-scoped key can't rotate itself, since only a personal credential can mint those keys. Re-mint it with a browser sign-in instead, matching the original scope:

```bash
neon profile create ci --mint --org-id org-example-12345678
```

The `rotate-key` error names the exact command to run for the profile's scope.

## neon profile remove (#remove)

Revokes the profile's token, then removes the profile. Anything using that token stops working immediately. An API key you supplied with `--api-key` isn't revoked: the command warns that it stays live, and you revoke it with [`neon api-keys revoke`](/docs/cli/api-keys#revoke).

A key you stored with `--api-key` isn't revoked, because the CLI only revokes keys it minted. The command warns that the key stays live. Revoke it with `neon api-keys revoke` or in the [Neon Console](https://console.neon.tech).

Pass `--yes` to skip the confirmation prompt. In CI, a removal without `--yes` is refused rather than assumed.

The credentials file is deleted only if the CLI created it. A profile pointing outside the config directory is left on disk, and the command says so, so the secret is still there.

If the token can't be revoked, the profile is still removed locally, and the command tells you the token may remain valid. Revoke it yourself from the [Neon Console](https://console.neon.tech) if it was an API key. If the current API host already rejects the key, the command says the key was already invalid there and there's nothing to revoke on that host.

Removing the last profile deletes `profiles.json` too, leaving the config directory as it was before you created any profiles.

<CliUsage command="profile remove" />

<CliOptions command="profile remove" />

Remove a profile:

```bash
neon profile remove work
```

```text filename="Output"
? Remove profile "work" (alex@domain.com)? › (y/N)
```

The prompt defaults to no, so pressing Enter leaves the profile in place.

To switch accounts rather than discard one, authenticate again under the same name:

```bash
neon login --profile work
```
