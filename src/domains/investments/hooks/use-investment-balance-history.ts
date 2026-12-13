import { useQuery } from '@tanstack/react-query';
import { investmentsApi } from '../api/investments.api';
import type { I_InvestmentBalanceHistoryParams } from '../types/types-and-interfaces';

// Base key: invalidating it refreshes every page and filter of the all-investments history
export const ALL_INVESTMENT_BALANCES_QUERY_KEY = ['all-investment-balances'];

export const getAllInvestmentBalancesQueryKey = (params?: I_InvestmentBalanceHistoryParams) => [
  ...ALL_INVESTMENT_BALANCES_QUERY_KEY,
  params,
];

// Get balance history for all investments, or one with the investment_id filter
export const useAllInvestmentBalances = (params?: I_InvestmentBalanceHistoryParams) => {
  return useQuery({
    queryKey: getAllInvestmentBalancesQueryKey(params),
    queryFn: () => investmentsApi.getAllInvestmentBalances(params),
    staleTime: 1000 * 60 * 5,
  });
};

export const useAllInvestmentBalancesWithPagination = (
  page = 1,
  perPage = 20,
  filters?: Omit<I_InvestmentBalanceHistoryParams, 'page' | 'per_page'>
) => {
  return useAllInvestmentBalances({
    page,
    per_page: perPage,
    sort_by: 'date',
    sort_order: 'desc',
    ...filters,
  });
};