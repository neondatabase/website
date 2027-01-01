# Data API

The Data API is a PostgREST-compatible REST API over Lakebase Postgres. Browsers and other clients query tables directly with a user's JWT.

## When to use it

Default to Neon Functions for backend logic. Use the Data API when:

- **The app already uses `supabase-js` or PostgREST** and the user wants to keep those queries.
- **The app can't use a Function**, such as a static site in a project where Neon Functions isn't available.

Using Supabase only for Auth or Storage isn't a reason to enable it. The Data API doesn't support Postgres 19, IP Allow, or Private Networking.

## Enable it

Declare it in `neon.ts` and run `neon deploy`, which also writes `NEON_DATA_API_URL` to your local env file:

```typescript
import { defineConfig } from "@neon/config/v1";

export default defineConfig({ auth: true, dataApi: true });
```

To keep another identity provider, such as Clerk or Auth0, pass its JWKS URL instead of enabling Neon Auth. Its tokens need a `sub` claim and `"role": "authenticated"`.

```typescript
export default defineConfig({
  dataApi: {
    authProvider: "external",
    jwksUrl: "https://your-idp/.well-known/jwks.json",
  },
});
```

## Security

Anyone on the internet can call the Data API, and Postgres grants and row-level security (RLS) policies are the only authorization. A table with a grant and no RLS is open to every signed-in user. In a Function, only the queries you write are reachable, and the authorization checks sit next to them in code you can test. That's why we recommend Functions for backend logic.

If you use the Data API:

- **Enable RLS on a table before you grant access to it.** With a grant and no RLS, every signed-in user can read every row.
- **Cover reads and writes in the policy.** `USING` limits the rows a user can see and change, and `WITH CHECK` limits what they can write.
- **Create views with `security_invoker = true`.** Other views run as their owner and return rows that RLS would hide.
- **Grant only what the client needs**, and nothing to `anonymous` unless the data is public.
- **Keep secrets, payments, and rules that span several tables in a Function.**
- **Test as two different users** that neither can read or change the other's rows.

```sql
CREATE TABLE notes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id text NOT NULL DEFAULT auth.user_id(),
  body text NOT NULL
);

ALTER TABLE notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY own_notes ON notes TO authenticated
  USING ((SELECT auth.user_id()) = user_id)
  WITH CHECK ((SELECT auth.user_id()) = user_id);

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON notes TO authenticated;
```

## Use it

`@neon/neon-js/supabase` keeps the `supabase-js` method names and sends the user's token with each query:

```typescript
import { createClient } from "@neon/neon-js/supabase";

const client = createClient({
  auth: { url: import.meta.env.VITE_NEON_AUTH_URL },
  dataApi: { url: import.meta.env.VITE_NEON_DATA_API_URL },
});

const { data, error } = await client.from("notes").select("*");
```

With another identity provider, use [`@neon/postgrest-js`](https://neon.com/docs/data-api/get-started.md).

- `42501 permission denied for table`: the role has no grant. Enabling the Data API through `neon.ts` grants no table access.
- `PGRST205 Could not find the table`: run `neon data-api refresh-schema` after a schema change.

Docs: [overview](https://neon.com/docs/data-api/overview.md), [access control](https://neon.com/docs/data-api/access-control.md), [migrate from Supabase](https://neon.com/docs/import/migrate-from-supabase.md).
