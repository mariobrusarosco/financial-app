export const SPENDING_QUERY_KEYS = {
  all: ['spending'] as const,
  month: (month: string) => [...SPENDING_QUERY_KEYS.all, month] as const,
};
