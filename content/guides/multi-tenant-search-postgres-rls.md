---
title: 'Build a multi-tenant search app with Postgres RLS'
subtitle: 'Combine keyword and vector search in a Vite app with Neon Functions, and use row-level security with Managed Better Auth organizations to limit results to the signed-in user''s workspace.'
author: dhanush-reddy
enableTableOfContents: true
createdAt: '2026-12-27T00:00:00.000Z'
updatedOn: '2026-12-28T10:44:24.191Z'
---

Hybrid search combines keyword matching with vector similarity, but it ranks every row a query matches. If two workspaces store documents in the same `documents` table, a search for a shared term returns both workspaces' documents to every signed-in user. You need a filter that scopes rows to the caller's identity.

Row-Level Security (RLS) does that filtering in Lakebase Postgres. When the [Neon Data API](/docs/data-api/overview) runs a query as the signed-in user from [Managed Better Auth](/docs/auth/overview), RLS policies can limit results to that user's workspace. The [Organization plugin](/docs/auth/guides/plugins/organization) in Managed Better Auth manages workspaces, memberships, and invitations for you. The signed-in user's JWT carries the active workspace ID in its claim, and the RLS policy compares that claim to the organization ID in the `documents` table.

In this guide, you'll build **TenantSearch**, an authenticated Vite + React search app that:

- Handles sign-up and sign-in with Managed Better Auth
- Creates workspaces with the Organization plugin that allows users to belong to multiple workspaces
- Embeds the search query through the [Neon AI Gateway](/docs/ai-gateway/overview) from a [Neon Function](/docs/compute/functions/overview)
- Runs a reciprocal rank fusion (RRF) query that combines [Lakebase Search](/docs/ai/lakebase-search) vector and keyword results
- Filters documents to the active workspace with an RLS policy

<Admonition type="note" title="Beta feature">
The Organization plugin is in beta. Workspace creation, active workspace switching, and JWT claims for organizations are supported.
</Admonition>

## How it works

