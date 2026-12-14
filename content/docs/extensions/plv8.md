---
title: The plv8 extension (deprecated)
subtitle: JavaScript procedural language for Postgres, no longer available on Neon
summary: >-
  plv8, the Postgres extension for writing stored procedures and functions in
  JavaScript via the V8 engine, is deprecated on Neon and blocked from new
  installs due to security risks from embedding V8 inside Postgres. Use this
  page to understand what is blocked (CREATE EXTENSION plv8 returns a
  deprecation error) and what migration paths exist. Recommended alternatives
  include rewriting JavaScript-in-SQL logic in plpgsql or moving it to
  application or worker code outside the database.
enableTableOfContents: false
updatedOn: '2026-11-29T11:28:52.269Z'
---

<Admonition type="warning" title="The plv8 extension is deprecated on Neon.">

**plv8** is deprecated because of **security risks** tied to embedding the V8 JavaScript engine inside Postgres. Neon blocks **`CREATE EXTENSION plv8`** with an explicit deprecation message: `extension "plv8" is deprecated and no longer allowed`.

The **`plcoffee`** (CoffeeScript) and **`plls`** (LiveScript) extensions ship with plv8 on Postgres 14, 15, and 16 and run on the same V8 engine, so they're deprecated too. Neon also blocks **`CREATE EXTENSION plcoffee`** and **`CREATE EXTENSION plls`**. Databases that already have them keep working until you drop them.

**If you use plv8 today:** move business logic out of JavaScript-in-SQL. For example, rewrite functions in **[plpgsql](https://www.postgresql.org/docs/current/plpgsql.html)** or run JavaScript in your **application** or **worker** layer. Then drop **`plv8`** from databases that still have it. See also [Supported Postgres extensions](/docs/extensions/pg-extensions).

**Alternatives:**

- **SQL and built-in languages:** [plpgsql](https://www.postgresql.org/docs/current/plpgsql.html) (Postgres default procedural language); [plpgsql_check](https://pgxn.org/dist/plpgsql_check/) for optional validation in CI
- **Calling external services:** make HTTP calls from application code or a worker, or queue the work for a background process. Neon doesn't offer the `http` or `pg_net` extensions.

Upstream project (reference only): [plv8 on GitHub](https://github.com/plv8/plv8).

</Admonition>

Neon previously shipped **plv8** so you could write Postgres functions in JavaScript via the V8 engine. That capability is **no longer offered** on new installs.
