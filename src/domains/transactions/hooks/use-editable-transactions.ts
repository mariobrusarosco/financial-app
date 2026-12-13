import { useMemo, useState } from 'react';
import { useImportReview } from '@/domains/transactions/hooks/use-import-review';
import type { I_TransactionResponse } from '@/domains/transactions/types/types-and-interfaces';
import { I_ParsedAccountStatement } from '@/domains/accounts/api';
import type { I_Account } from '@/domains/accounts/types/types-and-interfaces';

export const useEditableTransactions = ({
  statement,
  account,
  savedRows,
}: {
  statement: I_ParsedAccountStatement | undefined;
  account: I_Account | undefined;
  // Statement rows already saved (1-based)
  savedRows?: number[];
}) => {
  const [editableTransactions, setEditableTransactions] = useState<I_TransactionResponse[]>(
    statement?.raw_statement.transactions?.map((transaction, index) => ({
      id: index.toString(),
      account_id: statement.account_id,
      broker_id: account?.broker.id || '',
      credit_card_id: undefined,
      is_deleted: false,
      is_paid: false,
      ignored: false,
      date: transaction.date,
      amount: transaction.amount,
      description: transaction.description,
      movement_type: transaction.movement_type,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })) || []
  );
  const [transactionInEditMode, setTransactionInEditMode] = useState<I_TransactionResponse | null>(
    null
  );
  // A draft's id is its index, so row n is draft n - 1
  const alreadySavedIds = useMemo(() => (savedRows ?? []).map(row => String(row - 1)), [savedRows]);
  const review = useImportReview(editableTransactions, alreadySavedIds);
  const reviewableTransactions = useMemo(() => {
    const saved = new Set(alreadySavedIds);
    return editableTransactions.filter(transaction => !saved.has(transaction.id));
  }, [editableTransactions, alreadySavedIds]);

  const triggerEditMode = (transaction: I_TransactionResponse) => {
    setTransactionInEditMode(transaction);
  };

  const updateTransactionInEditionMode = (
    updates: Partial<I_TransactionResponse> & { id: string }
  ) => {
    setEditableTransactions(transactions => {
      return transactions.map(transaction =>
        transaction.id === updates.id ? { ...transaction, ...updates } : transaction
      );
    });
    setTransactionInEditMode(null);
  };

  // Derivated states
  const inEditionMode = transactionInEditMode !== null;

  return {
    review,
    editableTransactions,
    // Rows not saved before this review opened: the ones to suggest for
    reviewableTransactions,
    updateTransactionInEditionMode,
    transactionInEditMode,
    setTransactionInEditMode,
    triggerEditMode,
    inEditionMode,
  };
};
