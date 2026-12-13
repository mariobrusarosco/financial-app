import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useClassification } from '@/domains/categories/hooks';
import { classificationApi } from '../api/classification.api';
import { CLASSIFICATION_QUERY_KEYS } from '../api/keys';
import { buildFamilyRows } from '../utils/type-mappings';

/** The type list with the category each type goes to, and a way to change it. */
export const useTypeMappings = () => {
  const queryClient = useQueryClient();
  const typesQuery = useQuery({
    queryKey: CLASSIFICATION_QUERY_KEYS.types(),
    queryFn: classificationApi.getTypes,
    // The same for every user, and only changes with a deploy
    staleTime: Infinity,
  });
  const mappingsQuery = useQuery({
    queryKey: CLASSIFICATION_QUERY_KEYS.mappings(),
    queryFn: classificationApi.getMappings,
  });
  const classificationQuery = useClassification();

  const setMappingMutation = useMutation({
    mutationFn: ({ key, categoryId }: { key: string; categoryId: string }) =>
      classificationApi.setMapping(key, { category_id: categoryId || null }),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: CLASSIFICATION_QUERY_KEYS.mappings() }),
    onError: () => toast.error('Could not change where this type goes.'),
  });

  const families = useMemo(
    () =>
      buildFamilyRows(
        typesQuery.data?.families ?? [],
        mappingsQuery.data?.mappings ?? [],
        classificationQuery.data?.categories ?? []
      ),
    [typesQuery.data, mappingsQuery.data, classificationQuery.data]
  );

  return {
    typeMappings: {
      isLoading: typesQuery.isLoading || mappingsQuery.isLoading || classificationQuery.isLoading,
      isError: typesQuery.isError || mappingsQuery.isError || classificationQuery.isError,
      families,
      unmappedCount: families.reduce((total, row) => total + row.unmappedCount, 0),
      actions: {
        setMapping: (key: string, categoryId: string) =>
          setMappingMutation.mutate({ key, categoryId }),
      },
    },
  };
};
