# Apple, Microsoft, and Discord OAuth

These providers reject shared credentials. Add them with your own through `neon neon-auth oauth-provider add|update` (Console and API work too). Put a secret in a file and pass `--oauth-client-secret-file`, so it stays out of your shell history. The redirect URI to register with the provider is `<NEON_AUTH_BASE_URL>/callback/<provider>`.

## Apple

- `client_id` is the Services ID, and `client_secret` is the full `.p8` private key. Also pass `--apple-team-id` and `--apple-key-id` (10 characters).
- Neon Auth signs the client-secret JWT itself, so there's nothing to rotate. When you replace the key, pass the new `--apple-key-id` in the same update.
- The return URL must be HTTPS. Apple rejects localhost, so test through a tunnel or a deployed preview.

## Microsoft

- `client_id` and `client_secret` come from the Entra app registration.
- `--microsoft-tenant-id` is optional: `common` (default), `organizations`, `consumers`, a tenant GUID, or a domain.
- **Email verification:** an email counts as verified only when the ID token carries `xms_edov` = true and `acct` = 0. Add both as optional ID-token claims in Entra. Without them, an existing user with the same email gets `account_not_linked`, `link-social` fails with `unable_to_link_account`, and new users stay unverified.

## Discord

- Pass `--provider-id discord`, `--oauth-client-id`, and `--oauth-client-secret-file`. Scopes are `identify` and `email`.
- Projects on the legacy Stack Auth get a 422.
- **Email verification:** an email counts as verified only when Discord's `verified` is the boolean `true`. An unverified email can't link to an existing user with the same email, and a new user from it is stored as unverified. A Discord account without an email fails with `email_not_found`.
