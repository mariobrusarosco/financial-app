import { useQuery } from '@tanstack/react-query';
import { classificationApi } from '../api/classification.api';
import { CLASSIFICATION_QUERY_KEYS } from '../api/keys';

/** How often each source's suggestions were kept, changed or dismissed. */
export const useSuggestionStats = () => {
  const query = useQuery({
    queryKey: CLASSIFICATION_QUERY_KEYS.stats(),
    queryFn: classificationApi.getStats,
  });
  return { stats: { query } };
};
