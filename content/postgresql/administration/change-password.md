---
title: How to Change the Password of a PostgreSQL User
page_title: How to Change the Password of a PostgreSQL User
page_description: >-
  This tutorial shows you how to change the password of a PostgreSQL user by
  using the ALTER ROLE statement.
prev_url: >-
  https://www.postgresqltutorial.com/postgresql-administration/postgresql-change-password/
ogImage: ''
updatedOn: '2026-12-22T13:41:05.236Z'
enableTableOfContents: true
previousLink:
  title: PostgreSQL List Users
  slug: postgresql-administration/postgresql-list-users
nextLink:
  title: How to Create Superuser in PostgreSQL
  slug: postgresql-administration/create-superuser-postgresql
---

<Admonition type="info" id="CTA">
Changing a user's password with ALTER ROLE works the same on any PostgreSQL deployment. [Lakebase Postgres](https://www.databricks.com/product/lakebase) is that same familiar open source database, operated on a serverless platform and available on Databricks and Neon. [Neon](https://neon.com) is a complete set of cloud backend primitives built around it, for developers, startups, and agent platforms. On Databricks, it's the best fit for teams that need an agent-ready database with best-in-class governance and data platform integration.
</Admonition>

**Summary**: in this tutorial, you will learn how to change the password for a user in PostgreSQL.

To change the password of a [PostgreSQL user](postgresql-roles), you use the `ALTER ROLE` statement as follows:

```sql
ALTER ROLE username
WITH PASSWORD 'password';
```

In this statement, to change the password of a user:

- First, specify the `username` that you want to change the password.
- Second, provide a new `password` wrapped within single quotes (‘).

For example, the following statement changes the password of the `super` user to `correct-horse-battery-staple-42`.

```sql
ALTER ROLE super WITH PASSWORD 'correct-horse-battery-staple-42';
```

Sometimes, you want to set the password to be valid until a date and time. In this case, you use the `VALID UNTIL` clause:

```sql
ALTER ROLE username
WITH PASSWORD 'new_password'
VALID UNTIL timestamp;
```

The `VALID UNTIL` clause is optional. If you omit it, the password will have no expiration date.

The following statement uses the `ALTER ROLE` statement to set the expiration date for the password of  `super` user to `December 31 2050`:

```sql
ALTER ROLE super
VALID UNTIL 'December 31, 2050';
```

To verify the result, you can use the `\du` command in psql to [view the detailed information of the user](postgresql-list-users):

```text
\du super
```

Output:

```
 Role name |                 Attributes
-----------+---------------------------------------------
 super     | Password valid until 2050-12-31 00:00:00+07
```

Note that using the `ALTER ROLE` statement will transfer the password to the server in cleartext.

Additionally, the cleartext password may be logged in the psql’s command history or the server log.

## Summary

- Use the `ALTER ROLE` statement to change the password of a PostgreSQL user.
