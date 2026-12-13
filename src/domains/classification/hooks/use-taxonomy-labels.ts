import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { classificationApi } from '../api/classification.api';
import { CLASSIFICATION_QUERY_KEYS } from '../api/keys';

/** Type and family keys to their labels, e.g. "ride_hailing" → "Ride-hailing". */
export const useTaxonomyLabels = () => {
  const query = useQuery({
    queryKey: CLASSIFICATION_QUERY_KEYS.types(),
    queryFn: classificationApi.getTypes,
    staleTime: Infinity,
  });
  const labels = useMemo(() => {
    const map = new Map<string, string>();
    for (const family of query.data?.families ?? []) {
      map.set(family.key, family.label_en);
      for (const type of family.types) map.set(type.key, type.label_en);
    }
    return map;
  }, [query.data]);
  return { taxonomy: { query, labels } };
};
