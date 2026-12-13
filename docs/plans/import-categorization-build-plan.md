# Build plan - Suggested categories on import

## Goal

When a statement or invoice is imported, every row arrives with a suggested vendor and category, each with a reason. The user accepts, changes or teaches; nothing is saved without their yes. The design assumes a fresh account with no history: the app knows what a row is from the first import, and learns what it means to the user from their answers.

Covers both repos: `better-call-buffet` (backend) and `financial-app` (frontend).

Out of scope here: linking imports to installments, subscriptions, transfers and people (see `import-linked-domains-follow-up.md`), and company lookups by CNPJ.

## How it works

1. **Read the file** (exists): the parsers return rows. Money stays exact; categorization never touches parsing.
2. **Understand each row**: clean the bank text, then describe the row with a vendor name, a type from a fixed list, the payment method, marketplace and seller, special kind (fee, installment, refund, card bill payment, transfer, investment) and whether the counterparty is a business or a person. AI reads rows the app has not seen before; the result is cached, so each bank text is read once.
3. **Suggest a category**, first source wins:
   1. The vendor's usual category, set by the user. High confidence.
   2. The user's past choices for this vendor. High when consistent, medium otherwise.
   3. The user's mapping for the row's type ("ride-hailing → Transport"). Medium.
   4. AI judgment, only for types the mapping can't decide (marketplace, general store, person). Low.
4. **Review**: rows are sorted into Needs you, Suggested, Auto-filled and Not spending, grouped by vendor.
5. **Remember**: what the user approved is stored where they can see and edit it: vendor aliases, the vendor's usual category, the category mapping.

Order of the sources: what the user said beats a guess about what they meant. AI judgment only fills the gap when nothing the user said covers the row.

## Decisions to confirm before Phase 1

- [ ] **Type list**: about 80 types in 15 families (draft below). Types marked * are ambiguous and go to AI judgment.
- [ ] **Starter set**: about 25 Brazilian household categories in about 8 groups, mapped to types (drafted in Task 1.2).
- [ ] **Shared knowledge across users**: the cache of understood bank texts holds no user data and is shared by all users. Rows about a person are never cached.
- [ ] **AI provider and model** for understanding rows (OpenAI by default, Ollama supported like the parsers).
- [ ] **Autopilot threshold**: offer autopilot for a vendor after 3 accepted suggestions in a row.

Draft families: Food & drink (restaurant, bar, café, delivery, bakery), Groceries (supermarket, produce, butcher), Transport (ride-hailing, public transit, fuel, parking, tolls, car maintenance), Home (rent, condo fee, electricity, water, gas, internet & phone, furniture, home improvement), Health (pharmacy, doctor, dentist, health plan, lab, gym), Personal care (beauty, salon), Shopping (clothing, electronics, department store, marketplace*, general store*), Subscriptions & software (streaming, software, cloud, news), Entertainment (cinema, events, games, hobbies), Education (courses, school, books), Travel (airline, lodging, travel agency), Pets, Finance (fees, interest, taxes, insurance), Gifts & donations, Income (salary, freelance, refund, interest income, cashback), Not spending (own transfer, card bill payment, investment, person transfer*).

## Data model (backend migrations)

| Table / column | Purpose |
|---|---|
| `vendor_aliases` (`user_id`, `vendor_id`, `alias`, unique `user_id` + `alias`) | Cleaned bank texts that point to a vendor |
| `vendors.usual_category_id` (FK `categories`, on delete set null) | The vendor's usual category, set by the user |
| `vendors.autopilot` (bool, default false) | Fill this vendor's rows without asking; they still show under Auto-filled |
| `category_type_mappings` (`user_id`, `type_key`, `category_id`; key `user_id` + `type_key`) | Which of the user's categories each type goes to |
| `row_knowledge` (key: hash of cleaned text; `clean_text`, `vendor_name`, `type_key`, `payment_method`, `marketplace`, `seller`, `taxonomy_version`, `model`, `created_at`) | Shared cache of understood bank texts. No `user_id`, business rows only |
| `classification_events` (`user_id`, `transaction_id`, import kind and id, suggested category, source, confidence, final category, outcome, `created_at`) | One line per suggestion and what the user did with it |
| `transactions.statement_id`, `transactions.statement_row` (unique together) | Statement rows link back to their statement, like `invoice_id` + `invoice_row` (Phase 6) |
| `statements.source_hash` | Same file imported twice is the same statement (Phase 6) |

