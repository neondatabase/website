---
title: Managing your data and schemas in the Neon Console
subtitle: 'Use the Tables page to browse, edit, and export data and manage your database schema'
summary: >-
  The Tables page in the Neon Console is a visual editor for Postgres data and
  schemas. Browse databases, schemas, tables, views, and enums; filter, sort,
  edit, insert, duplicate, and delete rows; export loaded rows as JSON, CSV, or
  SQL; and create or alter tables, columns, constraints, indexes, views, enums,
  and RLS policies without writing SQL. Choose this page over the SQL Editor
  when you want point-and-click record editing or schema changes.
enableTableOfContents: true
updatedOn: '2026-12-21T23:19:27.844Z'
---

The **Tables** page in the Neon Console is a visual editor for the data and schema of a branch. You can browse your database objects, filter and sort rows, edit data in place, export what you've loaded, and create or change tables, views, and enums without writing SQL.

To open it, select **Postgres database** > **Tables** in the sidebar. The page opens on the branch you have selected. To go back to the previous editor, turn off the **New editor** switch next to the **Tables** heading. The switch is temporary and will be removed once the new editor fully replaces the previous one.

![Tables page in the Neon Console](/docs/guides/tables-overview.png)

## Browse database objects

The sidebar lists the databases on your branch. Each database expands into its schemas, and each schema lists its tables, views, and enums. Partitioned tables list their partitions underneath. Drag the sidebar's edge to resize it. A database or schema that's the only one in its parent doesn't have a chevron and is always expanded.

