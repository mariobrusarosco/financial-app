import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { GET_CREDIT_CARD_INVOICES_QUERY_KEY } from '@/domains/credit-cards/api/keys';
import { creditCardApi } from '@/domains/credit-cards/api/credit-cards.api';
import { useImportReview } from '@/domains/transactions/hooks/use-import-review';
import type { I_TransactionResponse } from '@/domains/transactions/types/types-and-interfaces';
import type { I_CreditCardInvoiceResponse } from '@/domains/credit-cards/types/types-and-interfaces';

export const useEditableCreditCardTransactions = ({
  invoice,
  creditCardId,
  brokerId,
  savedRows,
}: {
  invoice: I_CreditCardInvoiceResponse | undefined;
  creditCardId: string;
  brokerId?: string;
  // Invoice rows already saved
  savedRows?: number[];
}) => {
  console.log('💾 useEditableCreditCardTransactions - invoice:', invoice);
  console.log(
    '💾 useEditableCreditCardTransactions - raw transactions:',
    invoice?.raw_invoice?.transactions
  );

  const queryClient = useQueryClient();
  const [competenceMonth, setCompetenceMonth] = useState(
    (invoice?.competence_month ?? invoice?.raw_invoice.due_date ?? '').slice(0, 7)
  );
  const competenceMutation = useMutation({
    mutationFn: () =>
      creditCardApi.updateInvoiceCompetence(creditCardId, invoice!.id, `${competenceMonth}-01`),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: GET_CREDIT_CARD_INVOICES_QUERY_KEY(creditCardId),
      });
      void queryClient.invalidateQueries({ queryKey: ['credit-card-transactions'] });
    },
  });
  const [editableTransactions, setEditableTransactions] = useState<I_TransactionResponse[]>(
    invoice?.raw_invoice?.transactions?.map((transaction, index) => ({
      ...transaction, // Spread all fields from backend (includes movement_type, etc.)
      id: index.toString(),
      invoice_id: invoice.id,
      invoice_row: transaction.invoice_row ?? index + 1,
      competence_month: invoice.competence_month,
      created_at: invoice.created_at,
      updated_at: invoice.updated_at, // Override with index-based ID for UI editing
      account_id: null, // Credit card transactions don't have account_id
      broker_id: brokerId || '',
      credit_card_id: creditCardId,
      is_deleted: false,
      is_paid: false,
      ignored: false,
    })) || []
  );

  const [transactionInEditMode, setTransactionInEditMode] = useState<I_TransactionResponse | null>(
    null
  );
  const alreadySavedIds = useMemo(() => {
    const rows = new Set(savedRows ?? []);
    return editableTransactions
      .filter(transaction => transaction.invoice_row && rows.has(transaction.invoice_row))
      .map(transaction => transaction.id);
  }, [editableTransactions, savedRows]);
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

  // Derived states
  const inEditionMode = transactionInEditMode !== null;

  return {
    selectedNet: getInvoiceNet(review.selectedTransactions),
    pendingNet: getInvoiceNet(review.pendingTransactions),
    competenceMonth,
    setCompetenceMonth,
    saveCompetence: competenceMutation.mutateAsync,
    isSavingCompetence: competenceMutation.isPending,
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

// What the rows add to the invoice: purchases raise it, refunds (income) lower it
const getInvoiceNet = (transactions: I_TransactionResponse[]) =>
  transactions.reduce((total, transaction) => {
    const cents = Math.round(Number(transaction.amount) * 100);
    return total + (transaction.movement_type === 'income' ? -cents : cents);
  }, 0) / 100;
