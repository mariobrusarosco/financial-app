# Follow-up - Connect imports to installments, subscriptions, transfers and people

## Goal

When a statement or invoice is imported, recognize rows that belong to things the app already tracks, and offer to link them: installment plans, subscriptions, transfers between the user's own accounts, and who a transaction is for. Every link is a proposal the user accepts; nothing is linked or overwritten without a yes.

Covers both repos: detection in `better-call-buffet`, prompts in the import review in `financial-app`.

## Depends on

- The import categorization work: rows understood as vendor, type and special row kind (installment, transfer, card bill payment, investment), and the review screen with its "Needs you / Suggested / Auto-filled / Not spending" sections.
- Statement rows linked to their statement (`statement_id` + `statement_row`), the way invoice rows already are (`invoice_id` + `invoice_row`).

## Rules that apply to every task

- A link is a suggestion shown in the review. The user accepts, declines, or ignores it.
- Linking never copies anything onto the transaction: it keeps its own vendor, category and person (commit `84b15b4` in `better-call-buffet`, "keep vendor and tags when linking a payment").
- Declining is remembered, so the same proposal does not come back every month.

## Tasks

### Task 1 - Installments []

#### Task 1.1 - Offer a plan on the first installment []
- The invoice parser already returns `installment_number` and `installment_total` for rows like "Karsten - Parcela 1/10".
- On installment 1 with no matching plan: offer "Create an installment plan: Karsten, 10 × R$ X". Prefill name, vendor, card, count and amount.

#### Task 1.2 - Link later installments []
- On installment N of a known plan (same vendor and card, same total count, amount within rounding): offer to link it, using the existing `InstallmentService.link_transaction`.
- A row that matches no plan (for example installment 4/10 seen for the first time) offers to create the plan starting from that installment.

### Task 2 - Subscriptions []

#### Task 2.1 - Link payments of known subscriptions []
- A row whose vendor has an active subscription, with an amount close to the subscription's and a date near `next_due_date`: offer to link it with the existing `SubscriptionService.link_payment`.

#### Task 2.2 - Detect new recurring charges []
- The same vendor charging a similar amount in two or more consecutive months, with no subscription: offer "Track Streamly as a subscription? R$ X monthly".
- Prefill name, vendor, amount, billing cycle, card or account.

### Task 3 - Transfers between the user's own accounts []

#### Task 3.1 - Match both sides []
- An outgoing row in one account and an incoming row of the same amount in another of the user's accounts within about 2 days: mark both as one transfer, not spending.
- Card bill payments in a statement ("Pagamento de fatura") matched to the card's invoice: transfer, not spending.

#### Task 3.2 - Show it in the review []
- Matched pairs go to "Not spending" with the other side named ("To Nu Conta, Dec 3").
- If only one side has been imported so far, mark it "Probably a transfer" and complete the match when the other side arrives.

### Task 4 - Who it's for []

#### Task 4.1 - Usual person on a vendor []
- A vendor can have a usual person, like its usual category (the dentist → Mother). Its rows get that person as a suggestion.

#### Task 4.2 - Pix to a person []
- A Pix sent to a person (not a business) suggests one of the user's people when the name matches, or offers to add them.

## Done when

- Each kind of link shows up as an accept or decline suggestion in the import review, and declined ones stay declined.
- No linked transaction has its own vendor, category or person changed by the link.
- Backend tests cover matching and non-matching cases for each task; frontend tests cover accept, decline and the "Not spending" grouping.
