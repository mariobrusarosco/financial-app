export interface I_MonthlyCashflow {
  month: string; // e.g., "Jan", "2024-01"
  income: number;
  expenses: number;
  savings: number;
  investments: number;
}

export interface I_CashflowFilter {
  card_date_basis?: 'transaction' | 'competence';
  date_from?: string;
  date_to?: string;
  account_id?: string;
}

export interface I_CashflowSummary {
  total_income: number;
  total_expenses: number;
  net_cashflow: number;
  savings_rate: number;
  // Only for one account: spending on its cards, not part of the totals
  card_spending?: number | null;
  monthly_data: I_MonthlyCashflow[];
}

// Cashflow views: view → groups, nested up to 10 levels. A group has tags, groups inside
// it, or both. A group with tags narrows what its parent holds; one without tags (a folder)
// holds what its groups hold
export type T_CashflowViewGroupMatch = 'any' | 'all';

export interface I_CashflowViewGroupResponse {
  id: string;
  name: string;
  // How a group with tags matches expenses; null on a group without tags (a folder)
  match: T_CashflowViewGroupMatch | null;
  tag_ids: string[];
  groups: I_CashflowViewGroupResponse[];
}

export interface I_CashflowViewResponse {
  id: string;
  name: string;
  display_order: number;
  groups: I_CashflowViewGroupResponse[];
  created_at: string;
  updated_at: string;
}

export type I_CashflowViewsResponse = I_CashflowViewResponse[];

// `match` is null when the group has no tags
export interface I_CashflowViewGroupPayload {
  name: string;
  match: T_CashflowViewGroupMatch | null;
  tag_ids: string[];
  groups: I_CashflowViewGroupPayload[];
}

export interface I_CashflowViewPayload {
  name: string;
  groups?: I_CashflowViewGroupPayload[];
  display_order?: number;
}

// Omitted fields stay unchanged; `groups`, when sent, replaces the whole list
export type I_CashflowViewUpdatePayload = Partial<I_CashflowViewPayload>;

export interface I_CashflowViewReportParams {
  date_from?: string;
  date_to?: string;
  movement_type?: 'expense' | 'income' | 'investment' | 'transfer';
}

export interface I_CashflowViewTotalsResponse {
  // Decimal string, e.g. "1240.00"
  total: string;
  count: number;
}

export interface I_CashflowViewTagTotalsResponse extends I_CashflowViewTotalsResponse {
  tag_id: string;
}

export interface I_CashflowViewGroupSummaryResponse extends I_CashflowViewTotalsResponse {
  group_id: string;
  // Expenses the group holds that none of its groups do. Only on groups with tags and
  // groups; null otherwise
  other: I_CashflowViewTotalsResponse | null;
  // One line per tag, in the group's tag order, on groups that match "any" of two or more tags
  // and have no groups inside; empty otherwise. An expense with two of the group's tags is in
  // both lines, so they can add up to more than the group
  tags: I_CashflowViewTagTotalsResponse[];
  // A group counts each expense once, so its total can be less than the sum of its groups
  groups: I_CashflowViewGroupSummaryResponse[];
}

export interface I_CashflowViewSummaryResponse {
  groups: I_CashflowViewGroupSummaryResponse[];
  // Expenses in none of the top-level groups. Not "total minus groups": groups can overlap
  ungrouped: I_CashflowViewTotalsResponse;
}

// A line of a view that expands into its expenses
export type T_CashflowViewLine =
  | { kind: 'group'; groupId: string }
  | { kind: 'tag'; groupId: string; tagId: string }
  | { kind: 'other'; groupId: string }
  | { kind: 'ungrouped' };

export interface I_CashflowViewGroupTransactionsParams extends I_CashflowViewReportParams {
  page?: number;
  // Max 100
  per_page?: number;
}

// Compact transaction behind a line's total
export interface I_CashflowViewGroupTransactionResponse {
  id: string;
  date: string;
  description: string;
  // Decimal string, always positive
  amount: string;
  account: { id: string; name: string } | null;
  credit_card: { id: string; name: string } | null;
}

export interface I_CashflowViewGroupTransactionsResponse {
  data: I_CashflowViewGroupTransactionResponse[];
  meta: {
    total: number;
    page: number;
    per_page: number;
    has_next: boolean;
    has_previous: boolean;
  };
}

export interface I_CashflowViewOverlapResponse {
  transaction_id: string;
  description: string;
  amount: string;
  date: string;
  // Where the expense lands: groups without groups, or a group's "Other" (the group's id)
  group_ids: string[];
}

export type I_CashflowViewOverlapsResponse = I_CashflowViewOverlapResponse[];
