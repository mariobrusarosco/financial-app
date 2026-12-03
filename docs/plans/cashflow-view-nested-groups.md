# Cashflow Views: Nested Groups

> Extends [cashflow-views.md](./cashflow-views.md). Replaces the sub-groups plan (backend commit `443c109`). That plan allowed two levels only, and a group held tags **or** child groups. So this tree couldn't be built, and every leaf had to repeat its parents' tags.

## Goal

Let a view mirror how people think about their spending, at any depth that makes sense:

```
Health
  Mine
    Pharmacy      → expenses
    Health Plan   → expenses
  Mother
    Pharmacy      → expenses
    Health Plan   → expenses
```

A child should only say what it adds ("Pharmacy"), not repeat `health` and `personal`. No expense should disappear because it fits no child.

## The Model (agreed)

```
View
 └─ Group        name, optional tags (any/all), optional groups inside it
     └─ Group    same thing, nested up to 10 levels
```

There is one structure: **groups, nested inside groups**. "Child group" only means a group inside another one. It has the same fields and rules as any group.

1. **Any group can hold groups**, up to **10 levels**.
2. **Tags narrow the parent.** A group with tags shows its parent's expenses that match its tags. "Pharmacy" under "Mine" only needs `pharmacy`.
3. **No tags = folder.** A group without tags shows its child groups' expenses, each counted once. Its child groups narrow whatever the folder received from its own parent.
4. **Nothing gets lost.** A group with tags **and** child groups gets an automatic **"Other"** line: its expenses that fit none of its child groups. "Not in any group" at the root is the same rule.

Tags stay flat. The structure lives in views.

### Example

Each expense is tagged with the area, who it's for, and what it is:

| Expense        | Tags                          | Shows under                   |
| -------------- | ----------------------------- | ----------------------------- |
| Drogasil       | health, mother, pharmacy      | Health › Mother › Pharmacy    |
| Prevent Senior | health, mother, health-plan   | Health › Mother › Health Plan |
| Cardiologist   | health, mother, doctor        | Health › Mother › Other       |
| Unimed         | health, personal, health-plan | Health › Mine › Health Plan   |
| Drogaria SP    | health, personal, pharmacy    | Health › Mine › Pharmacy      |
| Flu vaccine    | health                        | Health › Other                |
| Netflix        | personal                      | Not in any group              |

View setup:

```
Health        tags: health
  Mine        tags: personal
    Pharmacy      tags: pharmacy
    Health Plan   tags: health-plan
  Mother      tags: mother
    Pharmacy      tags: pharmacy
    Health Plan   tags: health-plan
```

### What it replaces

|                           | Shipped sub-groups plan                 | Nested groups               |
| ------------------------- | --------------------------------------- | --------------------------- |
| Depth                     | 2 levels                                | up to 10                    |
| A group holds             | tags **or** child groups                | tags, child groups, or both |
| Child tags                | repeats every ancestor tag              | only what it adds           |
| Expenses fitting no child | hidden unless you add a catch-all group | automatic "Other" line      |

## Rules

- **Matching** (top-down; the root receives every expense in range for the movement type):
  - With tags: `set = received ∩ match(tags)`. Its child groups receive this `set`.
  - Without tags (folder): `set = union of its child groups' sets`, each expense once. Its child groups receive what the folder received.
  - `"any"`: at least one of the group's tags. `"all"`: every one of them. With one tag, both are the same.
- **Other** = a group's set minus its child groups' union. Only groups with tags **and** child groups have it. A folder's set equals that union, so a folder never has an "Other".
- **Not in any group** = expenses in range that are in no top-level group's set.
- **Overlaps:** an expense's **landing spots** are the groups that contain it while none of their child groups do. That's a leaf, or a parent's "Other". An overlap is an expense with 2 or more landing spots. A parent and its own child group are never an overlap.
- **Totals:** a group's total counts each expense once. Sibling totals can add up to more than their parent's when siblings share expenses. Panels never sum groups.
- **Open in Transactions** is offered when the group's chain fits one Transactions filter:
  - Every group in the chain that has tags matches "all" or has one tag → `tag_ids` = every tag in the chain, with `tag_match=all`.
  - Only one group in the chain has tags → its own `tag_ids` and `match`.
  - Not offered for folders, "Other", or "Not in any group".
