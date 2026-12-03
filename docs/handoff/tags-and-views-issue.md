# Expense organization: tags, Cashflow views, and duplicated totals

Context for continuing this design with another assistant: the app, the current model, the problem with a concrete example, what has been tried, and what the user needs.

## The app

- Personal finance web app. Frontend: React with TanStack Start/Router, React Query and shadcn/ui (repo `financial-app`). Backend: FastAPI, SQLAlchemy and Postgres (repo `better-call-buffet`). Currency: BRL.
- Expenses come from bank accounts and credit cards (imported statements).

## Current model

### Tags

- Flat, user-created labels. Names are unique per user, ignoring case and surrounding spaces. An expense can have up to 20 tags.
- Categories were removed from the app in favor of tags.
- How the user tags, for example:
  - concerts and clubs: `fun`
  - restaurants: `food` + `fun`
  - the mother's health plan: `mother` + `health-plan`
  - the mother's condo fee: `condo` + `mother`

### Cashflow views

- A view is a saved tree of groups that totals expenses for a period (Cashflow → Expenses). A user can have several views, for example "Default" and "By Person".
- A group has a name, optional tags with a match mode (`any` or `all`), and optional groups inside it, nested up to 10 levels.
- Matching works top-down:
  - A group with tags keeps the expenses its parent passed down that match its tags, then passes those to its own groups. A child only names what it adds.
  - A group without tags (a folder) holds the union of its groups.
  - "Other in X": expenses a tagged group holds that none of its groups do.
  - "Not in any group": expenses no top-level group holds.
  - Tag lines: a group that matches `any` of two or more tags and has no groups inside opens into one line per tag.
- An expense counts in every group whose rules it matches. Group totals can overlap, and a "Check overlaps" button lists expenses that land in more than one place.

### The user's views

Default:

```
Transportation        uber
Health                any of: pharmacy, health-plan
Home                  any of: home, home-maintanance, rent, condo
  Condo               condo
    Mine              personal
    Mother            mother
  Rent                rent
    Mine              personal
    Mother            mother
  Home Maintanance    home-maintanance
Fun                   fun
Food                  any of: food, fun, delivery, horti
  Delivery            delivery
  Market              market
  Horti               horti
  Fun                 fun
```

By Person:

```
Mother                mother
  Health              (no tags)
    Health Plan       health-plan
Myself                personal
  Health              (no tags)
    Pharmacy          pharmacy
    Health Plan       health-plan
```

## The problem

Example with illustrative amounts, in the Default view:

| Expense            | Tags         | Counted today in          | The user expects |
| ------------------ | ------------ | ------------------------- | ---------------- |
| Restaurant, R$ 120 | `food`, `fun` | Fun, Food, and Food › Fun | Food › Fun only  |
| Concert, R$ 200    | `fun`         | Fun, Food, and Food › Fun | Fun only         |

- R$ 320 was spent, but Fun and Food show R$ 640 between them.
- Food › Fun mixes restaurants and concerts.
- The same happens anywhere an expense's tags fit two places. For example, an expense tagged both `personal` and `mother` lands in Condo › Mine and in Condo › Mother.
- The view editor's "shows:" description repeats the parent's tags on every child, for example "(home or home-maintanance or rent or condo) + condo".

## Why it happens

- Tags describe an expense; they don't give it a place. A view infers the place from tag rules.
- When an expense's tags satisfy the rules of two groups, it's counted in both, or the app has to pick one by some rule.
- The same tag means different things in different branches: `fun` is top-level Fun (concerts) and also Food › Fun (restaurants).

## What has been tried

- **Two-level sub-groups** (a group held tags or sub-groups, not both): couldn't express three or more levels, and children had to repeat their parent's tags.
- **Nested groups with narrowing and "Other" lines** (current): expresses deep trees, but overlaps remain.
- **`any` and `all` match modes:** `any` pulls in every expense that has one of the tags, so Food includes concerts through `fun`.
- **Tag lines:** display only. An expense with two of the group's tags shows in two lines.
- **Proposed but not built:**
  - "First match wins", where the order of groups decides. Rejected: it forces the user to reorder the view or change tags.
  - "Best fit", where the group matching the most tags wins. Rejected: it's a heuristic, and the app decides where expenses go.

