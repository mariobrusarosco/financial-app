import { useCallback, useMemo, useState } from 'react';
import type {
  I_BulkTransactionResponse,
  I_TransactionResponse,
} from '@/domains/transactions/types/types-and-interfaces';

/**
 * The bulk endpoint returns one result per submitted row, in the order they were sent,
 * so a result's index points back to the draft row it came from.
 */
export const getSavedDraftIds = (
  submitted: I_TransactionResponse[],
  response: I_BulkTransactionResponse
) => submitted.filter((_, index) => response.results[index]?.success).map(row => row.id);

/**
 * Review state for transactions parsed from an import (bank statement or card invoice)
 * before they are saved: which rows the user picked, and which rows were already saved.
 * Saved rows leave the review so they cannot be submitted twice.
 * `alreadySavedIds`: rows saved before this review was opened (a reopened import).
 */
export const useImportReview = (
  transactions: I_TransactionResponse[],
  alreadySavedIds: string[] = []
) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [savedNow, setSavedNow] = useState<Set<string>>(new Set());
  const savedIds = useMemo(
    () => new Set([...alreadySavedIds, ...savedNow]),
    [alreadySavedIds, savedNow]
  );

  const pendingTransactions = useMemo(
    () => transactions.filter(transaction => !savedIds.has(transaction.id)),
    [transactions, savedIds]
  );
  const selectedTransactions = useMemo(
    () => pendingTransactions.filter(transaction => selectedIds.has(transaction.id)),
    [pendingTransactions, selectedIds]
  );

  const allSelected =
    pendingTransactions.length > 0 && selectedTransactions.length === pendingTransactions.length;
  const someSelected = selectedTransactions.length > 0 && !allSelected;

  const setSelected = useCallback((id: string, selected: boolean) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (selected) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }, []);

  const toggleAll = useCallback(() => {
    setSelectedIds(
      allSelected ? new Set() : new Set(pendingTransactions.map(transaction => transaction.id))
    );
  }, [allSelected, pendingTransactions]);

  const markSaved = useCallback((ids: string[]) => {
    setSavedNow(prev => new Set([...prev, ...ids]));
    setSelectedIds(prev => new Set([...prev].filter(id => !ids.includes(id))));
  }, []);

  return {
    pendingTransactions,
    selectedTransactions,
    selectedIds,
    savedCount: savedIds.size,
    allSelected,
    someSelected,
    setSelected,
    toggleAll,
    markSaved,
  };
};
