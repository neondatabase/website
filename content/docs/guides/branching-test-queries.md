---
title: Test queries on a branch
subtitle: Create a Neon branch to test queries before running them in production
summary: >-
  Neon branching lets you create an instant copy-on-write clone of your
  production database to safely run destructive or schema-altering queries
  before they touch live data. Use this page when you need to test a DELETE,
  UPDATE, or DDL statement against real production data without risk of data
  loss. The guide covers creating a test branch via the Neon Console, CLI, or
  API; running queries in the SQL Editor; and deleting the branch when done.
enableTableOfContents: true
redirectFrom:
  - /docs/tutorial/test-queries
updatedOn: '2026-12-31T20:09:53.211Z'
---

Queries that modify data or alter schemas can be destructive, so test them before you run them in production. On other database systems, testing takes time and resources, such as a separate database instance with replicated data. With Neon, you create a branch with a copy-on-write clone of your production data. When you finish, you delete the branch just as easily.

To run automated tests against a branch, use the [`@neon/verify` helpers](/docs/reference/verify).

<Admonition type="tip" title="working with sensitive data?">
Neon also supports schema-only branching. [Learn more](/docs/guides/branching-schema-only).
</Admonition>

This guide walks you through creating a branch of your production data, testing a potentially destructive query, and deleting the branch when you are finished.

1. [Create a test branch](#create-a-test-branch)
2. [Test your query](#test-your-query)
3. [Delete the test branch](#delete-the-test-branch)

This guide assumes a database with the following table and data:

```sql
CREATE TABLE Post (
    id INT PRIMARY KEY,
    title VARCHAR(255),
    content TEXT,
    author_name VARCHAR(100),
    date_published DATE
);
```

```sql
INSERT INTO Post (id, title, content, author_name, date_published)
VALUES
(1, 'My first post', 'This is the content of the first post.', 'Alice', '2023-01-01'),
(2, 'My second post', 'This is the content of the second post.', 'Alice', '2023-02-01'),
(3, 'Old post by Bob', 'This is an old post by Bob.', 'Bob', '2020-01-01'),
(4, 'Recent post by Bob', 'This is a recent post by Bob.', 'Bob', '2023-06-01'),
(5, 'Another old post', 'This is another old post.', 'Alice', '2019-06-01');
```

## Create a test branch

1. In the Neon Console, select your project.
2. Select **Branches** in the sidebar.
3. Click **New Branch** to open the branch creation dialog.
   ![Create branch dialog](/docs/manage/create_branch.png)
4. Enter a name for the branch. This guide uses the name `my_test_branch`.
5. Select a parent branch. Select the branch defined as your default branch, such as production or main.
6. By default, the branch is created with the latest available data from the parent branch.
7. Click **Create** to create your branch.

You are directed to the connection details for the branch, and then the **Branches** page where you are shown the details for your new branch.

You can also create a test branch using the [Neon CLI](/docs/cli/branches#create) or [Neon API](/docs/manage/branches#create-a-branch-with-the-api).

<CodeTabs labels={["CLI", "API"]}>

```bash
neon branches create --project-id <project-id> --name my_test_branch
```

```bash
curl --request POST \
     --url https://console.neon.tech/api/v2/projects/<project-id>/branches \
     --header 'Accept: application/json' \
     --header "Authorization: Bearer $NEON_API_KEY" \
     --header 'Content-Type: application/json' \
     --data '
{
  "branch": {
    "name": "my_test_branch"
  }
}
' | jq
```

</CodeTabs>

## Test your query

Navigate to **Postgres database** > **SQL Editor**, select the test branch, and run your query. For example, perhaps you are deleting blog posts from your database for a certain author published before a certain date, and you want to make sure the query only removes the intended records.

```sql
DELETE FROM Post
WHERE author_name = 'Alice' AND date_published < '2020-01-01';
```

Next, check that the query deleted only the intended records. This query returns the row count:

```sql
SELECT COUNT(*) FROM Post;
```

Before the `DELETE` query, there were 5 records. If the query ran correctly, this should now show 4.

## Delete the test branch

When you finish testing your query, you can delete the test branch:

1. In the Neon Console, select a project.
2. Select **Branches** in the sidebar.
3. Select the test branch from the table.
4. From the three-dot menu (⋮) on the branch overview page, select **Delete**.

You can also delete a branch using the [Neon CLI](/docs/cli/branches#delete) or [Neon API](/docs/manage/branches#delete-a-branch-with-the-api).

<CodeTabs labels={["CLI", "API"]}>

```bash
neon branches delete my_test_branch --project-id <project-id>
```

```bash
curl --request DELETE \
     --url https://console.neon.tech/api/v2/projects/<project-id>/branches/<branch-id> \
     --header 'Accept: application/json' \
     --header "Authorization: Bearer $NEON_API_KEY" | jq
```

</CodeTabs>
