---
title: Postgres UUID data type
subtitle: Work with UUIDs in Postgres
summary: >-
  The Postgres UUID data type stores 128-bit globally unique identifiers as 32
  hex digits in 8-4-4-4-12 hyphen-separated format. Generate them natively with
  gen_random_uuid() or via the uuid-ossp extension's uuid_generate_v4(). UUIDs
  suit distributed primary keys and columns where sequential IDs would leak
  record counts or expose enumeration attacks. Topics include storage layout,
  UUID primary key patterns, time-ordered UUIDv7 keys with uuidv7() on
  Postgres 18 and later, the gen_random_uuid() vs uuid-ossp tradeoff, and
  indexing considerations.
enableTableOfContents: true
updatedOn: '2026-12-30T01:33:15.419Z'
---

`UUID` stands for `Universally Unique Identifier`. A `UUID` is a 128-bit value used to ensure global uniqueness across tables and databases.

In Postgres, the UUID data type is ideal for assigning unique identifiers to entities such as users, orders, or products. They're especially useful in distributed systems where unique keys need to be generated independently.

<CTA />

## Storage and syntax

UUIDs are stored as 128-bit values, represented as a sequence of hexadecimal digits. They are typically formatted in five groups, of sizes 8, 4, 4, 4 and 12, separated by hyphens. For example:

- `123e4567-e89b-12d3-a456-426655440000`, or
- `a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11`

