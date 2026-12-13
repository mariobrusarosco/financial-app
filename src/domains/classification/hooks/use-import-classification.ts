import { useCallback, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { handleErrorWithToast } from '@/domains/global/utils/error-handler';
import type { I_TransactionResponse } from '@/domains/transactions/types/types-and-interfaces';
import { classificationApi } from '../api/classification.api';
import { CLASSIFICATION_QUERY_KEYS } from '../api/keys';
import type {
  I_ImportRef,
  I_ReviewRowPayload,
  I_SaveReviewResponse,
  I_SuggestionRowResponse,
  T_Teach,
} from '../types/types-and-interfaces';
import {
  buildReviewSections,
  initialReview,
  shouldAskToTeach,
  toReviewRowPayload,
  type I_RowReview,
} from '../utils/import-review';

interface I_UseImportClassification {
  importRef: I_ImportRef;
  // Every row of the import, so suggestions are asked once
  transactions: I_TransactionResponse[];
  // The rows still to save
  pendingTransactions: I_TransactionResponse[];
}

/** Suggested vendors and categories for an import, the user's changes, and saving them. */
export const useImportClassification = ({
  importRef,
  transactions,
  pendingTransactions,
}: I_UseImportClassification) => {
  const queryClient = useQueryClient();
  const keys = useMemo(() => transactions.map(row => row.id), [transactions]);
  const suggestionsQuery = useQuery({
    queryKey: CLASSIFICATION_QUERY_KEYS.suggestions(importRef.kind, importRef.id, keys),
    queryFn: () =>
      classificationApi.getSuggestions({
        import: importRef,
        rows: transactions.map(row => ({
          key: row.id,
          description: row.description,
          amount: Math.abs(parseFloat(row.amount)) || 0,
          movement_type: row.movement_type,
          // Invoice rows carry their kind ("purchase", "payment", ...)
          kind: (row as { kind?: string | null }).kind ?? null,
        })),
      }),
    enabled: transactions.length > 0,
    // Suggestions for this import don't change while it is being reviewed
    staleTime: Infinity,
    retry: 1,
  });

  const suggestions = useMemo(
    () =>
      new Map<string, I_SuggestionRowResponse>(
        (suggestionsQuery.data?.rows ?? []).map(row => [row.key, row])
      ),
    [suggestionsQuery.data]
  );
  // Only what the user changed; the rest follows the suggestions
  const [overrides, setOverrides] = useState<Map<string, I_RowReview>>(new Map());
  const [autopilotVendorIds, setAutopilotVendorIds] = useState<Set<string>>(new Set());

  const reviews = useMemo(() => {
    const map = new Map<string, I_RowReview>();
    for (const row of transactions) {
      map.set(row.id, overrides.get(row.id) ?? initialReview(suggestions.get(row.id)));
    }
    return map;
  }, [transactions, overrides, suggestions]);

  const sections = useMemo(
    () => buildReviewSections(pendingTransactions, suggestions, reviews),
    [pendingTransactions, suggestions, reviews]
  );

  const update = useCallback(
    (id: string, change: (review: I_RowReview) => I_RowReview) =>
      setOverrides(prev => {
        const current = prev.get(id) ?? initialReview(suggestions.get(id));
        return new Map(prev).set(id, change(current));
      }),
    [suggestions]
  );

  const saveMutation = useMutation({
    mutationFn: classificationApi.saveReview,
    onSuccess: (response: I_SaveReviewResponse) => {
      const { total_successful, total_failed } = response;
      if (total_failed === 0) toast.success(`${total_successful} transactions saved.`);
      else if (total_successful > 0)
        toast.warning(`${total_successful} transactions saved, ${total_failed} failed.`);
      else toast.error('No transactions were saved.');
      setAutopilotVendorIds(new Set());
      // Transactions, balances, vendors and mappings changed. This review's suggestions
      // stay: the rows left keep theirs
      void queryClient.invalidateQueries({
        predicate: query =>
          !(
            query.queryKey[0] === CLASSIFICATION_QUERY_KEYS.all[0] &&
            query.queryKey[1] === 'suggestions'
          ),
      });
      // Other imports' suggestions may not hold anymore (a vendor or type was taught)
      queryClient.removeQueries({
        queryKey: [...CLASSIFICATION_QUERY_KEYS.all, 'suggestions'],
        type: 'inactive',
      });
    },
    onError: error =>
      handleErrorWithToast(error, { userMessage: 'Could not save the transactions.' }),
  });

  const buildRows = (
    rows: I_TransactionResponse[],
    extra: (row: I_TransactionResponse) => Partial<I_ReviewRowPayload> = () => ({})
  ) =>
    rows.map(row =>
      toReviewRowPayload(row, reviews.get(row.id)!, suggestions.get(row.id), extra(row))
    );

  return {
    suggestions: {
      query: suggestionsQuery,
      byId: suggestions,
    },
    review: {
      sections,
      byId: reviews,
      autopilotVendorIds,
      isSaving: saveMutation.isPending,
      shouldAskToTeach: (id: string) => shouldAskToTeach(reviews.get(id)!, suggestions.get(id)),
      actions: {
        setCategory: (id: string, categoryId: string) =>
          update(id, review => ({
            ...review,
            categoryId,
            categoryState: categoryId ? 'chosen' : 'none',
            teach: null,
          })),
        accept: (ids: string[]) =>
          setOverrides(prev => {
            const next = new Map(prev);
            for (const id of ids) {
              const current = next.get(id) ?? initialReview(suggestions.get(id));
              if (current.categoryState === 'suggested')
                next.set(id, { ...current, categoryState: 'accepted' });
            }
            return next;
          }),
        dismiss: (id: string) =>
          update(id, review => ({ ...review, categoryId: '', categoryState: 'none', teach: null })),
        // The AI's pick for a Needs you row, applied by the user
        applyHint: (id: string) => {
          const hint = suggestions.get(id)?.category.id;
          if (hint)
            update(id, review => ({ ...review, categoryId: hint, categoryState: 'chosen' }));
        },
        setTeach: (id: string, teach: T_Teach) => update(id, review => ({ ...review, teach })),
        setVendor: (id: string, vendor: I_RowReview['vendor']) =>
          update(id, review => ({ ...review, vendor })),
        toggleAutopilot: (vendorId: string) =>
          setAutopilotVendorIds(prev => {
            const next = new Set(prev);
            if (next.has(vendorId)) next.delete(vendorId);
            else next.add(vendorId);
            return next;
          }),
        /** Save rows; resolves with the ids of the rows that were saved. */
        save: async (
          rows: I_TransactionResponse[],
          extra?: (row: I_TransactionResponse) => Partial<I_ReviewRowPayload>
        ) => {
          const response = await saveMutation.mutateAsync({
            import: importRef,
            rows: buildRows(rows, extra),
            autopilot_vendor_ids: [...autopilotVendorIds],
          });
          return rows.filter((_, index) => response.results[index]?.success).map(row => row.id);
        },
      },
    },
  };
};