- **Order:** groups keep the order they were added in.
- **Deactivating a tag** used by a view lists every place it's used (`View › Health › Mine › Pharmacy`).

### Existing views keep their numbers

Under the shipped model:

- Parent groups have no tags, so they become folders and still show the union of their child groups.
- Leaf groups have tags and receive every expense (their parents are folders), so they match exactly as before.
- "Not in any group" is unchanged.

No data migration. The backend only lifts constraints and adds "Other".

## Wording

The UI says **group** everywhere: no "sub-group" in labels, buttons, hints, or errors. Inside a group, the button reads **Add group**. Backend error codes keep their names (`CASHFLOW_GROUP_NEEDS_TAGS_OR_SUBGROUPS`); they're never shown as-is.

## Tasks

### Task 1 - Plan (this doc) [x]

### Task 2 - Backend: nested groups (see "Backend Contract") [x]

> Done on backend branch `feat/cashflow-nested-groups` (worktree `.claude/worktrees/cashflow-nested-groups`), not committed yet. Matching moved from SQL to `app/domains/cashflow/views/matching.py`: the database loads the report's transactions with their tags, and Python walks the tree (a group narrows its parent at any depth, which SQL would need a recursive query for). A group without "Other" returns 404 `CASHFLOW_VIEW_GROUP_OTHER_NOT_FOUND`.

- Lift "tags OR child groups" and the 2-level limit. Apply the matching rules above in summary, group transactions, ungrouped, and overlaps.
- Add "Other" to the summary and its transactions endpoint.

### Task 3 - Frontend: types, API, hooks, utils [x]

- `other: { total, count } | null` on summary groups.
- `getGroupOtherTransactions` and a query hook; extend the cashflow view query keys.
- `listViewGroups` paths work at any depth (already recursive). Add a util that builds a group's chain tags (for the "Shows" line and "Open in Transactions"), with tests.

### Task 4 - Frontend: view editor [x]

> "Add group" (inside a group) is an icon button in the group's header row, next to delete. As a button under each group, they piled up at the bottom of nested groups.

- One recursive group editor: name, optional tags (hint: "Leave empty to just hold groups"), the Any/All switch when it has 2 or more tags, the groups inside it, and **Add group** while under 10 levels. Indentation is smaller than in the panel, so deep trees stay editable.
- A live line under each group: "Shows expenses with: health + personal + pharmacy" (an "any" group reads "pharmacy or drugstore").
- Remove the "move tags into the new group" behavior. Adding a group inside keeps the parent's tags.
- Client-side check: every group needs a name, and tags or groups inside it.
- Update the dialog description and remove "sub-group" from every label.

### Task 5 - Frontend: Cashflow panel [x]

Looks like the approved mock-up (view "Health"):

- Each group line: chevron, name, its own tag chips, and its total on the right.
- Nested groups show a muted "shows: health + personal + pharmacy" line under the name (the chain's tags).
- Child groups sit under a vertical tree line. From level 5 down, each level indents only a thin step (and keeps its tree line), so names and amounts fit on a phone. Names keep their space; tag chips truncate first.
- **Other in <group>** comes after a group's children, in muted italics, when `other` is non-null and its count > 0. It expands into its expenses like any line.
- "Not in any group" stays at the bottom, separated by a border.
- "Open in Transactions" follows the chain rule above.
- The overlaps dialog shows each landing spot by path. A landing spot on a parent reads `Health › Other`.

### Task 6 - Frontend: open and closed lines [x]

- Opening a line shows what's inside it. A group with groups inside opens into those groups and its "Other" line, never into a flat list of its expenses (they're all in those lines). A group without groups inside, an "Other" line, and "Not in any group" open into their expenses.
- A parent's expenses stay one click away: "Open all N in Transactions" sits at the bottom of what it opened, when its chain fits one Transactions filter.
- Chevrons point right when closed and down when open.
- Lines start closed. Cashflow remembers which groups with groups inside are open, per view, in this browser. Groups are tracked by their path of names because ids change on every save. Expense lists always start closed.
- **Expand all / Collapse all**, next to Check overlaps, opens every group with groups inside but no expense lists.