- **Find object…** filters the tree by name.
- The filter icon opens a menu that hides databases, schemas, and object types from the tree. Each database has a switch, and when it has more than one schema, a schema list appears under it. The object types **Tables**, **Views**, **Partitions**, and **Enums** each have a switch and an **Only** action. The menu always keeps at least one database visible, and at least one schema in each database that's shown. **Reset all filters** clears the filter.
- While anything is hidden, the filter icon turns green and shows a dot. Its tooltip says what's hidden, such as "Filter: 2 schemas and 1 object type hidden". The filter is saved for each project and branch in your browser. Search isn't saved.
- The **+** (**Create**) button adds a database, schema, table, view, or enum. See [Create database objects](#create-database-objects).
- Each database, schema, table, view, and enum has its own actions menu. For example, a database's menu has **Query**, which opens it in the SQL Editor, **Create schema**, and **Show only this database**. A schema's menu has **Show only this schema**, **Create table**, **View DDL log**, **Schema diff**, **Rename**, and **Delete**.
- **Show only this database** and **Show only this schema** hide every other database or schema. The narrowed row shows an **Only** badge. Select the badge's ✕ to show all databases and schemas again.
- A table's menu starts with **Copy create statements**. It copies the SQL that recreates the table, including its columns, constraints, indexes, triggers, policies, and comments, plus the enums, sequences, and functions it uses in the same schema. Views that use the table aren't included.

Tables with row-level security policies show an **RLS** badge. Unlogged tables show an **Unlogged** badge, in the tree and in search results. Partitions are marked the same way when you expand a partitioned table. Materialized views are listed with the views in their schema and marked **MAT**. You can select and export them, but you can't edit them or change their definition from the page.

The page URL includes the schema and table you're viewing. Reloading the page or sharing the link opens the same table.

## View data

Select a table or view to open it. The grid loads rows as you scroll. To reload the rows and the sidebar, click the refresh icon next to the **Tables** heading.

Use the **Data** and **Structure** tabs in the toolbar to switch between the rows and the column definitions. **Structure** lists each column's name, data type, nullability, default, and whether it's part of the primary key. Each table opens on **Data**, and **Show / hide columns** and **Export** are only available there.

Columns the database computes, such as generated columns, show a **Generated** badge in the header.

### Count rows

The table header shows the row count after the table name. For large tables, the count is an estimate from Postgres statistics, such as `~1.2M rows`. Select the count to count the rows exactly. Select it again to count again.

Tables with fewer than 100,000 estimated rows, or no estimate at all, are counted automatically when their rows load, as long as no filters are applied. When filters are applied, select **Count matching rows** to count them.

### Sort rows

Hover a column header and click its sort icon to sort by that column. Each click moves between ascending, descending, and unsorted. Some data types, such as `json`, can't be sorted.

To sort by several columns, select **Sort** in the toolbar, next to **Filter rows**. The menu lists your sorted columns first, in priority order. Drag a column's handle to change its priority, and select its direction button to switch between ascending and descending. Select a column under **Other columns** to add it at the lowest priority, and select **Clear** to remove the whole sort.

Shift-click a column header to add that column to the sort. A click without Shift replaces the sort. Clicking a sorted column's header cycles only that column, from ascending to descending to unsorted, and keeps its place in the sort.

The editor remembers each table's sort. When you return to a table, its sort comes back. In the Neon Console, the sort also survives a page reload and appears in the page URL as a `sort` parameter, such as `?sort=name:asc,id:desc`.

### Filter rows

Hover a column header and click its filter icon to add a filter for that column. The operators you can choose depend on the column's data type. For example, text columns offer **Contains** and **Starts with**, number columns offer **Greater than** and **Between**, and boolean columns offer **Is true** and **Is false**.

![Filtering rows on the Tables page](/docs/guides/tables-filter.png)

- Select **Filter rows** in the toolbar to open the filter panel. Use **Add another filter** to add a filter that rows must also match. Filters on different columns must all match.
- Use **Add OR condition** to add a condition to the same filter, so rows match if any of its conditions match.
- Text columns also offer **Matches pattern (LIKE)** and **Does not match pattern (NOT LIKE)**. In the pattern, `%` matches any number of characters and `_` matches one character. For example, `%a_e%` matches any value that contains an `a`, then one character, then an `e`. Matching is case-sensitive.
- Choose **Raw SQL** to write a `WHERE` condition yourself, such as `price > 10`. The expression can't use `$1`-style query parameters, and its parentheses must balance.
- Active filters appear as chips above the grid. Use a chip to edit, turn off, or remove its filter, or use **Clear all filters** to remove them all.
- To filter by a value you can see, right-click the cell and select **Filter by value**.

Filters run in the database, so they apply to the whole table, not just the rows you've loaded. Each table keeps its filters when you move to other tables and pages, reload the page, or open it in a new tab. Your browser stores them, so they don't follow you to another browser. Raw SQL filters are the exception: reloading the page clears them.

### Follow foreign key relations

Foreign key relations appear as columns after the table's own columns. A column for a key that points to another table is named after that table. A column for a key that points to this table is named after the referencing table, in the plural. If the name clashes with another column, the constraint name is used instead.

Select a cell in a relation column to show the related rows in a panel below the row. The panel shows up to 50 rows. Select **Open filtered table** to open the related table, filtered to those rows. Cells with a `NULL` key are disabled.

### Show, hide, and resize columns

- **Show / hide columns** in the toolbar sets which columns appear in the grid. Hiding a column doesn't change your data.
- Drag the edge of a column header to resize it. Double-click the edge to fit the column to its contents.
- Hover a column header and click the copy icon to copy the column name.

The editor remembers your column widths and hidden columns for each table in this browser.

### Reorder columns with a view

Dragging a column header to a new position creates a Postgres view named `<table>_ordered_1` with your columns in the new order, then opens it. The table itself doesn't change. If you're already viewing the view, reordering updates that view instead of creating another. The view is a real object in your database, so delete it from the sidebar if you don't need it.

## Live updates

If Neon Realtime is enabled for the branch, the grid updates as rows change, including changes made by your app, psql, or the SQL Editor. A **Live** badge next to the table name shows the status. Hover over the badge for details.

If the branch doesn't have Realtime enabled, the page shows **Enable Neon Realtime to see updates to your tables as they happen.** Select the link to open the branch's Realtime page. Enabling Realtime turns on logical replication for the whole project. That permanently sets `wal_level` to `logical` and restarts all computes in the project, on every branch, so active connections drop and reconnect. Turning Realtime off later doesn't turn logical replication off. For details, see [Neon Realtime](/docs/realtime/overview).

The badge can show these statuses:

- **Live**: changes appear as they happen. Changed cells and inserted rows highlight briefly.
- **Live updates paused**: updates wait while you have unsaved changes. After you submit or cancel them, the rows are checked against the database before live updates resume.
- **Live updates unavailable**: the rows are shown as of when they loaded. Views, tables without a primary key, partitioned tables, and tables with row-level security don't get live updates.

Applying filters pauses live updates. Clearing them resumes the live subscription. Live updates follow the rows you've loaded, up to 10,000 rows. You can still edit rows in a live table.

## Edit data

To edit or delete existing rows, the table needs a primary key. You can add rows to any table. Views are read-only, and you can't edit generated columns or identity columns defined as `GENERATED ALWAYS`.

Inline editing supports common built-in types. You can't edit `json`, `bytea`, or array values, or extension types such as `vector`.

### Edit cells

1. Double-click a cell, or select it and press `Enter` or `F2`.
2. Type the new value. For nullable columns, select the **NULL** checkbox to set the value to `NULL`.
3. Press `Enter`, or move to another cell, to stage the change. Staged cells are highlighted, and the toolbar shows how many cells you've changed.
4. Click **Submit** to save your changes, or **Cancel** to discard them.

Enum columns open a dropdown of the type's values. Date and timestamp cells also have a date and time picker. You can still type a Postgres value, such as `infinity`, instead.

Each staged cell is saved separately, so if one fails, the rest can still be saved. A cell fails with a conflict if someone else changed its value after you loaded it. The cells that didn't save stay staged so you can fix and resubmit them.

### Paste values into cells

To fill several cells at once, copy tab-separated values, such as cells copied from a spreadsheet. Select the top-left cell where the values should start, and press `Cmd/Ctrl + V`. The values are staged like any other edit, so click **Submit** to save them or **Cancel** to discard them. A single value fills every selected cell.

Values for read-only or generated columns, and for rows without a primary key, are skipped.

### Expand a row

To see or edit every column of a row at once, right-click the row and select **Expand row**. The row opens in a drawer that lists each column, including hidden columns, which are marked **Hidden**. Edit the fields as you would in the grid. Your changes are staged until you select **Submit** in the drawer footer, or **Cancel** to discard them.

`jsonb` cells open in a code editor. Edit the JSON, then press `Cmd/Ctrl + Enter` or click outside the editor to stage it, or press `Escape` to cancel. Nullable columns also have a **Set NULL** button. If the JSON isn't valid, the editor stays open and shows the error.

### Add rows

1. Select **Insert** > **Row** in the toolbar. A draft row appears at the top of the grid.
2. Fill in the fields. For each field, you can use the column default, set `NULL`, or enter a value.
3. Click **Insert another** (or press `Enter`) to add more draft rows.
4. Click **Submit changes** (or press `Cmd/Ctrl + Enter`) to insert the rows, or **Cancel** to discard them.

All draft rows are inserted in a single statement. If the database rejects one, none are inserted, and your drafts stay open so you can fix them.

### Unsaved changes

The editor keeps unsaved cells and draft rows until you submit or cancel them. While they're open, the sidebar keeps the current table selected, and other tables are disabled until you submit or cancel. Closing the tab or reloading the page shows a browser prompt, so you don't lose your work by accident.

### Select, copy, duplicate, and delete rows

Click a row to select it. `Cmd/Ctrl`-click adds or removes single rows, `Shift`-click selects a range, and you can drag across rows to select them. Press `Cmd/Ctrl + A` to select all loaded rows, and `Escape` to clear the selection.

Right-click a row to open the row menu. If the row isn't already selected, right-clicking selects it first.

- **Copy rows as…** copies the selected rows as JSON, CSV, or SQL, using the columns that are visible. SQL copies `INSERT` statements, the same as **Export** > **SQL**. SQL can't include generated or other non-writable columns, so hide those first.
- **Expand row** opens the row in a drawer. See [Expand a row](#expand-a-row).
- **Copy cell** (or **Copy cells**, when you've selected a range of cells) copies the cell values.
- **Filter by value** filters the column by the cell you clicked.
- **Duplicate rows** (for example, **Duplicate 3 rows**) opens draft copies of the selected rows for you to edit and submit.
- **Delete rows** deletes the selected rows after you confirm. Press `Delete` or `Backspace` with rows selected to open the same confirmation. With a single cell selected instead, these keys don't delete anything.

With rows selected, `Cmd/Ctrl + C` copies them as tab-separated text, which pastes into a spreadsheet as a grid.

![Row menu on the Tables page](/docs/guides/tables-row-menu.png)

You can only delete rows from tables that have a primary key. If some rows can't be deleted, for example because a trigger or a row-level security policy protects them, a message reports how many rows were deleted, and the rest stay selected.

### Test changes on a protected branch

On a [protected branch](/docs/guides/protected-branches), the Tables editor shows a banner warning that the branch often contains production data. You can try a change on a copy of the branch before it touches that data:

- Buttons that write a change, such as **Submit**, **Create table**, and **Save changes**, open a menu with **Apply changes to this branch** and **Test changes in a disposable branch**.
- Confirmation dialogs, such as deleting rows or a table, add a **Create a test branch for this change** checkbox. It's unchecked by default.
- Renaming a table inline or moving it to another schema asks which you want.

![Tables editor on a protected branch, with the Submit menu showing Apply changes to this branch and Test changes in a disposable branch](/docs/guides/tables-test-changes.png)

When you test a change, Neon creates a branch named `testing-changes-<timestamp>` from the protected branch, runs your change there, and opens the same table on the new branch. The protected branch stays as it was. If the change fails or writes nothing, you stay on the protected branch, and a message names the branch that was created. Delete the test branch when you're done with it.

Submitting pasted values, committing a single edited cell by double-clicking it, and deleting a database from the sidebar still write directly to the protected branch, with no menu.

## Export data

Click the **Export** icon in the toolbar, choose **JSON**, **CSV**, or **SQL**, and click **Download**. SQL exports are `INSERT` statements, and they can't include generated or other non-writable columns. Hide those columns first, or export as JSON or CSV.

An export includes the rows you've loaded and the columns that are visible, in the current filter and sort order. Rows you haven't scrolled to and unsaved edits aren't included, so an export isn't a full-table backup. Exports are limited to 10,000 rows, 1,000 columns, and 16 MiB per file.

To back up a whole table or database, use `pg_dump`. See [Migrate data from Postgres with pg_dump and pg_restore](/docs/import/migrate-from-postgres).

### Masked data on anonymized branches

On an [anonymized branch](/docs/workflows/data-anonymization), the Tables page shows which data is masked. Tables with masking rules get a **masked** badge in the sidebar and next to the table name. Masked columns show a mask icon in the column header. Hover over the icon to see the masking function and when masking last ran.

Exporting and copying rows or cells stay off until masking has succeeded. While anonymization is running, a warning says some tables may still contain real data. If masking fails, an error banner shows the server message. Users who can edit the project can select **Re-run masking** in the banner.

If a masking rule refers to a table, column, or database that no longer exists, the open table shows a notice with **Open masking rules** and **Remove N broken rules**, where N is the number of broken rules. The masking state appears on the live Tables page, not in point-in-time restore previews.

## Manage your schema

Schema changes on the **Tables** page run SQL on your branch. Most dialogs show a **SQL preview** of the statements before you apply them.

### Create database objects

Click the **+** (**Create**) button in the sidebar, then choose what to create:

- **Database**: creates a database on the branch. See [Manage databases](/docs/manage/databases).
- **Schema**: creates a schema in the selected database.
- **Table**: opens a draft table in the grid. Set the **Name**, **Schema**, and **Primary key**, add columns, and optionally add constraints, indexes, and RLS policies from **Manage**. Click **Create table** to create it.
- **View**: creates a view from columns you pick in an existing table.
- **Enum**: creates an enum type with the values you list.

### Change a table

With a table open, use the toolbar and the column headers:

- **Table settings** (the gear icon) renames the table or moves it to another schema.
- **Insert** > **Column** adds a column. Choose its name and data type, and whether it's **Not null**, **Primary key**, or **Unique**.
- Each column header has a **More actions** button that opens the column's settings, where you can change the **Name** and data type, set **Not null**, **Primary key**, or **Unique**, set **Auto increment** or a **Default value** for some types, or select **Delete column**. Click **Save changes** to apply your edits. Changing a column's data type converts its existing values and clears the column's default.
- **Manage** > **Constraints** adds check and foreign key constraints, including multi-column keys.
- **Manage** > **Indexes** adds indexes. Indexes use B-tree by default, and only B-tree indexes can be unique.

The **Data type** field suggests common types and accepts types with a length, precision, or scale, such as `varchar(42)` or `numeric(12,2)`, as well as array types. To use an existing enum, domain, composite, or range type, enter its name. Quote the name, or add its schema, if it needs it. If Postgres rejects the type, the save fails and your draft stays open.

### Add RLS policies

Click **Add RLS policy** in the toolbar to define row-level security policies for the table. Start from a template, such as **Enable users to view their own data only**, or write your own `USING` and `WITH CHECK` expressions. Set the command, whether the policy is permissive or restrictive, and the roles it applies to.

Templates that match rows to the current user use the `auth.user_id()` function, which is available after you enable the Data API on the branch. See [Data API access control](/docs/data-api/access-control).

If row-level security isn't enabled on the table yet, adding a policy enables it.

To learn how RLS policies work with Neon, see [Row-Level Security with Neon](/docs/guides/row-level-security). The **Tables** page doesn't create Postgres roles. To create them, see [Manage roles](/docs/manage/roles).

### Truncate or delete tables, views, and enums

Open an object's actions menu in the sidebar:

- **Tables**: **Truncate** removes every row. To also truncate tables that reference it with foreign keys, select **Also truncate tables that reference this table with foreign keys**. **Delete** drops the table.
- **Views**: **Alter** renames the view or changes its columns, and **Delete** drops it. You can also click **Alter view** in the toolbar.
- **Enums**: **Edit** opens the enum in the [SQL Editor](/docs/get-started/query-with-neon-sql-editor). If the SQL Editor already has a draft, you're asked to confirm before it's replaced. **Delete** drops the enum.

Deleting a table or view doesn't cascade to objects that depend on it. If the database reports a dependency, remove the dependent objects first.

To delete a schema, select **Delete** from its actions menu. By default, the schema must be empty. To drop everything in it as well, select **Also delete all objects in this schema, such as tables, views, and functions, and any objects in other schemas that depend on them**.

### Compare schemas with the parent branch

On a child branch, select **Schema diff** from a schema's actions menu to compare it with the parent branch. See [Schema diff](/docs/guides/schema-diff).

## Keyboard shortcuts

| Shortcut                        | Action                                             |
| ------------------------------- | -------------------------------------------------- |
| `Enter` or `F2`                 | Edit the selected cell                             |
| `Cmd/Ctrl + A`                  | Select all loaded rows                             |
| `Cmd/Ctrl + C`                  | Copy the selected rows, or the selected cell range |
| `Cmd/Ctrl + V`                  | Paste tab-separated values into the selected cells |
| `Delete` or `Backspace`         | Delete the selected rows, after you confirm        |
| `Escape`                        | Clear the row selection                            |
| `Shift` + click a column header | Add the column to the sort                         |

## Troubleshooting

When the **Tables** page can't load a table or the object list, it shows the error in place with a **Retry** button. Errors from Postgres include the database's own message, plus its detail and hint when it sends them.

If the page reports that it can't reach your database, the cause is often a suspended compute that's starting up, a browser extension blocking the request, or an IP Allow list that doesn't include your address. See [Tables page connection errors](/docs/connect/connection-errors#tables-page-cant-reach-the-database) for these and other causes.

If the issue continues, see [Support](/docs/introduction/support) for the help options on your plan. Describe what you were doing when the error occurred, and include screenshots if you can.
