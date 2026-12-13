import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CATEGORIES_QUERY_KEYS } from '@/domains/categories/api/keys';
import { classificationApi } from '../api/classification.api';
import { CLASSIFICATION_QUERY_KEYS } from '../api/keys';

/** The ready-made categories for an account with none, and creating them. */
export const useStarterSet = ({ enabled }: { enabled: boolean }) => {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: CLASSIFICATION_QUERY_KEYS.starterSet(),
    queryFn: classificationApi.getStarterSet,
    staleTime: Infinity,
    enabled,
  });

  const createMutation = useMutation({
    mutationFn: classificationApi.createStarterSet,
    onSuccess: () => {
      toast.success('Categories created.');
      void queryClient.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: CLASSIFICATION_QUERY_KEYS.mappings() });
    },
    onError: () => toast.error('Could not create the categories.'),
  });

  return {
    starterSet: {
      query,
      isCreating: createMutation.isPending,
      actions: { create: () => createMutation.mutate() },
    },
  };
};