### Task 7 - Frontend: simpler view editor [x]

> Replaces the editor layout from Task 4. Frontend only.

- One row per group, laid out like the Cashflow panel: name, tag chips (or "Add tags"), and a "⋯" menu. The chips open the same tag picker as transaction rows. With 2 or more tags, the any/all switch sits next to them.
- Groups inside a group sit under a tree line. A note under each row uses the panel's wording: "shows: personal + pharmacy" when parents add tags, "no tags: holds the groups inside" for groups without tags, and "Add tags or a group inside" for an empty group.
- The menu has labeled actions: Add group inside, Move up, Move down, Move into ‹the group above›, Move out of ‹its parent›, and Delete. Depth limits still apply to adding and moving in. A new group's name field takes the focus.
- Save stays available. When something's missing, it shows what's wrong ("Name this view", "Name this group", "Add tags or a group inside", plus "N groups need attention") and focuses the first field to fix, instead of turning grey.

## Backend Contract (changes)

Everything not listed here stays as in today's API under `/api/v1/cashflow/views`.

**View shape:** unchanged, nested at any depth.

```jsonc
{
  "id": "uuid-health",
  "name": "Health",
  "match": "any", // null when tag_ids is empty
  "tag_ids": ["uuid-health"],
  "groups": [
    {
      "id": "uuid-mine",
      "name": "Mine",
      "match": "any",
      "tag_ids": ["uuid-personal"],
      "groups": [
        {
          "id": "uuid-mine-pharmacy",
          "name": "Pharmacy",
          "match": "any",
          "tag_ids": ["uuid-pharmacy"],
          "groups": [],
        },
      ],
    },
  ],
}
```

- `match`: `"any"` (default when omitted) or `"all"` when the group has tags, `null` when it has none.
- `PATCH` with `groups` still replaces the whole tree. Ids are regenerated.

**Validation (422, with `error.code`):**

- `CASHFLOW_GROUP_TOO_DEEP`: more than 10 levels (was 2).
- `CASHFLOW_GROUP_NEEDS_TAGS_OR_SUBGROUPS`: a group with neither tags nor child groups.
- **Removed:** `CASHFLOW_GROUP_TAGS_AND_SUBGROUPS`. A group may have both.
- Unchanged: `CASHFLOW_GROUP_INVALID_MATCH`, names required, tags owned and active, no duplicate tag in a group, 20 tags per group, 50 groups per view counting every level.

**Summary:** every group at every level, plus `other`.

```jsonc
// GET /cashflow/views/:id/summary?date_from=…&date_to=…&movement_type=expense
{
  "groups": [
    {
      "group_id": "uuid-health",
      "total": "1430.00",
      "count": 6,
      "other": { "total": "60.00", "count": 1 }, // non-null only with tags AND child groups
      "groups": [
        {
          "group_id": "uuid-mine",
          "total": "510.00",
          "count": 2,
          "other": { "total": "0.00", "count": 0 },
          "groups": [
            {
              "group_id": "uuid-mine-pharmacy",
              "total": "90.00",
              "count": 1,
              "other": null,
              "groups": [],
            },
          ],
        },
      ],
    },
  ],
  "ungrouped": { "total": "1100.00", "count": 21 },
}
```

**Group transactions:**

- `GET /cashflow/views/:id/groups/:group_id/transactions`: the group's set at any level (rules above). `meta.total` equals the group's `count`.
- **New** `GET /cashflow/views/:id/groups/:group_id/other/transactions`: that group's "Other". Same params and `{ data, meta }` shape; `meta.total` equals `other.count`. 422 or 404 for a group without "Other", whichever matches the API's conventions.

**Overlaps:** same response shape. `group_ids` lists the expense's landing spots (groups that contain it while none of their child groups do). It's included only with 2 or more of them.

## Expected Result

The Health tree builds as drawn. Each child only names what it adds. Every expense in a group shows somewhere below it, and existing views show the same numbers as before.
