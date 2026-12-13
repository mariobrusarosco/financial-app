// Money for one category and one person in a month. No category: uncategorized
export interface I_SpendingCellResponse {
  category_id: string | null;
  person_id: string;
  // Decimal, as a string
  total: string;
  transaction_count: number;
}

// GET /spending?month=YYYY-MM. Months by competência; refunds lower the expense side
export interface I_SpendingResponse {
  month: string;
  expenses: I_SpendingCellResponse[];
  income: I_SpendingCellResponse[];
  total_expenses: string;
  total_income: string;
}
