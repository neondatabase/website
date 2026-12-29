---
title: The pg_session_jwt extension
subtitle: Legacy JWT session functions for Postgres
summary: >-
  The `pg_session_jwt` Postgres extension validates JWT tokens using a JWK and
  exposes `auth.user_id()`, `auth.uid()`, and `auth.session()` to read the
  token's claims. Neon's Data API RLS policies now use the plain SQL
  `neon_auth` functions instead. Use this page for databases that still call
  the extension's `auth.*` functions, to find their `neon_auth` replacements,
  or for custom setups that validate tokens inside Postgres with a JWK.
enableTableOfContents: true
updatedOn: '2026-12-29T19:53:56.645Z'
---

<InfoBlock>

<DocsList title="Related resources" theme="docs">
  <a href="/docs/data-api/migrate-auth-functions">Migrate to the neon_auth functions</a>
  <a href="/docs/data-api/access-control">Access control & security</a>
  <a href="/docs/data-api/custom-authentication-providers">Custom authentication providers</a>
  <a href="/docs/guides/row-level-security">Row-Level Security (RLS)</a>
</DocsList>

<DocsList title="Source code" theme="repo">
  <a href="https://github.com/neondatabase/pg_session_jwt">pg_session_jwt on GitHub</a>
</DocsList>

</InfoBlock>

<Admonition type="important" title="Use the neon_auth functions for new policies">
For Data API Row-Level Security policies, use the `neon_auth` functions, such as `neon_auth.user_id()`. They are plain SQL functions and don't need this extension. Neon Auth creates them in your database; with another auth provider, create them with the snippet in [Not using Neon Auth?](/docs/data-api/access-control#not-using-neon-auth). To move existing policies off the `auth.*` functions, see [Migrate to the neon_auth functions](/docs/data-api/migrate-auth-functions).
</Admonition>

The `pg_session_jwt` extension is installed automatically when you enable the [Neon Data API](/docs/data-api/overview) for a branch. Do not install this extension manually.

`pg_session_jwt` isn't available on Postgres 19 yet, so the Data API doesn't support Postgres 19 projects.

The `pg_session_jwt` extension is a Postgres extension designed to handle authenticated sessions through JSON Web Tokens (JWTs). When configured with a JWK (JSON Web Key), it verifies JWT authenticity. When operating without a JWK, it falls back to using PostgREST-compatible JWT claims from the `request.jwt.claims` setting. With the Data API, the extension reads the claims the Data API sets for each request after it verifies the token, the same claims the `neon_auth` functions read.

## Functions

The `pg_session_jwt` extension provides functions in the `auth` schema. For each one used in RLS policies there is a `neon_auth` replacement:

| Function                       | Returns | Replacement                   |
| ------------------------------ | ------- | ----------------------------- |
| `auth.user_id()`               | `text`  | `neon_auth.user_id()`         |
| `auth.uid()`                   | `uuid`  | `neon_auth.uid()`             |
| `auth.session()`, `auth.jwt()` | `jsonb` | `neon_auth.jwt()`             |
| `auth.organization()`          | `jsonb` | `neon_auth.organization()`    |
| `auth.organization_id()`       | `uuid`  | `neon_auth.organization_id()` |

- `auth.user_id()` returns the user ID (`sub` claim) from the current session's JWT.
- `auth.uid()` is similar to `auth.user_id()` but returns the `uuid` type. It expects the `sub` claim to be a valid UUID, otherwise it returns `NULL`.
- `auth.session()` returns the entire JWT payload as `jsonb`, giving you access to all claims in the token. `auth.jwt()` is an alias for `auth.session()`.
- `auth.organization()` and `auth.organization_id()` read the `o` (active organization) claim that Neon Auth tokens carry, and return `NULL` when it's missing or isn't an object.

The two sets of functions differ in a few edge cases, for example when no claims are set. See [Behavior differences](/docs/data-api/migrate-auth-functions#behavior-differences).

<Admonition type="warning" title="Known issue with SECURITY DEFINER functions">
On a new database connection, a first call to an `auth.*` function inside a `SECURITY DEFINER` function can clear the request's claims, so RLS policies match no rows. See [Known issue while both are in use](/docs/data-api/migrate-auth-functions#known-issue-while-both-are-in-use).
</Admonition>

## Usage with custom setups

For custom implementations outside of the Neon Data API, you can configure the extension manually:

### Initialize with JWK

Set the JWK at connection time using libpq options:

```bash
export PGOPTIONS="-c pg_session_jwt.jwk=$MY_JWK"
```

Use the direct (unpooled) connection string for this. The pooled connection string rejects the `pg_session_jwt.jwk` startup parameter. Write `MY_JWK` as compact JSON with no spaces, because `PGOPTIONS` splits on spaces. The key must be an Ed25519 JWK (`"kty":"OKP"` and `"crv":"Ed25519"`). Neon rejects RSA and EC keys.

Then in your session:

```sql
-- Initialize the session with the configured JWK
SELECT auth.init();

-- Set the JWT for the current session
SELECT auth.jwt_session_init('your.jwt.token');

-- Now you can use auth functions
SELECT auth.user_id();
```

`auth.jwt_session_init()` checks the token signature and the `exp` claim. The token also needs an integer `jti` (JWT ID) claim. Within one session, each token must have a higher `jti` than the token before it. Otherwise the call fails with `Token ID must be strictly monotonically increasing.`

### Using PostgREST-compatible claims

When no JWK is configured, set claims via the `request.jwt.claims` parameter:

```sql
SET request.jwt.claims = '{"sub": "user-123", "role": "authenticated"}';
SELECT auth.user_id();  -- Returns 'user-123'
```

<Admonition type="warning">
When using the fallback mode without JWK validation, `request.jwt.claims` is a regular Postgres parameter that can be modified by any database user. Ensure your application sets these claims securely before executing user queries.
</Admonition>

## References

- [pg_session_jwt on GitHub](https://github.com/neondatabase/pg_session_jwt)
- [Migrate to the neon_auth functions](/docs/data-api/migrate-auth-functions)
- [Neon Data API documentation](/docs/data-api/overview)
- [Custom authentication providers](/docs/data-api/custom-authentication-providers)
- [Row-Level Security guide](/docs/guides/row-level-security)

<NeedHelp/>