## What the user needs

- Their own hierarchy, any depth. The same sub-level name can appear in different branches (Fun and Food › Fun; Mine and Mother under both Condo and Rent).
- Each expense counted once in a tree, so totals add up.
- Several angles on the same expenses, such as by kind and by person.
- The app shouldn't dictate how to tag or how to structure the tree. Rebuilding the approach from scratch is acceptable.

## Open question

Which data model and UX let an expense carry several facts (for example `food`, `fun`, `mother`) while each report places it exactly once in a user-defined tree, across several views? And how would the app migrate from the current tags and views?

## Research: is it solvable?

### Why it can't be solved with tags alone

- A view only knows an expense's tags. When two groups both accept the same set of tags (a restaurant's `food` + `fun` fits Fun and Food › Fun), the tags can't say which group is right.
- So these four can't all hold at once:
  1. tags are the only input,
  2. groups are defined by tags,
  3. each expense counts once,
  4. nobody picks and no rule picks.
- Drop any one of them and the problem goes away. Every working approach adds one extra piece of information: someone's choice, a fixed rule, or a split of the amount.

### It's a known problem

- **Data warehousing (Kimball):** this is the "multivalued dimension" problem. Grouping facts by an attribute that holds several values over-counts, because the parts add up to more than the whole. The standard fixes are:
  - declare a primary value, which keeps totals right, while analysis by the other values stays separate;
  - split the amount with weights across the values.
- **Taxonomy:** this is "polyhierarchy". Strict classification systems forbid an item under two parents because it double counts.

### How finance apps handle it

| App | What gives an expense one place (totals add up) | Tags |
| --- | --- | --- |
| Monarch, Lunch Money, Quicken Simplifi, Copilot, Banktivity | One category per transaction (categories can be hierarchical or grouped) | Several per transaction; tag totals overlap (Banktivity counts a multi-tagged transaction under each tag) |
| YNAB | One category per transaction (category groups → categories); split transactions for mixed purchases | No tags; color flags |
| Beancount, GnuCash | One account per posting (e.g. `Expenses:Food:Restaurant`) | Tags for filtering, not grouping |
| Xero | Accounts, plus up to two "tracking categories" with one option each per line | Not applicable |

No app builds totals that add up out of overlapping tags. Tags are always the overlapping layer.

### Options that keep the user's tags and tag names as they are

- **A. Primary place per expense (what every app does):** each expense also stores one place in the user's tree. It can be pre-filled when its tags fit only one place. Tags stay for filters and cross-cutting views.
- **B. Facets:** a few single-choice fields, for example "What" (the tree) and "For whom" (Mine, Mother). Each view uses one facet, or facets in sequence, and totals add up in every view.
- **C. Tags stay the only input, and the user decides ambiguous combinations:** once per tag combination per view, for example `food` + `fun` → Food › Fun. This is the "primary value" fix applied per combination.
- **D. Split the amount:** only fits genuinely shared expenses, such as half for Mine and half for Mother.
- **E. Accept overlaps:** today's behavior. The user has ruled it out.

## Code state (uncommitted)

- **Frontend** (`financial-app`, branch `redesign/app-theme`):
  - views panel and editor: `src/domains/cashflow/components/views/`
  - types: `src/domains/cashflow/types/index.ts`
  - utilities: `src/domains/cashflow/utils/cashflow-views.ts`
  - plan: `docs/plans/cashflow-view-nested-groups.md`
- **Backend** (`better-call-buffet`):
  - matching: `app/domains/cashflow/views/matching.py`
  - service, router and schemas: the same folder
  - tests: `tests/domains/cashflow/views/`
  - The changes are on the `feat/cashflow-nested-groups` worktree (`.claude/worktrees/cashflow-nested-groups`). They are also copied into the main checkout (branch `feat/generic-invoice-parser`), which the dev server runs.
- Nothing is committed.
