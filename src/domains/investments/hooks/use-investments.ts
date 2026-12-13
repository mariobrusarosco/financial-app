import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { investmentsApi } from '../api/investments.api';
import type { I_InvestmentsParams } from '../types/types-and-interfaces';

// Query key factories
export const getInvestmentsQueryKey = () => ['investments'];

// Get all investments; with a date range, the figures cover only that range.
// Investments are read-only projections of investment-type accounts: recording
// balances happens through balance points (see useCreateBalancePoint).
export const useInvestments = (
  params?: I_InvestmentsParams,
  { enabled = true }: { enabled?: boolean } = {}
) => {
  return useQuery({
    // The range goes after the base key, so invalidating getInvestmentsQueryKey() refreshes every range
    queryKey: [...getInvestmentsQueryKey(), params],
    queryFn: () => investmentsApi.getAllInvestments(params),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 5, // 5 minutes
    enabled,
  });
};