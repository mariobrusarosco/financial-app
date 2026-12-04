import { useQuery } from '@tanstack/react-query';
import { investmentsApi } from '../api/investments.api';
import type {
  I_InvestmentBalanceHistoryParams,
  I_InvestmentBalanceWithCalculations,
} from '../types/types-and-interfaces';

const PER_PAGE = 100;
// A safety stop: the chart reads every balance point, which is fine at this scale
const MAX_PAGES = 30;

// Base key: invalidating it refreshes the chart for every period
export const PORTFOLIO_BALANCE_POINTS_QUERY_KEY = ['portfolio-balance-points'];

const portfolioBalancePointsQueryKey = (dateTo?: string) => [
  ...PORTFOLIO_BALANCE_POINTS_QUERY_KEY,
  dateTo,
];

// Every balance point up to the end of the range, for the portfolio chart. The
// start is left open so each investment's last balance before the period is
// known: without it the chart would start at zero and jump on the first point.
// The endpoint paginates, so this walks the pages once and caches the whole set.
export const usePortfolioBalancePoints = (dateTo?: string) => {
  return useQuery({
    queryKey: portfolioBalancePointsQueryKey(dateTo),
    queryFn: async () => {
      const all: I_InvestmentBalanceWithCalculations[] = [];
      for (let page = 1; page <= MAX_PAGES; page++) {
        const params: I_InvestmentBalanceHistoryParams = {
          date_to: dateTo,
          page,
          per_page: PER_PAGE,
          sort_by: 'date',
          sort_order: 'asc',
        };
        const response = await investmentsApi.getAllInvestmentBalances(params);
        all.push(...response.data);
        if (!response.meta.has_next) break;
      }
      return all;
    },
    enabled: !!dateTo,
    staleTime: 1000 * 60 * 5,
  });
};
