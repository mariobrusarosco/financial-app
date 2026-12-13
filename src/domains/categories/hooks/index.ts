import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { categoriesApi } from '../api/categories.api';
import { CATEGORIES_QUERY_KEYS } from '../api/keys';
import type {
  I_CategoryGroupPayload,
  I_CategoryPayload,
  I_PersonPayload,
  I_TagMappingPayload,
} from '../types/types-and-interfaces';

export const useClassification = ({ enabled = true } = {}) =>
  useQuery({
    queryKey: CATEGORIES_QUERY_KEYS.classification(),
    queryFn: categoriesApi.getClassification,
    enabled,
  });

export const useTagMapping = () =>
  useQuery({
    queryKey: CATEGORIES_QUERY_KEYS.mapping(),
    queryFn: categoriesApi.getTagMapping,
  });

interface I_ErrorBody {
  error?: { message?: string };
  detail?: unknown;
}

// AppException bodies carry { error: { message } }; FastAPI validation errors carry { detail }
const errorDescription = (error: unknown) => {
  const body = (error as { response?: { data?: I_ErrorBody } }).response?.data;
  if (body?.error?.message) return body.error.message;
  if (typeof body?.detail === 'string') return body.detail;
  return (error as Error).message;
};

/**
 * Lists change: refresh the lists. Transactions moved (delete, mapping): refresh everything,
 * since transactions, their filters and the Spending page all show them.
 */
const useClassificationMutation = <TArgs, TResult>(
  mutationFn: (args: TArgs) => Promise<TResult>,
  {
    success,
    failure,
    movesTransactions = false,
  }: {
    success?: string;
    failure: string;
    movesTransactions?: boolean;
  }
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      if (success) toast.success(success);
      if (movesTransactions) {
        void queryClient.invalidateQueries();
      } else {
        void queryClient.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEYS.all });
        void queryClient.invalidateQueries({ queryKey: ['spending'] });
      }
    },
    onError: error => {
      toast.error(failure, { description: errorDescription(error) });
      // A conflict ("already exists") means the lists on screen are out of date
      void queryClient.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEYS.all });
    },
  });
};

export const useCreateCategory = () =>
  useClassificationMutation((data: I_CategoryPayload) => categoriesApi.createCategory(data), {
    failure: 'Could not create the category.',
  });

export const useUpdateCategory = () =>
  useClassificationMutation(
    ({ id, data }: { id: string; data: I_CategoryPayload }) =>
      categoriesApi.updateCategory(id, data),
    { failure: 'Could not update the category.' }
  );

export const useDeleteCategory = () =>
  useClassificationMutation(
    ({ id, moveTo }: { id: string; moveTo?: string | null }) =>
      categoriesApi.deleteCategory(id, moveTo),
    {
      success: 'Category deleted.',
      failure: 'Could not delete the category.',
      movesTransactions: true,
    }
  );

export const useCreateGroup = () =>
  useClassificationMutation((data: I_CategoryGroupPayload) => categoriesApi.createGroup(data), {
    failure: 'Could not create the group.',
  });

export const useUpdateGroup = () =>
  useClassificationMutation(
    ({ id, data }: { id: string; data: I_CategoryGroupPayload }) =>
      categoriesApi.updateGroup(id, data),
    { failure: 'Could not update the group.' }
  );

export const useDeleteGroup = () =>
  useClassificationMutation((id: string) => categoriesApi.deleteGroup(id), {
    success: 'Group deleted.',
    failure: 'Could not delete the group.',
  });

export const useCreatePerson = () =>
  useClassificationMutation((data: I_PersonPayload) => categoriesApi.createPerson(data), {
    failure: 'Could not add the person.',
  });

export const useUpdatePerson = () =>
  useClassificationMutation(
    ({ id, data }: { id: string; data: I_PersonPayload }) => categoriesApi.updatePerson(id, data),
    { failure: 'Could not rename the person.' }
  );

export const useDeletePerson = () =>
  useClassificationMutation(
    ({ id, moveTo }: { id: string; moveTo?: string | null }) =>
      categoriesApi.deletePerson(id, moveTo),
    { success: 'Person removed.', failure: 'Could not remove the person.', movesTransactions: true }
  );

export const useApplyTagMapping = () =>
  useClassificationMutation((data: I_TagMappingPayload) => categoriesApi.applyTagMapping(data), {
    failure: 'Could not apply the mapping.',
    movesTransactions: true,
  });
