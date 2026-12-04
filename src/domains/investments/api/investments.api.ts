import { apiClient } from '@/config/api';
import type {
  I_InvestmentsParams,
  I_InvestmentsResponse,
  I_InvestmentBalanceHistoryParams,
  I_InvestmentBalanceHistoryResponse,
  I_MonthlyBalanceSummary,
  I_MonthlyBalanceSummaryParams,
  I_CreateBalancePointRequest,
  I_CreateBalancePointResponse,
} from '../types/types-and-interfaces';

// The backend's investments router is read-only (GET /investments and
// GET /investments/balances): investments are projections of investment-type
// accounts. Balances are recorded through balance points.
export const investmentsApi = {
  getAllInvestments: async (params?: I_InvestmentsParams): Promise<I_InvestmentsResponse> => {
    const response = await apiClient.get<I_InvestmentsResponse>('/investments', { params });
    return response.data;
  },

  getAllInvestmentBalances: async (
    params?: I_InvestmentBalanceHistoryParams
  ): Promise<I_InvestmentBalanceHistoryResponse> => {
    const response = await apiClient.get<I_InvestmentBalanceHistoryResponse>(
      '/investments/balances',
      { params }
    );
    return response.data;
  },

  // Monthly Balance Summaries
  getMonthlyBalanceSummaries: async (
    params: I_MonthlyBalanceSummaryParams
  ): Promise<I_MonthlyBalanceSummary[]> => {
    const { account_id, year, months } = params;
    const queryParams = new URLSearchParams();

    if (year) queryParams.append('year', year.toString());
    if (months) queryParams.append('months', months.toString());

    const response = await apiClient.get<I_MonthlyBalanceSummary[]>(
      `/balance_points/account/${account_id}/monthly-summary?${queryParams}`
    );
    return response.data;
  },

  // Balance Points - Using upsert functionality
  upsertBalancePoint: async (
    data: I_CreateBalancePointRequest
  ): Promise<I_CreateBalancePointResponse> => {
    const { account_id, date, balance, note } = data;

    const response = await apiClient.put<I_CreateBalancePointResponse>(
      `/balance_points/account/${account_id}/date/${date}`,
      {
        balance,
        snapshot_type: 'manual',
        note: note || undefined,
      }
    );
    return response.data;
  },
};