## API contracts

`POST /api/v1/classification/suggestions`

```
request:  { import: { kind: "invoice" | "statement", id },
            rows: [{ key, description, amount, movement_type, date, kind?, installment_number?, installment_total? }] }
response: { rows: [{
              key,
              understanding: { clean_text, vendor_name, type_key, payment_method, marketplace, seller,
                               counterparty: "business" | "person", special },
              vendor:   { id | null, proposed_name | null, match: "alias" | "name" | "new" | null },
              category: { id | null, source: "vendor_rule" | "vendor_history" | "type_mapping" | "ai" | null,
                          confidence: "high" | "medium" | "low", reason },
              section:  "needs_you" | "suggested" | "auto_filled" | "not_spending",
              offer_autopilot: boolean }] }
```

`POST /api/v1/classification/save-review` (one transaction: all or nothing)

```
request:  { import: { kind, id },
            rows: [{ key, ...existing bulk-create fields,
                     vendor: { id } | { new_name } | null,
                     category_id | null,
                     suggestion: { category_id, source, confidence } | null,
                     teach: "once" | "vendor" | "type" | null }],
            autopilot_vendor_ids: [] }
response: existing bulk-create response + created vendors
```

Save-review creates new vendors and their aliases, applies teaching (vendor usual category or type mapping), turns on autopilot, creates the transactions through the existing bulk-create service, and writes `classification_events`.

## Phases

Each phase ships as a backend PR, then a frontend PR. Phases 1 and 2 can run in parallel.

### Phase 0 - Foundations [x]

#### Task 0.1 - Land the prerequisite branches [x] (backend)
- Merge `feat/spending` (categories, groups, people, `category_id` and `person_id` on transactions), then rebase `feat/generic-invoice-parser` on it. Both are uncommitted today and start from `80bc93e`.

#### Task 0.2 - Imports can carry vendor and category [x] (both)
- Backend: add `vendor_id` to `TransactionBulkIn` and check that it belongs to the user.
- Frontend: add `category_id` and `vendor_id` to `I_BulkTransactionRequest` and `transformFormToBulkRequest`. The inline editor on imported rows (`DraftEditor` in `transaction-row.tsx`) keeps vendor and category instead of dropping them.

#### Task 0.3 - Stop saving a second statement [x] (frontend)
- Parsing already creates the statement (`parse_pdf_and_create_statement`). Remove the second `createStatement` call from `transactions-refinement-process.tsx`.

### Phase 1 - Types, mapping and starter set [x]

#### Task 1.1 - Type list [x] (backend)
- `app/domains/classification/taxonomy.py`: families and types with PT and EN labels, ambiguous flag and a version number. Map the invoice parser's keyword keys (`food`, `groceries`, `transport`, ...) to types.
- `GET /classification/types` for the frontend.
- ADR 016: type list, source order, shared cache, review must accept.

#### Task 1.2 - Starter set and mapping [x] (backend)
- `category_type_mappings` migration, repository, service.
- `GET`/`PUT /classification/mappings`; a type maps to at most one category, and the category must fit the type's kind (`category_fits`).
- `POST /classification/starter-set`: creates the starter groups and categories with their mappings. Refused if the user already has categories.

#### Task 1.3 - Starter set picker and mapping editor [x] (frontend)
- Categories screen, empty state: "Start with a ready-made set" (preview, then create) or "Start empty".
- Each category gets "What goes here": type chips, picked from unmapped types. A list of unmapped types shows what still has no category.

### Phase 2 - Understanding rows [x]

#### Task 2.1 - Clean the bank text [x] (backend)
- `app/domains/classification/clean_text.py`: fold case and accents, remove "Parcela x/y" and card digits, remove payment-method prefixes (`Paypal *`, `PG *`), keep prefixes that name the vendor (`Ifd*`), split marketplace prefixes (`AmazonMktplc*`, `Mercadolivre*`) into marketplace and seller, send `IOF de "X"` to fees.
- Table-driven tests from real bank texts.