- **Managed Better Auth** stores users, sessions, and organizations in your database and issues a JWT for each signed-in user. Creating an organization makes it the session's active workspace, and the JWT's `o` claim carries its ID, slug, and your role ([Organization claim](/docs/auth/guides/plugins/jwt#organization-claim)).
- **The Data API** validates the JWT, sets the Postgres role from its `role` claim, and exposes the token payload to SQL through `auth.jwt()`, so RLS policies can compare `auth.jwt() -> 'o' ->> 'id'` to `documents.organization_id`.
- **The Neon Function** verifies the same JWT against the branch's JWKS endpoint, then calls AI Gateway to embed the search query.
- **Lakebase Search** adds `lakebase_ann` for vector search and `lakebase_bm25` for keyword search on the `documents` table.

## Prerequisites

Before you begin, make sure you have the following:

1. **Node.js 22 or later:** Download from [nodejs.org](https://nodejs.org/).
2. **A Neon account with AI Gateway credits:** This guide uses the [Neon AI Gateway](/docs/ai-gateway/overview) to generate vector embeddings. The AI Gateway needs [prepaid credits](/docs/ai-gateway/prepaid-credits), which you can buy on any plan, including the Free plan. Sign up at [console.neon.tech](https://console.neon.tech/signup).
3. **The Neon CLI**, installed and authenticated:

   ```bash filename="Terminal"
   npm i -g neon@latest
   neon login
   ```

   See the [Neon CLI quickstart](/docs/cli/quickstart) for more details.

<Steps>

## Set up the Vite project

Create a new Vite + React app and install the dependencies:

```bash filename="Terminal"
npm create vite@latest tenantsearch -- --template react-ts
cd tenantsearch
npm install
npm install @neon/neon-js openai jose drizzle-orm pg hono tailwindcss @tailwindcss/vite
npm install -D drizzle-kit @types/pg dotenv tsx
```

[`@neon/neon-js`](https://www.npmjs.com/package/@neon/neon-js) handles Managed Better Auth sessions, Organization plugin calls, and Data API RPCs from the browser. `hono`, `openai`, and `jose` power the Neon Function that verifies JWTs and calls AI Gateway embeddings. `drizzle-orm` and `pg` define the schema and seed the database. `tailwindcss` and `@tailwindcss/vite` style the app. `drizzle-kit` generates and applies migrations, while `dotenv` and `tsx` load environment variables and run scripts.

Optionally, add the Neon agent skills. Coding assistants such as Claude Code and Cursor then have context for Neon, Lakebase Postgres, Managed Better Auth, the AI Gateway, and Neon Functions:

```bash filename="Terminal"
neon skills -s neon -s neon-postgres -s neon-auth -s neon-ai-gateway -s neon-functions
```

## Create a Neon project

Run `neon link` in your project root to create a Neon project and initialize a `neon.ts` configuration file:

```bash filename="Terminal"
neon link
```

Follow the prompts:

1. **Organization:** Select your Neon organization.
2. **Project:** Choose **Create new project** and name it (for example, `tenantsearch`).
3. **Region**: Choose **AWS US East (Ohio)** (`aws-us-east-2`), **AWS US East (N. Virginia)** (`aws-us-east-1`), **AWS Europe (Frankfurt)** (`aws-eu-central-1`), or **AWS Asia Pacific (Singapore)** (`aws-ap-southeast-1`). This guide uses US East (Ohio). The AI Gateway and Neon Functions are currently available in these regions.
4. **Setup as code:** Accept **Manage this project's Neon setup as code**, then select **Managed Better Auth**, **Data API**, **AI Gateway**, and **Functions**. Postgres is always included.

The `neon link` command generates a `.neon` context file, creates `neon.ts`, and imports your branch's environment variables into `.env.local`. It also scaffolds a placeholder function, `hello.ts`, in your project root and declares it as `functions.hello` in `neon.ts`.

Delete the placeholder `hello.ts` file, as you'll be creating a new function to handle embedding queries:

```bash filename="Terminal"
rm hello.ts
```

Create a new Neon Function for embedding queries:

```bash filename="Terminal"
neon config add function embed --name "Embed query" --source ./functions/embed.ts
```

The command creates `functions/embed.ts` and adds `functions.embed` to `neon.ts`. Update the `embed` entry to pass `ALLOWED_ORIGINS` to the function. Your `neon.ts` should look like this:

```ts filename="neon.ts"
import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: true,
  dataApi: true,
  aiGateway: true,
  functions: {
    embed: {
      name: "Embed query",
      source: "./functions/embed.ts",
      env: {
        ALLOWED_ORIGINS: {
          value: process.env.ALLOWED_ORIGINS ?? "http://localhost:5173,http://localhost:4173",
          required: true,
        },
      },
    },
  },
  branch: (branch) => {
    if (branch.isDefault) { return {}; }
    if (!branch.exists) { return { ttl: "7d" }; }
    return {};
  },
});
```

Remove `hello` from `functions` because `neon link` added it for the placeholder file you deleted. Leaving it in makes `neon deploy` fail because `./hello.ts` no longer exists. If you already deployed `hello` to a branch, remove the deployed function with `neon functions delete hello`.

The configuration file specifies:

- `auth: true`: Enables Managed Better Auth on the branch.
- `dataApi: true`: Enables the Data API with Managed Better Auth as its identity provider.
- `aiGateway: true`: Enables the AI Gateway for embedding requests.
- `functions.embed`: Declares a Neon Function named **Embed query** with the permanent slug `embed` and the handler at `functions/embed.ts`. Neon injects `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, `NEON_AI_GATEWAY_TOKEN`, and `NEON_AI_GATEWAY_BASE_URL` into the function at runtime.
- `ALLOWED_ORIGINS`: Comma-separated origins the function allows for CORS. It defaults to Vite's dev and preview ports (`http://localhost:5173` and `http://localhost:4173`). Add your production origin before deploying.
- `branch`: Sets a 7-day TTL on new non-default branches while keeping the default branch persistent.

Run `neon deploy` to provision the services and deploy the placeholder function on your default branch:

```bash filename="Terminal"
neon deploy
```

The command prints the function URL and writes the branch variables to `.env.local`:

```text
Applied changes
  + Neon Auth
  + Data API
  + function embed
      env set    ALLOWED_ORIGINS

Function URLs
  • embed: https://br-cool-darkness-a1b2c3d4-embed.compute.c-2.us-east-2.aws.neon.tech/

Pulled 10 Neon variables into .env.local
```

The `.env.local` file now contains `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_BRANCH`, `NEON_BRANCH_ID`, `NEON_FUNCTION_HOST_SUFFIX`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, `NEON_DATA_API_URL`, `NEON_AI_GATEWAY_TOKEN`, and `NEON_AI_GATEWAY_BASE_URL`.

## Update the environment file

Add the deployed function URL to `.env.local` as `VITE_EMBED_URL`. The rest of the variables that need to reach the browser are already there, and Vite exposes the two Auth and Data API URLs through `envPrefix` in `vite.config.ts` later in the guide:

```env filename=".env.local"
# Written by the Neon CLI
DATABASE_URL="postgresql://alex:AbC123dEf@ep-cool-darkness-123456-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
DATABASE_URL_UNPOOLED="postgresql://alex:AbC123dEf@ep-cool-darkness-123456.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
NEON_BRANCH="main"
NEON_BRANCH_ID="br-cool-darkness-a1b2c3d4"
NEON_FUNCTION_HOST_SUFFIX=".compute.c-2.us-east-2.aws.neon.tech"
NEON_AUTH_BASE_URL="https://ep-cool-darkness-123456.neonauth.us-east-1.aws.neon.tech/neondb/auth"
NEON_AUTH_JWKS_URL="https://ep-cool-darkness-123456.neonauth.us-east-1.aws.neon.tech/neondb/auth/.well-known/jwks.json"
NEON_DATA_API_URL="https://ep-cool-darkness-123456.apirest.us-east-1.aws.neon.tech/neondb/rest/v1"
NEON_AI_GATEWAY_TOKEN="nt_live_..."
NEON_AI_GATEWAY_BASE_URL="https://br-cool-darkness-a1b2c3d4-api.ai.c-2.us-east-2.aws.neon.tech"

# Exposed to the browser by Vite
VITE_EMBED_URL="https://br-cool-darkness-a1b2c3d4-embed.compute.c-2.us-east-2.aws.neon.tech"
```

<Admonition type="note">
Use the HTTPS Auth and Data API URLs for browser code, not `DATABASE_URL`. The Postgres connection strings contain a password and are only for migrations and the seed script. The public URLs identify the Auth and Data API services and hold no credentials.
</Admonition>

The migrations and seed script use `DATABASE_URL_UNPOOLED` so schema changes run on a direct connection. Keep `NEON_AUTH_JWKS_URL`, `NEON_AI_GATEWAY_TOKEN`, and `NEON_AI_GATEWAY_BASE_URL` on the server. The Neon Function and the seed script use them, and the browser never receives them.

## Create the schema and RLS policy with Drizzle

The app owns one table:

- `documents` stores each document, its workspace, its embedding, and a generated `tsvector` for BM25.

The Organization plugin owns the rest. Managed Better Auth creates and maintains `neon_auth.organization`, `neon_auth.member`, and `neon_auth.invitation` in the `neon_auth` schema. You don't write workspace or membership tables, policies, or migrations for them. Drizzle defines the `documents` table and its RLS policy. Two custom SQL migrations add the Lakebase extensions and grants, which Drizzle doesn't model directly. The app uses Drizzle only for database setup and seeding, and queries Postgres through the Data API.

### Configure Drizzle

Create `drizzle.config.ts` in the project root:

```ts filename="drizzle.config.ts" showLineNumbers
import { config } from 'dotenv';
import type { Config } from 'drizzle-kit';

config({ path: '.env.local' });

export default {
  schema: './src/lib/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL_UNPOOLED!,
  },
} satisfies Config;
```

The config points Drizzle Kit at `src/lib/db/schema.ts` and writes migrations to `drizzle/`. It loads `.env.local` and uses the unpooled connection string for migrations.

### Define the documents table and RLS policy

Create `src/lib/db/schema.ts`:

```ts filename="src/lib/db/schema.ts" showLineNumbers
import { sql } from 'drizzle-orm';
import {
  bigint,
  customType,
  index,
  pgPolicy,
  pgRole,
  pgTable,
  text,
  timestamp,
  vector,
} from 'drizzle-orm/pg-core';

const authenticatedRole = pgRole('authenticated').existing();

const tsvector = customType<{ data: string }>({
  dataType() {
    return 'tsvector';
  },
});

export const documents = pgTable(
  'documents',
  {
    id: bigint('id', { mode: 'number' })
      .primaryKey()
      .generatedByDefaultAsIdentity(),
    organizationId: text('organization_id').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    embedding: vector('embedding', { dimensions: 1024 }),
    bodyTsv: tsvector('body_tsv')
      .notNull()
      .generatedAlwaysAs(sql`to_tsvector('english', title || ' ' || body)`),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('documents_organization_idx').on(table.organizationId),
    pgPolicy('read access follows the active workspace', {
      for: 'select',
      to: authenticatedRole,
      using: sql`${table.organizationId} = (select auth.jwt() -> 'o' ->> 'id')`,
    }),
  ],
).enableRLS();
```

The schema relies on a few details:

- **`authenticated` is an existing role.** `pgRole('authenticated').existing()` tells Drizzle that the Data API creates this role, so Drizzle doesn't try to manage it in migrations.
- **RLS applies to every table scan.** `.enableRLS()` turns on RLS for the table, and the `pgPolicy` limits which rows `authenticated` can read. A table with RLS disabled returns every row to any authenticated user ([RLS states](/docs/data-api/access-control#understanding-rls-states)).
- **The policy reads the active workspace from the JWT.** `auth.jwt()` returns the JWT payload as JSONB. The `o` claim describes the session's active workspace, and `-> 'o' ->> 'id'` extracts its ID as text. The comparison keeps only rows in that workspace. Wrap the extraction in `(SELECT ...)` so Postgres evaluates it once per query instead of once per row ([Auth RLS InitPlan](/docs/data-api/database-advisor#auth-rls-initplan)).
- **A token with no `o` claim matches no rows.** The comparison is NULL when the claim is missing, so a signed-in user with no active workspace sees nothing. The policy fails closed.
- **`organization_id` is text with no foreign key.** JWT claims are strings, and Managed Better Auth manages the `neon_auth.organization` table, so `documents` doesn't couple to the managed schema. The seed script resolves workspace slugs to IDs at runtime.
- **The vector column matches the embedding model.** `vector('embedding', { dimensions: 1024 })` matches the output size of `qwen3-embedding-0-6b`.
- **`body_tsv` is generated by Postgres.** Drizzle maps the `tsvector` type with `customType` and defines `body_tsv` as a stored generated column over `title` and `body`.

### Create the database connection

Create `src/lib/db/index.ts`. The seed script imports this pool and Drizzle instance. The Vite app itself uses the Data API, so the browser never imports `pg`.

```ts filename="src/lib/db/index.ts" showLineNumbers
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL,
  max: 5,
});

pool.on('error', (error) => {
  console.error('Unexpected Postgres pool error:', error);
});

export const db = drizzle(pool, { schema });
```

### Generate and apply migrations

Lakebase Search requires Postgres 16 or later, and new Neon projects use a supported version. The Data API and Managed Better Auth must already be deployed because the RLS policy uses the `authenticated` role and `auth.jwt()`.

First, create a custom migration for the Lakebase extensions:

```bash filename="Terminal"
npx drizzle-kit generate --custom --name=extensions
```

Open `drizzle/0000_extensions.sql` and add:

```sql filename="drizzle/0000_extensions.sql" showLineNumbers
CREATE EXTENSION IF NOT EXISTS lakebase_vector CASCADE;
CREATE EXTENSION IF NOT EXISTS lakebase_text CASCADE;
```

Next, generate the migration for the table, index, RLS, and policy:

```bash filename="Terminal"
npx drizzle-kit generate --name=init
```

Drizzle writes `drizzle/0001_init.sql`. The file creates the `documents` table, enables RLS, adds the workspace index, and creates the `SELECT` policy.

Create a final custom migration for the grants:

```bash filename="Terminal"
npx drizzle-kit generate --custom --name=grants
```

Open `drizzle/0002_grants.sql` and add:

```sql filename="drizzle/0002_grants.sql" showLineNumbers
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON documents TO authenticated;
```

Apply all three migrations:

```bash filename="Terminal"
npx drizzle-kit migrate
```

<Admonition type="warning">
Use `generate` and `migrate` rather than `drizzle-kit push` when changing RLS policies. `push` doesn't reliably apply policy changes.
</Admonition>

The grants are separate because RLS policies filter rows but don't grant table privileges. Drizzle's migrations don't create grants, so without these statements the Data API returns `permission denied` errors. The policy needs no grant on `neon_auth` tables because it reads the workspace ID from the JWT, not from a membership table.

## Build the app

The app has seven parts: a Neon client, a query-embedding helper, a Neon Function, an auth form, a workspace form, a workspace setup page, and a search panel. The Neon client handles auth and Data API calls. The Neon Function verifies the JWT and embeds the query through AI Gateway. The search panel holds the workspace switcher and search, and it never sends a workspace filter.

### Configure Vite and Tailwind

Replace `vite.config.ts` with the React, Tailwind, and environment configuration:

```ts filename="vite.config.ts"
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Expose only the two public Neon URLs, never other NEON_ variables such as tokens
  envPrefix: ['VITE_', 'NEON_AUTH_BASE_URL', 'NEON_DATA_API_URL'],
});
```

Replace the generated `src/index.css` with the Tailwind import:

```css filename="src/index.css"
@import 'tailwindcss';
```

The `envPrefix` tells Vite to expose `NEON_AUTH_BASE_URL` and `NEON_DATA_API_URL` to the browser by name. Listing the two names instead of the `NEON_` prefix keeps `NEON_AI_GATEWAY_TOKEN`, `DATABASE_URL`, and any other Neon variable out of the bundle. Vite exposes every `VITE_` variable by default, which is why the function URL uses the `VITE_EMBED_URL` name.

### Initialize the Neon client

Create `src/vite-env.d.ts` so TypeScript knows the environment variables Vite exposes to the app:

```ts filename="src/vite-env.d.ts" showLineNumbers
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly NEON_AUTH_BASE_URL: string;
  readonly NEON_DATA_API_URL: string;
  readonly VITE_EMBED_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
```

Create `src/lib/neon.ts`. The client reads the Auth and Data API URLs from the Vite environment and attaches the signed-in user's JWT to every query automatically.

```typescript filename="src/lib/neon.ts" showLineNumbers
import { createClient } from '@neon/neon-js';
import { BetterAuthReactAdapter } from '@neon/neon-js/auth/react/adapters';

export const neon = createClient({
  auth: {
    url: import.meta.env.NEON_AUTH_BASE_URL,
    adapter: BetterAuthReactAdapter(),
  },
  dataApi: {
    url: import.meta.env.NEON_DATA_API_URL,
  },
});
```

### Embed queries through a Neon Function

Replace the generated `functions/embed.ts` with the following handler. The function verifies the user's JWT before calling AI Gateway. That keeps `NEON_AI_GATEWAY_TOKEN` on the server and limits gateway usage to signed-in users. Neon injects the Auth, JWKS, and AI Gateway variables into the function at runtime, so the code doesn't read them from `.env.local`.

```typescript filename="functions/embed.ts" showLineNumbers
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import OpenAI from 'openai';

const jwks = createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL!));
const issuer = new URL(process.env.NEON_AUTH_BASE_URL!).origin;
const allowedOrigins = process.env.ALLOWED_ORIGINS!.split(',');

const ai = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const app = new Hono();

app.use(
  '*',
  cors({
    origin: allowedOrigins,
    allowMethods: ['POST', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  }),
);

app.post('/', async (c) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'You must be signed in to search.' }, 401);
  }

  try {
    await jwtVerify(authHeader.slice('Bearer '.length), jwks, {
      algorithms: ['EdDSA'],
      issuer,
      audience: issuer,
    });
  } catch {
    return c.json({ error: 'You must be signed in to search.' }, 401);
  }

  const body = await c.req.json<{ query?: string }>().catch(() => ({}));
  const query = body.query?.trim();
  if (!query) {
    return c.json({ error: 'Enter a search query.' }, 400);
  }

  const { data } = await ai.embeddings.create({
    model: 'qwen3-embedding-0-6b',
    input: query,
    encoding_format: 'float',
  });

  return c.json({ embedding: data[0].embedding });
});

export default app;
```

Managed Better Auth signs its JWTs with EdDSA and sets both `iss` and `aud` to the origin of your Auth URL. The verification call checks the signature against the JWKS URL and checks the algorithm, issuer, and audience against those expected values. See [Verify a Managed Better Auth JWT](/docs/auth/guides/plugins/jwt#verification-example).

The function has a public URL, so it checks the token on every request. CORS limits which browser origins can read the response, and the JWT check rejects callers who are not signed in. The `ALLOWED_ORIGINS` value comes from `neon.ts`.

Deploy the updated function so the branch runs this handler instead of the placeholder:

```bash filename="Terminal"
neon deploy
```

Create `src/lib/embed.ts` to call the function from the browser. It sends the session token in the `Authorization` header and returns the embedding vector:

```typescript filename="src/lib/embed.ts" showLineNumbers
export async function embedQuery(query: string, token: string): Promise<number[]> {
  if (!query.trim()) {
    throw new Error('Enter a search query.');
  }

  const response = await fetch(import.meta.env.VITE_EMBED_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query }),
  });

  const payload = (await response.json()) as { embedding?: number[]; error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? 'Could not embed the search query.');
  }
  if (!payload.embedding) {
    throw new Error('The embed function returned no embedding.');
  }

  return payload.embedding;
}
```

### Add the auth form

Create `src/components/auth-form.tsx`. It handles both sign-up and sign-in with email and password. After authentication, `useSession()` in `App.tsx` updates and renders the search panel.

<details>
<summary>View code: src/components/auth-form.tsx</summary>

```tsx filename="src/components/auth-form.tsx" showLineNumbers
import { useState, type FormEvent } from 'react';
import { neon } from '../lib/neon';

const inputClass =
  'mt-1.5 block w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100';

type AuthFormProps = {
  mode: 'sign-in' | 'sign-up';
  onModeChange: (mode: 'sign-in' | 'sign-up') => void;
};

export function AuthForm({ mode, onModeChange }: AuthFormProps) {
  const isSignUp = mode === 'sign-up';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isSignUp) {
        await neon.auth.signUp.email({ name, email, password });
      } else {
        await neon.auth.signIn.email({ email, password });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-6 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-sm font-bold text-emerald-600 dark:text-emerald-400">
            T
          </span>
          <span className="text-base font-semibold tracking-tight">TenantSearch</span>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight">
          {isSignUp ? 'Create your account' : 'Welcome back'}
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {isSignUp
            ? 'Sign up to create a workspace and search its documents.'
            : 'Sign in to search your workspace documents.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {isSignUp && (
            <div>
              <label
                htmlFor="name"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
              >
                Name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                required
                placeholder="Alex Lopez"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={inputClass}
              />
            </div>
          )}

          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
            >
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              placeholder="alex@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              placeholder="At least 8 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={inputClass}
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
          >
            {loading
              ? isSignUp
                ? 'Creating account...'
                : 'Signing in...'
              : isSignUp
                ? 'Create account'
                : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
          {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
          <button
            type="button"
            onClick={() => onModeChange(isSignUp ? 'sign-in' : 'sign-up')}
            className="font-medium text-zinc-900 underline underline-offset-4 hover:text-emerald-600 dark:text-zinc-100 dark:hover:text-emerald-400"
          >
            {isSignUp ? 'Sign in' : 'Sign up'}
          </button>
        </p>
      </div>
    </main>
  );
}
```

</details>

### Add the workspace forms

Create `src/components/workspace-form.tsx`. It renders the name and slug fields and calls `organization.create()` from the Organization plugin with `keepCurrentActiveOrganization: true`. Creating a workspace adds the creator as its owner and leaves the current active workspace in place. The search panel selects the first workspace when the session has none.

```tsx filename="src/components/workspace-form.tsx" showLineNumbers collapse={34-92}
import { useState, type FormEvent } from 'react';
import { neon } from '../lib/neon';

const inputClass =
  'mt-1.5 block w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100';

export function WorkspaceForm({ onCreated }: { onCreated: () => void | Promise<void> }) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await neon.auth.organization.create({
        name,
        slug,
        keepCurrentActiveOrganization: true,
      });
      setName('');
      setSlug('');
      await onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the workspace.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label
          htmlFor="workspace-name"
          className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
        >
          Name
        </label>
        <input
          id="workspace-name"
          name="name"
          type="text"
          required
          placeholder="Acme Support"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={inputClass}
        />
      </div>

      <div>
        <label
          htmlFor="workspace-slug"
          className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
        >
          Slug
        </label>
        <input
          id="workspace-slug"
          name="slug"
          type="text"
          required
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          placeholder="acme-support"
          value={slug}
          onChange={(event) => setSlug(event.target.value)}
          className={inputClass}
        />
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Lowercase letters, numbers, and hyphens. The seed script looks up workspaces by slug.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
      >
        {loading ? 'Creating workspace...' : 'Create workspace'}
      </button>
    </form>
  );
}
```

Create `src/components/workspace-setup.tsx`. The search panel renders this page when the signed-in user belongs to no workspace.

```tsx filename="src/components/workspace-setup.tsx" showLineNumbers
import { WorkspaceForm } from './workspace-form';

export function WorkspaceSetup({ onCreated }: { onCreated: () => void | Promise<void> }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-6 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-sm font-bold text-emerald-600 dark:text-emerald-400">
            T
          </span>
          <span className="text-base font-semibold tracking-tight">TenantSearch</span>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight">Create a workspace</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          A workspace holds the documents you search. You become its owner.
        </p>

        <div className="mt-6">
          <WorkspaceForm onCreated={onCreated} />
        </div>
      </div>
    </main>
  );
}
```

### Add the search panel

Create `src/components/search-panel.tsx`. It loads the user's workspaces and gets a fresh JWT from the current session. It then asks the Neon Function for the query embedding and calls the `hybrid_search` function through the Data API. The header has a workspace switcher, and the page has a "Create another workspace" form.

```tsx filename="src/components/search-panel.tsx" showLineNumbers collapse={164-293}
import { useEffect, useState, type FormEvent } from 'react';
import { embedQuery } from '../lib/embed';
import { neon } from '../lib/neon';
import { WorkspaceForm } from './workspace-form';
import { WorkspaceSetup } from './workspace-setup';

type SearchResult = {
  id: number;
  organization_id: string;
  title: string;
  body: string;
  rrf_score: number;
};

type Workspace = {
  id: string;
  name: string;
  slug: string;
};

const inputClass =
  'block w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100';

export function SearchPanel({ email }: { email: string }) {
  const { data: activeWorkspace } = neon.auth.useActiveOrganization();
  const [workspaces, setWorkspaces] = useState<Workspace[] | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  async function loadWorkspaces() {
    const { data } = await neon.auth.organization.list();
    const list = data ?? [];
    const { data: current } = await neon.auth.getSession({
      fetchOptions: { headers: { 'X-Force-Fetch': 'true' } },
    });
    const activeId = current?.session.activeOrganizationId;
    if (list.length > 0 && !list.some((workspace) => workspace.id === activeId)) {
      await neon.auth.organization.setActive({ organizationId: list[0].id });
    }
    return list;
  }

  useEffect(() => {
    let active = true;

    loadWorkspaces()
      .then((list) => {
        if (active) setWorkspaces(list);
      })
      .catch((err) => {
        if (active) {
          setWorkspaces([]);
          setLoadError(err instanceof Error ? err.message : 'Could not load workspaces.');
        }
      });

    return () => {
      active = false;
    };
  }, []);

  async function refreshWorkspaces() {
    try {
      setLoadError(null);
      setWorkspaces(await loadWorkspaces());
    } catch (err) {
      setWorkspaces([]);
      setLoadError(err instanceof Error ? err.message : 'Could not load workspaces.');
    }
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const { data: current } = await neon.auth.getSession({
        fetchOptions: { headers: { 'X-Force-Fetch': 'true' } },
      });
      const token = current?.session.token;
      if (!token) throw new Error('You must be signed in to search.');

      const embedding = await embedQuery(query, token);
      const { data, error } = await neon.rpc('hybrid_search', {
        query_text: query,
        query_embedding: JSON.stringify(embedding),
        match_limit: 5,
      });
      if (error) throw error;

      setResults((data ?? []) as SearchResult[]);
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSwitch(organizationId: string) {
    if (!organizationId) return;

    setError(null);
    try {
      await neon.auth.organization.setActive({ organizationId });
      setResults([]);
      setSearched(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not switch workspaces.');
    }
  }

  async function handleWorkspaceCreated() {
    setError(null);
    await refreshWorkspaces();
    setResults([]);
    setSearched(false);
  }

  async function handleSignOut() {
    try {
      await neon.auth.signOut();
      setResults([]);
      setSearched(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign out.');
    }
  }

  if (workspaces === null) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-50 text-sm text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
        Loading...
      </main>
    );
  }

  if (workspaces.length === 0 && loadError) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-zinc-50 px-4 text-center font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        <p className="text-sm text-red-700 dark:text-red-300">{loadError}</p>
        <button
          type="button"
          onClick={() => refreshWorkspaces()}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
        >
          Retry
        </button>
      </main>
    );
  }

  if (workspaces.length === 0) {
    return <WorkspaceSetup onCreated={refreshWorkspaces} />;
  }

  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <nav className="sticky top-0 z-10 border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/80">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-xs font-bold text-emerald-600 dark:text-emerald-400">
              T
            </span>
            <span className="text-sm font-semibold tracking-tight">TenantSearch</span>
            <span className="hidden rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 sm:inline-block dark:text-emerald-300">
              RLS filtered
            </span>
          </div>

          <div className="flex items-center gap-3">
            <select
              aria-label="Active workspace"
              value={activeWorkspace?.id ?? workspaces[0]?.id ?? ''}
              onChange={(event) => handleSwitch(event.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
            >
              {workspaces.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>
            <span className="hidden max-w-[160px] truncate text-xs text-zinc-600 sm:inline dark:text-zinc-400">
              {email}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Sign out
            </button>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-3xl px-6 py-10">
        <header className="mb-8">
          <h1 className="text-2xl font-semibold tracking-tight">Search documents</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Hybrid keyword and vector search in {activeWorkspace?.name ?? 'your workspace'}.
          </p>
        </header>

        <form
          onSubmit={handleSearch}
          className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <label
            htmlFor="query"
            className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
          >
            Query
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="query"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Try E1042 refund"
              className={`flex-1 ${inputClass}`}
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
            >
              {loading ? 'Searching...' : 'Search'}
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}
        </form>

        {searched && results.length === 0 && (
          <div className="mt-6 rounded-2xl border border-dashed border-zinc-300 bg-white/60 px-6 py-10 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              No matching documents
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Results are limited to your active workspace. Select a workspace in the header, then
              search again.
            </p>
          </div>
        )}

        {results.length > 0 && (
          <section className="mt-6 space-y-3">
            <h2 className="text-base font-semibold tracking-tight">Results</h2>
            <ul className="space-y-3">
              {results.map((result) => (
                <li
                  key={result.id}
                  className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="flex items-start justify-between gap-4">
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {result.title}
                    </h3>
                    <span className="shrink-0 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-zinc-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400">
                      RRF {result.rrf_score.toFixed(4)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{result.body}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <details className="mt-8 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <summary className="cursor-pointer text-sm font-medium text-zinc-900 dark:text-zinc-100">
            Create another workspace
          </summary>
          <div className="mt-4">
            <WorkspaceForm onCreated={handleWorkspaceCreated} />
          </div>
        </details>
      </main>
    </div>
  );
}
```

A few details about how the panel uses the Organization plugin:

- **The switcher calls `organization.setActive()`.** Switching updates the server-side session's active workspace. Because `getSession()` is cached, the next forced-fetch `getSession()` returns a JWT whose `o` claim points at the new workspace. Results follow the switch with no change to the query.
- **The session needs an active workspace.** Signing in creates a fresh session with no active workspace, and a token with no `o` claim matches no rows. `loadWorkspaces()` checks the session's `activeOrganizationId` and selects the first workspace when the session has none, so search works right after sign-in.
- **Search forces a fresh session token.** `@neon/neon-js` returns a cached session from `getSession()` by default, and a cached JWT still carries the previous active workspace. The `X-Force-Fetch` header bypasses the cache, so the Neon Function and the Data API call use a token for the current active workspace, and the RLS policy follows it. `X-Force-Fetch` is an internal `@neon/neon-js` header, so pin the SDK version if you rely on it.
- **Creating a workspace keeps the current active workspace.** `organization.create()` switches the active organization by default. Passing `keepCurrentActiveOrganization: true` keeps the current workspace, and `loadWorkspaces()` selects the first workspace only when the session has none.
- **The search never sends a workspace filter.** The Data API attaches the user's JWT to `neon.rpc()`, and the RLS policy compares `documents.organization_id` to the active workspace in the JWT's `o` claim.

### Add the app entry point

Replace `src/App.tsx` with the following component. It renders the auth form for signed-out visitors and the search panel for signed-in users. The search panel shows the workspace setup form until the user creates a workspace. `src/main.tsx` already renders `App` and imports `src/index.css`, so you don't need to change it:

```tsx filename="src/App.tsx" showLineNumbers
import { useState } from 'react';
import { AuthForm } from './components/auth-form';
import { SearchPanel } from './components/search-panel';
import { neon } from './lib/neon';

export default function Home() {
  const { data: session, isPending } = neon.auth.useSession();
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');

  if (isPending) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-50 text-sm text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
        Loading...
      </main>
    );
  }

  if (!session?.user) {
    return <AuthForm mode={mode} onModeChange={setMode} />;
  }

  return <SearchPanel email={session.user.email} />;
}
```

Update the `<title>` in `index.html` so the browser tab shows the app's name:

```html filename="index.html"
<title>TenantSearch</title>
```

Run lint and a production build to confirm the app compiles:

```bash filename="Terminal"
npm run lint && npm run build
```

## Start the app and create three workspaces

Start the development server:

```bash filename="Terminal"
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) and set up the test users and their workspaces:

1. Sign up `alice@example.com` with password `AbC123dEf`.
2. The app shows the workspace setup form. Create a workspace named **Acme Support** with slug **acme-support**. Creating it makes Acme Support the active workspace for Alice's session.
3. Sign out, then sign up `bob@example.com` with password `AbC123dEf`.
4. Create a workspace named **Globex Support** with slug **globex-support**.
5. Expand **Create another workspace** and create **Globex Labs** with slug **globex-labs**. Creating a second workspace adds it to the switcher and keeps Globex Support as Bob's active workspace because the form passes `keepCurrentActiveOrganization: true`.

Use a private browser window or sign out between accounts so each user gets a separate session. The seed script looks up all three workspaces by slug in `neon_auth.organization`, so create them with these exact slugs before running it.

![TenantSearch sign-up form with name, email, and password fields](/docs/guides/tenantsearch-sign-up.png)

![TenantSearch workspace setup form with name and slug fields](/docs/guides/tenantsearch-create-workspace.png)

## Seed documents

Create `scripts/seed.ts`. The script finds all three workspaces by slug, embeds five documents through AI Gateway, inserts them with Drizzle, and builds the vector and BM25 indexes. Workspaces and memberships come from the Organization plugin, so the script seeds documents only.

```typescript filename="scripts/seed.ts" showLineNumbers
import OpenAI from 'openai';
import { sql } from 'drizzle-orm';
import { db, pool } from '../src/lib/db';
import { documents } from '../src/lib/db/schema';

const ai = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const workspaceSlugs = ['acme-support', 'globex-support', 'globex-labs'];

const docs = [
  {
    workspace: 'acme-support',
    title: 'Acme refund policy',
    body: 'Acme refunds go back to the original payment card within five business days. Error code E1042 means the bank declined the card.',
  },
  {
    workspace: 'acme-support',
    title: 'Acme password reset',
    body: 'To reset your Acme password, open Settings and choose Security.',
  },
  {
    workspace: 'globex-support',
    title: 'Globex refund policy',
    body: 'Globex refunds are issued as store credit within ten business days. Error code E1042 means the bank declined the card.',
  },
  {
    workspace: 'globex-support',
    title: 'Globex two-factor authentication',
    body: 'Globex requires two-factor authentication when you sign in from a new device.',
  },
  {
    workspace: 'globex-labs',
    title: 'Globex Labs refund policy',
    body: 'Globex Labs refunds are issued as store credit within three business days. Error code E1042 means the bank declined the card.',
  },
];

async function seed() {
  const { rows: workspaces } = await pool.query<{ id: string; slug: string }>(
    'SELECT id, slug FROM neon_auth.organization WHERE slug = ANY($1)',
    [workspaceSlugs],
  );
  const workspaceIds = new Map(workspaces.map((workspace) => [workspace.slug, workspace.id]));

  for (const slug of workspaceSlugs) {
    if (!workspaceIds.has(slug)) {
      throw new Error(`Create the ${slug} workspace in the app before running this script.`);
    }
  }

  await db.execute(sql`DROP INDEX IF EXISTS documents_embedding_idx`);
  await db.execute(sql`DROP INDEX IF EXISTS documents_bm25_idx`);
  await db.execute(sql`TRUNCATE documents RESTART IDENTITY`);

  for (const doc of docs) {
    const { data } = await ai.embeddings.create({
      model: 'qwen3-embedding-0-6b',
      input: `${doc.title}\n${doc.body}`,
      encoding_format: 'float',
    });

    await db.insert(documents).values({
      organizationId: workspaceIds.get(doc.workspace)!,
      title: doc.title,
      body: doc.body,
      embedding: data[0].embedding,
    });
  }

  await db.execute(sql`
    CREATE INDEX documents_embedding_idx ON documents
    USING lakebase_ann (embedding vector_cosine_ops)
  `);
  await db.execute(sql`
    CREATE INDEX documents_bm25_idx ON documents
    USING lakebase_bm25 (body_tsv tsvector_bm25_ops)
    WITH (default_limit = 40, prefilter = true)
  `);

  console.log('Seeded documents.');
}

seed()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
```

Run the script with `.env.local` loaded:

```bash filename="Terminal"
npx tsx --env-file=.env.local scripts/seed.ts
```

The script builds both search indexes after inserting the rows. `lakebase_bm25` computes corpus-wide statistics at index build time, and `lakebase_ann` partitions vectors from the data it sees ([keep the index accurate](/docs/extensions/lakebase-text#keep-the-index-accurate)). The BM25 index also sets `prefilter = true`, which evaluates filter conditions before BM25 scoring when a filter removes most rows ([prefilter](/docs/extensions/lakebase-text#prefilter)). That helps when a workspace or policy filter is strict and cheap to evaluate.

Re-running the seed script drops and recreates `documents_bm25_idx`. Because `to_bm25query` resolves the index name when the function is created, re-run `scripts/hybrid-search.sql` after re-seeding.

<Admonition type="note" title="Vector recall under a strict RLS filter">
`lakebase_ann.prefilter` is off by default, so the vector branch applies the RLS policy after the index returns its candidates. With five documents, every row is a candidate and recall is unaffected. On a large table where one workspace is a small share of the rows, the candidates can include many rows the policy removes. The branch then returns fewer of that workspace's best matches than expected. If recall drops, enable `lakebase_ann.prefilter` or raise `lakebase_ann.probes` ([vector prefilter](/docs/extensions/lakebase-vector#prefilter)).
</Admonition>

## Create the hybrid search function

Create `scripts/hybrid-search.sql` with the RRF query from [Hybrid search in Postgres](/guides/hybrid-search-postgres-bm25-vector-rrf). Create the function after the seed script builds `documents_bm25_idx`, because `to_bm25query` resolves the index name when the function is created.

```sql filename="scripts/hybrid-search.sql" showLineNumbers
CREATE OR REPLACE FUNCTION hybrid_search(
  query_text text,
  query_embedding text,
  match_limit int DEFAULT 10
)
RETURNS TABLE (
  id bigint,
  organization_id text,
  title text,
  body text,
  rrf_score double precision
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH vector_ranked AS (
    SELECT id, RANK() OVER (ORDER BY dist) AS rank
    FROM (
      SELECT id, embedding <=> query_embedding::vector(1024) AS dist
      FROM documents
      WHERE embedding IS NOT NULL
      ORDER BY dist
      FETCH FIRST 40 ROWS WITH TIES
    ) v
  ),
  keyword_ranked AS (
    SELECT id, RANK() OVER (ORDER BY score) AS rank
    FROM (
      SELECT id, score
      FROM (
        SELECT id, body_tsv <@> to_bm25query(
          to_tsvector('english', query_text), 'documents_bm25_idx'
        ) AS score
        FROM documents
      ) AS scored
      WHERE score < 0
      ORDER BY score, id
      LIMIT 40
    ) k
  )
  SELECT d.id, d.organization_id, d.title, d.body,
    COALESCE(1.0 / (60 + v.rank), 0) + COALESCE(1.0 / (60 + k.rank), 0) AS rrf_score
  FROM documents d
  LEFT JOIN vector_ranked v ON d.id = v.id
  LEFT JOIN keyword_ranked k ON d.id = k.id
  WHERE v.id IS NOT NULL OR k.id IS NOT NULL
  ORDER BY rrf_score DESC, d.id
  LIMIT LEAST(match_limit, 50);
$$;

REVOKE ALL ON FUNCTION hybrid_search(text, text, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION hybrid_search(text, text, int) TO authenticated;
```

Run the SQL file on your branch:

```bash filename="Terminal"
neon psql main -- -f scripts/hybrid-search.sql
```

Four details about this function:

- **`SECURITY INVOKER` keeps the caller's role.** The Data API calls the function as `authenticated`, so the RLS policy on `documents` runs inside both CTEs. A `SECURITY DEFINER` function would run as its owner and bypass RLS unless you added checks yourself.
- **RLS filters before `RANK()` and `LIMIT`.** Each branch scans `documents` under the same policy, so rows from another workspace don't reach the ranking CTEs. With `lakebase_ann.prefilter` off, the vector index selects candidates before the RLS filter, so other workspaces' rows can still take candidate slots; see the vector recall note under [Seed documents](#seed-documents).
- **`query_embedding` is text.** The Data API passes JSON parameters to Postgres, and accepting the vector as text avoids PostgREST needing to map the `vector` type. The function casts it to `vector(1024)` inside the query.
- **The function is capped.** `LEAST(match_limit, 50)` limits how many rows a caller can request.

Refresh the Data API schema cache so it sees the new function:

```bash filename="Terminal"
neon data-api refresh-schema --database neondb
```

You can also go to **Postgres database** > **Data API** in the Neon Console and click **Refresh schema cache** ([refresh schema cache](/docs/data-api/get-started#refresh-schema-cache)). Run this step after you add or change tables or functions that the Data API exposes.

## Test workspace isolation

1. Sign in as `alice@example.com` and search for `E1042 refund`.
2. Sign in as `bob@example.com` in a separate browser session and search for `E1042 refund`.

Alice gets only documents from **Acme Support**, and Bob gets only documents from **Globex Support**. The top result is each workspace's own refund policy:

| User  | Workspace      | Top result           | RRF score |
| ----- | -------------- | -------------------- | --------- |
| Alice | Acme Support   | Acme refund policy   | 0.0328    |
| Bob   | Globex Support | Globex refund policy | 0.0328    |

![TenantSearch results for alice@example.com showing only Acme Support documents](/docs/guides/tenantsearch-alice-results.png)

![TenantSearch results for bob@example.com showing only Globex Support documents](/docs/guides/tenantsearch-bob-results.png)

All three workspaces have a refund policy containing `E1042`, so a search without RLS would return every policy to every user. Here, the policy filters each query to the caller's active workspace before the vector and keyword branches rank rows.

The vector branch returns other documents from the same workspace as well. That's why each user sees a second result from their own workspace, and neither user sees a document from another workspace.

## Switch the active workspace

Bob belongs to two workspaces. Watch the results follow the active one:

1. As Bob, select **Globex Labs** in the workspace switcher and search for `E1042 refund` again.
2. Select **Globex Support** in the switcher and search again.

In Globex Labs, Bob gets only the **Globex Labs refund policy**. Back in Globex Support, the same query returns the **Globex refund policy** and **Globex two-factor authentication** again. Each switch calls `organization.setActive()`, so the next search ran with a JWT whose `o` claim points at the new workspace, and the policy followed it. One user, two workspaces, and the database enforces the boundary.

![TenantSearch results for bob@example.com after switching to Globex Labs, showing only the Globex Labs document](/docs/guides/tenantsearch-switch-workspace.png)

### Verify that RLS is the boundary

To see the policy doing the filtering, disable RLS on `documents` and run the same search as Alice:

```bash filename="Terminal"
neon psql main -- -c "ALTER TABLE documents DISABLE ROW LEVEL SECURITY;"
```

Alice now gets documents from all three workspaces, because `hybrid_search` runs as the `authenticated` role with no policy left to filter the table:

![TenantSearch results for alice@example.com after disabling RLS, showing documents from Acme Support, Globex Support, and Globex Labs](/docs/guides/tenantsearch-rls-disabled.png)

Re-enable RLS before you continue:

```bash filename="Terminal"
neon psql main -- -c "ALTER TABLE documents ENABLE ROW LEVEL SECURITY;"
```

<Admonition type="warning">
Disabling RLS on an exposed table removes the only per-row permission check for that table. Turn it back on immediately after testing.
</Admonition>

You can also inspect the seeded rows from your terminal:

```bash filename="Terminal"
neon psql main -- -c "SELECT o.name, count(d.id) AS documents FROM neon_auth.organization o LEFT JOIN documents d ON d.organization_id = o.id::text GROUP BY o.name ORDER BY o.name;"
```

The `neon psql` connection uses the table owner, so it can inspect every workspace. It shows two documents for Acme Support, two for Globex Support, and one for Globex Labs. The cast to text matches the `organization_id` column type.

</Steps>

## Deploy to production

The Vite build is a static site, and the Neon Function runs on your branch. Upload `dist/` to any static host such as Vercel, Netlify, or Cloudflare Pages. The browser talks to Managed Better Auth, the Data API, and the embed function directly.

Before going live:

1. **Allow your production origin to call the embed function:** Add it to `ALLOWED_ORIGINS` in `.env.local` and redeploy. Include localhost origins only for local testing.

   ```env filename=".env.local"
   ALLOWED_ORIGINS="http://localhost:5173,http://localhost:4173,https://app.example.com"
   ```

   ```bash filename="Terminal"
   neon deploy --env .env.local
   ```

2. **Build the frontend with production variables:** Set `VITE_EMBED_URL`, `NEON_AUTH_BASE_URL`, and `NEON_DATA_API_URL` in your host's build settings, or create `.env.production` before building. Vite inlines these values at build time, so rebuild when the branch's URLs change.

   ```env filename=".env.production"
   VITE_EMBED_URL="https://br-cool-darkness-a1b2c3d4-embed.compute.c-2.us-east-2.aws.neon.tech"
   NEON_AUTH_BASE_URL="https://ep-cool-darkness-123456.neonauth.us-east-1.aws.neon.tech/neondb/auth"
   NEON_DATA_API_URL="https://ep-cool-darkness-123456.apirest.us-east-1.aws.neon.tech/neondb/rest/v1"
   ```

   ```bash filename="Terminal"
   npm run build
   ```

3. **Register your production origin and review auth settings:** Add it as a trusted domain so Managed Better Auth accepts production sign-up and sign-in requests, then review the [Auth production checklist](/docs/auth/production-checklist) for custom SMTP and email verification:

   ```bash filename="Terminal"
   neon neon-auth domain add https://app.example.com --branch main
   ```

For staging or preview environments, run `neon checkout staging --create && neon deploy`. Each branch has its own Auth, Data API, and function URLs, so update the build variables and rebuild the frontend after checkout. See [Branching authentication](/docs/auth/branching-authentication).

## Production considerations

Before shipping to real users, add the safeguards below.

### Keep RLS on every exposed table

RLS disabled means no filtering for any authenticated user. RLS enabled with no policy blocks all rows. Enable RLS on every table the Data API exposes. Check the Data API page in the Neon Console or run the [Data API Advisors](/docs/data-api/database-advisor) before exposing data.

### Decide between active workspace and full membership

The policy in this guide scopes rows to the session's active workspace. A user who belongs to two workspaces sees one at a time, and the `o` claim decides which. If users should see every workspace they belong to in one query, write the policy against the membership table the plugin manages instead. Compare `documents.organization_id` to `m."organizationId"::text` in `neon_auth.member` where `m."userId" = auth.uid()`. Make sure the `authenticated` role has `USAGE` on the `neon_auth` schema and `SELECT` on `neon_auth.member`. The [neon-auth-orgs example](https://github.com/neondatabase/neon-js/tree/main/examples/neon-auth-orgs-example) shows the managed table layout, and the [Data API Advisors](/docs/data-api/database-advisor) flag common policy mistakes.

A membership policy runs a subquery for every candidate row, so profile the policy under load. You can't alter managed `neon_auth` tables to add indexes. If that becomes a bottleneck, prefer the `o` claim comparison, which is a single equality that Postgres evaluates once per query.

### Keep filters inside both search branches

RLS filters every `documents` scan, including both CTEs. If you also filter by tenant, owner, or status in SQL, apply the condition in both `vector_ranked` and `keyword_ranked` before each branch caps its candidates. Filtering after fusion lets excluded rows take candidate slots. With `lakebase_ann.prefilter` off, the vector index can still choose candidates before the SQL filter ([vector prefilter](/docs/extensions/lakebase-vector#prefilter)).

### Keep the AI Gateway token on the server

Only `functions/embed.ts` and `scripts/seed.ts` read `NEON_AI_GATEWAY_TOKEN`. The function verifies the user's JWT before calling AI Gateway, so signed-out visitors can't spend your credits. The browser only receives `VITE_EMBED_URL`, `NEON_AUTH_BASE_URL`, and `NEON_DATA_API_URL`. Never add the token or `NEON_AI_GATEWAY_TOKEN` to `envPrefix` or a `VITE_` variable.

## Resources

- [Hybrid search in Postgres: combine BM25 and vector search with RRF](/guides/hybrid-search-postgres-bm25-vector-rrf)
- [Lakebase Search](/docs/ai/lakebase-search)
- [Managed Better Auth Organization plugin](/docs/auth/guides/plugins/organization)
- [Neon Data API](/docs/data-api/overview)
- [Neon Functions overview](/docs/compute/functions/overview)
- [Multi-tenant example app with the Organization plugin](https://github.com/neondatabase/neon-js/tree/main/examples/neon-auth-orgs-example)

<NeedHelp/>