Postgres accepts UUID values in the above format, while also allowing uppercase letters and missing hyphen separators. You can also generate them using functions like `gen_random_uuid()` which is available natively in Postgres, or the `uuid_generate_v4()` function which requires the `uuid-ossp` extension. On Postgres 18 and later, `uuidv7()` generates time-ordered UUIDs. See [Using UUIDv7 for primary keys](#using-uuidv7-for-primary-keys).

## Example usage

Consider a scenario where we track user sessions in a web application. UUIDs are commonly used to identify sessions due to their uniqueness.

The query below creates a table and inserts some sample session data:

```sql
CREATE TABLE sessions (
    session_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id INT,
    activity TEXT
);

INSERT INTO sessions (user_id, activity)
VALUES
    (1, 'login'),
    (2, 'view'),
    (1, 'view'),
    (1, 'logout'),
    (3, 'write')
RETURNING *;
```

This query returns the following:

```text
| session_id                             | user_id | activity |
|----------------------------------------|---------|----------|
| b148aab2-5a03-4d96-a119-c32fc8a4bfaa   | 1       | login    |
| 72be2042-0072-4858-b090-cb27c31e44b1   | 2       | view     |
| e817b187-aba3-4b0d-a34e-a1d82319627c   | 1       | view     |
| a940a06a-a8d4-4e90-a90c-d8fa096e620f   | 1       | logout   |
| df56fbf8-1fcd-408a-a1c6-4e18e35b8349   | 3       | write    |
```

To retrieve a specific session, we can query by its UUID:

```sql
SELECT *
FROM sessions
WHERE session_id = 'e817b187-aba3-4b0d-a34e-a1d82319627c';
```

This query returns the following:

```text
| session_id                             | user_id | activity |
|----------------------------------------|---------|----------|
| e817b187-aba3-4b0d-a34e-a1d82319627c   | 1       | view     |
```

## Other examples

### Using UUID column as primary key

Using UUIDs as primary keys is common since the likelihood of the same UUID value being generated twice is very small. This is helpful in distributed systems or when merging data from different sources.

For example, we can create a table to store products and use a UUID column as the primary key.

```sql
CREATE TABLE products (
    product_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    price NUMERIC
);

INSERT INTO products (name, price)
VALUES
    ('Apple', 1.99),
    ('Banana', 2.99),
    ('Orange', 3.99)
RETURNING *;
```

This query returns the following:

```text
| product_id                             | name   | price |
|----------------------------------------|--------|-------|
| ce3b39d8-1bae-4ed3-b4db-2a74658f0d85   | Apple  | 1.99  |
| 14c18af1-a352-45e6-976e-3c194bdc6ee8   | Banana | 2.99  |
| f303866d-d08a-48a7-81c3-c30486149d87   | Orange | 3.99  |
```

On Postgres 18 and later, `uuidv7()` is usually a better primary key default than `gen_random_uuid()`. See [Using UUIDv7 for primary keys](#using-uuidv7-for-primary-keys).

### Using UUIDv7 for primary keys

`gen_random_uuid()` generates version 4 UUIDs, which are random. As a primary key, each new row lands at a random place in the index, so inserts touch pages all over the index and the index grows larger than it needs to.

On Postgres 18 and later, use `uuidv7()` instead. A version 7 UUID starts with a timestamp, so new rows land at the end of the index, the way they do with a sequence. Values generated in the same session also sort in the order they were created.

```sql
CREATE TABLE orders (
    order_id UUID PRIMARY KEY DEFAULT uuidv7(),
    total NUMERIC
);
```

To read the creation time back out of a UUIDv7, use `uuid_extract_timestamp()`. To check a UUID's version, use `uuid_extract_version()`:

```sql
SELECT order_id,
       uuid_extract_timestamp(order_id) AS created_at,
       uuid_extract_version(order_id) AS version
FROM orders;
```

In a test on Neon with Postgres 18, inserting 1 million rows produced a 38 MB primary key index with `gen_random_uuid()` and a 30 MB index with `uuidv7()`.

<Admonition type="note">
`uuidv7()` isn't available on Postgres 17 and earlier. There, the [pg_uuidv7](/docs/extensions/pg_uuidv7) extension provides `uuid_generate_v7()`. Because the timestamp is part of the value, anyone who can see a UUIDv7 can read roughly when the row was created. If that matters, as in the example below, use a random UUID for any ID you expose.
</Admonition>

### Avoiding data leakage

In systems where data security is a concern, using non-sequential IDs like UUIDs can help obscure the total number of records, preventing potential information leaks. This is in contrast to the sequential IDs provided by the `SERIAL` data type, which can inadvertently reveal information about the number of users, orders, etc.

For example, the query below creates a table that tracks users of an API with some sample data:

```sql
CREATE TABLE api_users (
    serial_id SERIAL PRIMARY KEY,
    uuid_id UUID DEFAULT gen_random_uuid(),
    username TEXT NOT NULL
);

INSERT INTO api_users (username)
VALUES
    ('user1'),
    ('user2'),
    ('user3')
RETURNING *;
```

This query returns the following:

```text
| serial_id | uuid_id                              | username |
|-----------|--------------------------------------|----------|
| 1         | e5836695-f2d0-47f4-86e8-d0dbaae4031a | user1    |
| 2         | d22ec671-806a-4db2-8c60-f0f8754f9b7b | user2    |
| 3         | 108eb93a-071e-4407-8b78-a73aabd9e803 | user3    |
```

Notice that the `serial_id` column hints at the number of rows already present in the table.

## Additional considerations

- **Randomness and uniqueness**: UUIDs are designed to be globally unique, but there's an extremely small probability of generating a duplicate UUID. If you're automatically generating UUIDs at insertion, and a duplicate UUID is generated, the insertion will fail. In the rare event that a collision occurs, applications that generate UUIDs should implement a retry mechanism.
- **Performance and indexing**: Random (version 4) UUIDs spread inserts across the whole index. On Postgres 18 and later, [UUIDv7](#using-uuidv7-for-primary-keys) keys keep inserts at the end of the index. UUIDs are larger than traditional integer IDs, requiring more storage space. Index structures on UUID columns therefore consume more storage as well. However, in terms of performance for read-heavy workloads, leveraging indexed UUID columns for filtering or sorting can significantly improve query performance. In this context, you have to evaluate the tradeoff between storage efficiency and query performance.
- **Readability**: UUIDs are not human-readable, which can make debugging or manual inspection of data more challenging.

## Resources

- [PostgreSQL UUID Type documentation](https://www.postgresql.org/docs/current/datatype-uuid.html)
- [PostgreSQL UUID functions](https://www.postgresql.org/docs/current/functions-uuid.html)

<NeedHelp />