#### Task 2.2 - Shared knowledge cache [x] (backend)
- `row_knowledge` migration and repository. Lookup by hash of the cleaned text; store only business rows.

#### Task 2.3 - AI reads unknown rows [x] (backend)
- New `understand_rows` method on the AI client and both providers, next to `parse_bank_statement` and `parse_credit_card_invoice`. Batches of up to 50 rows, JSON output limited to the type list, temperature 0, timeout.
- Fallback when AI is off or fails: the invoice parser's keyword rules (`category_key_for`) mapped to types; otherwise the type stays unknown and the row goes to Needs you.
- Setting `CLASSIFICATION_AI_ENABLED`.

### Phase 3 - Vendors learn [x]

#### Task 3.1 - Aliases, usual category, autopilot [x] (backend)
- Migrations for `vendor_aliases`, `vendors.usual_category_id`, `vendors.autopilot`. Vendor schemas and the update endpoint expose them; aliases can be listed and removed.

#### Task 3.2 - Match a row to a vendor [x] (backend)
- Longest alias that matches the start of the cleaned text (handles texts the bank cuts short). Otherwise the AI vendor name equal to an existing vendor's name. Otherwise propose a new vendor, created only on save.

#### Task 3.3 - Vendor drawer [x] (frontend)
- Extend `edit-vendor-drawer.tsx`: aliases with remove, usual category (`CategoryPicker`), autopilot switch.

### Phase 4 - Suggest and save [x]

#### Task 4.1 - Suggestions endpoint [x] (backend)
- `POST /classification/suggestions`: understand, match vendor, apply the source order, assign confidence, reason and section.
- Not spending: transfers, investments, card bill payments. Auto-filled: vendor on autopilot with a usual category. Needs you: no suggestion, low confidence, or a person counterparty. Suggested: the rest.

#### Task 4.2 - Save-review endpoint [x] (backend)
- `POST /classification/save-review` as described above, in one database transaction, reusing the bulk-create service and its invoice checks.

### Phase 5 - Review screen [x]

#### Task 5.1 - Shared import review [x] (frontend)
- `src/domains/transactions/components/import-review/`, used by both the statement and invoice screens. Keeps Task 1 behaviour: select rows, Save selected, Save all, saved rows leave the list. Invoice screens keep competence month and net.
- New `src/domains/classification/` domain for api, keys, hooks and types.

#### Task 5.2 - Sections and vendor groups [x] (frontend)
- Four sections with counts. Inside each, rows grouped by vendor. Not spending collapsed. Accept all in Suggested.

#### Task 5.3 - Row: vendor and category chips [x] (frontend)
- Vendor chip: existing vendor, or "New: Nutricar" to accept or rename.
- Category chip: suggested (outlined) or accepted (solid), confidence shown, reason in a tooltip, accept and dismiss.

#### Task 5.4 - Teaching and autopilot [x] (frontend)
- Changing a category asks: Just this once / Always for Uber / Always for ride-hailing.
- A vendor group with `offer_autopilot` shows "Fill Uber automatically from now on?".

### Phase 6 - Statement rows link back [x]

#### Task 6.1 - Statement provenance and dedupe [x] (backend)
- Migration for `statement_id` + `statement_row` on transactions, `source_hash` on statements. Same file returns the existing statement; a row already saved is reported as existing, like invoice rows.

#### Task 6.2 - Reopen an import [x] (frontend)
- Invoice list and statement history show "12 rows left to review" and open the review.

### Phase 7 - Measure [x]

#### Task 7.1 - Acceptance by source [x] (both)
- `GET /classification/stats`: accepted, changed and dismissed per source and confidence. A small panel in Settings.

#### Task 7.2 - Replay test [x] (backend)
- A script that replays saved events against the current rules and AI instructions and reports agreement, run before changing either.

## Testing

- Backend: pytest per task. Text cleaning from real bank texts; source order and confidence; category kind fit; user isolation; save-review is all or nothing; AI mocked.
- Frontend: Vitest for review state (sections, groups, accept, teach, autopilot) and save payloads; one Playwright test for a full import.

## Done when

- A fresh account picks a starter set, imports an invoice, and most rows arrive suggested with a reason.
- Nothing is saved without the user accepting it, and no suggestion overwrites a value the user set.
- Accepting and teaching on one import improves the next one.
