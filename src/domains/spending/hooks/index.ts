import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { spendingApi } from '../api/spending.api';
import { SPENDING_QUERY_KEYS } from '../api/keys';

export const useSpending = (month: string) =>
  useQuery({
    queryKey: SPENDING_QUERY_KEYS.month(month),
    queryFn: () => spendingApi.getMonth(month),
    placeholderData: keepPreviousData,
  });
