// Investment Portfolio Types
// An investment is an account of type investment, so investment ids are account ids
export interface I_Investment {
  id: string;
  broker_id: string;
  name: string;
  description?: string;
  created_at: string;
  updated_at: string;
}

// Investment Balance Types (point-in-time balances)
export interface I_InvestmentBalance {
  id: string;
  investment_id: string;
  date: string;
  balance: string;
  growth_amount?: string;
  growth_percentage?: number;
  created_at: string;
  updated_at: string;
}

// Investment Balance with calculated fields
export interface I_InvestmentBalanceWithCalculations extends I_InvestmentBalance {
  movement_amount?: string;
  previous_balance?: string;
  diff_amount: string;
  diff_percentage: number;
}

// Investment Summary/Portfolio Response
export interface I_InvestmentPortfolio {
  investment: I_Investment;
  current_balance: string;
  total_invested: string;
  total_growth: string;
  growth_percentage: number;
  last_updated: string;
}

// Investment Balance History Response
export interface I_InvestmentBalanceHistoryParams {
  investment_id?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  per_page?: number;
  sort_by?: 'date' | 'balance' | 'created_at';
  sort_order?: 'asc' | 'desc';
}

export interface I_InvestmentBalanceHistoryResponse {
  data: I_InvestmentBalanceWithCalculations[];
  meta: {
    total: number;
    page: number;
    per_page: number;
    has_next: boolean;
    has_previous: boolean;
  };
}

// All Investments Params: with both dates, the figures cover only that range
export interface I_InvestmentsParams {
  date_from?: string;
  date_to?: string;
}

// All Investments Response
export interface I_InvestmentsResponse {
  data: I_InvestmentPortfolio[];
  meta: {
    total: number;
    total_balance: string;
    total_growth: string;
    overall_growth_percentage: number;
  };
}

// Monthly Balance Summary Types
export interface I_MonthlyBalanceSummary {
  month: number;
  year: number;
  month_name: string;
  started_with: string;
  ended_with: string;
  movement: string;
  profit: string;
  profit_percentage: number;
  has_data: boolean;
}

export interface I_MonthlyBalanceSummaryParams {
  account_id: string;
  year?: number;
  months?: number;
}

// Balance Point Creation Types
export interface I_CreateBalancePointRequest {
  account_id: string;
  date: string;
  balance: number;
  note?: string;
}

export interface I_CreateBalancePointResponse {
  id: string;
  account_id: string;
  date: string;
  balance: string;
  note?: string;
  created_at: string;
  updated_at: string;
}