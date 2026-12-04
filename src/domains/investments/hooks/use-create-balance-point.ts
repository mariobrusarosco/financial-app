import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { investmentsApi } from '../api/investments.api';
import { ACCOUNT_MONTHLY_BALANCE_SUMMARIES_QUERY_KEY } from './use-monthly-balance-summaries';
import { getInvestmentsQueryKey } from './use-investments';
import { ALL_INVESTMENT_BALANCES_QUERY_KEY } from './use-investment-balance-history';
import { PORTFOLIO_BALANCE_POINTS_QUERY_KEY } from './use-portfolio-balance-points';

export const useCreateBalancePoint = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: investmentsApi.upsertBalancePoint,
    onSuccess: (_data, variables) => {
      toast.success('Balance point saved successfully!');

      // Refresh this account's monthly summaries for every year: the balance
      // can be in any year, not only the current one.
      void queryClient.invalidateQueries({
        queryKey: ACCOUNT_MONTHLY_BALANCE_SUMMARIES_QUERY_KEY(variables.account_id),
      });
      // An investment is this account: the Overview figures, the balance history
      // and the account's balance chart all read the same points.
      void queryClient.invalidateQueries({ queryKey: getInvestmentsQueryKey() });
      void queryClient.invalidateQueries({ queryKey: ALL_INVESTMENT_BALANCES_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: PORTFOLIO_BALANCE_POINTS_QUERY_KEY });
      void queryClient.invalidateQueries({
        queryKey: ['balance-points', variables.account_id],
      });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to save balance point');
    },
  });
};
