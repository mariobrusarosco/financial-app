import { Card } from '@/domains/ui-system/components/card';
import { useImportClassification } from '@/domains/classification/hooks/use-import-classification';
import { useSavedImportRows } from '@/domains/classification/hooks/use-saved-import-rows';
import { ImportReviewToolbar } from '@/domains/transactions/components/import-review-toolbar';
import { ImportReviewSections } from '@/domains/transactions/components/import-review/import-review-sections';
import { useEditableTransactions } from '@/domains/transactions/hooks/use-editable-transactions';
import type { I_ParsedAccountStatement } from '@/domains/accounts/api';
import type { I_TransactionResponse } from '@/domains/transactions/types/types-and-interfaces';
import { useAccount } from '@/domains/accounts/hooks/use-account';
import { Route } from '@/routes/(auth)/accounts/$slug/statements/upload';

interface TransactionsRefinementProcessProps {
  statement: I_ParsedAccountStatement | undefined;
}

export const TransactionsRefinementProcess = ({
  statement,
}: TransactionsRefinementProcessProps) => {
  const params = Route.useParams();
  const accountId = params.slug;
  const { data: account } = useAccount(accountId);

  const { savedRows } = useSavedImportRows('statement', statement?.id);
  const {
    review,
    reviewableTransactions,
    transactionInEditMode,
    setTransactionInEditMode,
    triggerEditMode,
    updateTransactionInEditionMode,
  } = useEditableTransactions({ statement, account, savedRows: savedRows.rows });

  const classification = useImportClassification({
    importRef: { kind: 'statement', id: statement?.id },
    transactions: reviewableTransactions,
    pendingTransactions: review.pendingTransactions,
  });
  const isSavingTransactions = classification.review.isSaving;

  // The statement itself was recorded when the file was parsed
  const saveTransactions = async (transactions: I_TransactionResponse[]) => {
    try {
      const savedIds = await classification.review.actions.save(transactions, transaction => ({
        // A draft's id is its index in the statement
        statement_id: statement?.id ?? null,
        statement_row: Number(transaction.id) + 1,
      }));
      review.markSaved(savedIds);
    } catch {
      // The save hook already showed the error
    }
  };

  if (!statement) {
    return null;
  }
  if (savedRows.query.isLoading) {
    return <Card className="p-6 text-sm text-muted-foreground">Loading the statement…</Card>;
  }

  const hasPending = review.pendingTransactions.length > 0;

  return (
    <Card className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-semibold">Transactions</h3>
        <div className="rounded-full bg-muted px-3 py-1 text-sm text-muted-foreground">
          {review.pendingTransactions.length} to review
        </div>
      </div>

      {hasPending ? (
        <>
          <div className="mb-3">
            <ImportReviewToolbar
              pendingCount={review.pendingTransactions.length}
              selectedCount={review.selectedTransactions.length}
              savedCount={review.savedCount}
              allSelected={review.allSelected}
              someSelected={review.someSelected}
              isSaving={isSavingTransactions}
              onToggleAll={review.toggleAll}
              onSaveSelected={() => void saveTransactions(review.selectedTransactions)}
              onSaveAll={() => void saveTransactions(review.pendingTransactions)}
            />
          </div>
          <ImportReviewSections
            classification={classification}
            selection={review}
            editing={{
              transactionInEditMode,
              triggerEditMode,
              updateTransactionInEditionMode,
              setTransactionInEditMode,
            }}
          />
        </>
      ) : (
        <p className="rounded-xl border border-border/70 px-4 py-6 text-center text-sm text-muted-foreground">
          {review.savedCount > 0
            ? `All ${review.savedCount} transactions from this statement were saved.`
            : 'No transactions were found in this statement.'}
        </p>
      )}
    </Card>
  );
};
