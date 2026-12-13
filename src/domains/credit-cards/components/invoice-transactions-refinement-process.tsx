import { Input } from '@/domains/ui-system/components/input';
import { Label } from '@/domains/ui-system/components/label';
import { handleErrorWithToast } from '@/domains/global/utils/error-handler';
import { Card } from '@/domains/ui-system/components/card';
import { useImportClassification } from '@/domains/classification/hooks/use-import-classification';
import { useSavedImportRows } from '@/domains/classification/hooks/use-saved-import-rows';
import { ImportReviewToolbar } from '@/domains/transactions/components/import-review-toolbar';
import { ImportReviewSections } from '@/domains/transactions/components/import-review/import-review-sections';
import { useEditableCreditCardTransactions } from '@/domains/credit-cards/hooks/use-editable-credit-card-transactions';
import type { I_CreditCardInvoiceResponse } from '@/domains/credit-cards/types/types-and-interfaces';
import type { I_TransactionResponse } from '@/domains/transactions/types/types-and-interfaces';

interface InvoiceTransactionsRefinementProcessProps {
  invoice: I_CreditCardInvoiceResponse;
}

export const InvoiceTransactionsRefinementProcess = ({
  invoice,
}: InvoiceTransactionsRefinementProcessProps) => {
  const { savedRows } = useSavedImportRows('invoice', invoice?.id);
  const {
    selectedNet,
    pendingNet,
    competenceMonth,
    setCompetenceMonth,
    saveCompetence,
    isSavingCompetence,
    review,
    reviewableTransactions,
    transactionInEditMode,
    setTransactionInEditMode,
    triggerEditMode,
    updateTransactionInEditionMode,
  } = useEditableCreditCardTransactions({
    invoice,
    creditCardId: invoice.credit_card_id,
    brokerId: invoice.broker_id,
    savedRows: savedRows.rows,
  });
  const classification = useImportClassification({
    importRef: { kind: 'invoice', id: invoice?.id },
    transactions: reviewableTransactions,
    pendingTransactions: review.pendingTransactions,
  });
  const isSavingTransactions = classification.review.isSaving;

  const saveTransactions = async (transactions: I_TransactionResponse[]) => {
    try {
      await saveCompetence();
    } catch (error) {
      handleErrorWithToast(error, {
        userMessage: 'Could not save the invoice reporting month. No transactions were saved.',
      });
      return;
    }
    try {
      const savedIds = await classification.review.actions.save(transactions, transaction => ({
        invoice_id: invoice.id,
        invoice_row: transaction.invoice_row ?? null,
        competence_month: `${competenceMonth}-01`,
      }));
      review.markSaved(savedIds);
    } catch {
      // The save hook already showed the error
    }
  };

  if (!invoice) {
    return null;
  }
  if (savedRows.query.isLoading) {
    return <Card className="p-6 text-sm text-muted-foreground">Loading the invoice…</Card>;
  }

  const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  const hasPending = review.pendingTransactions.length > 0;

  return (
    <Card className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-semibold">Transaction Refinement</h3>
        <div className="rounded-full bg-muted px-3 py-1 text-sm text-muted-foreground">
          {review.pendingTransactions.length} to review
        </div>
      </div>

      <div className="mb-5 space-y-2">
        <Label htmlFor="invoice-competence">Competência</Label>
        <Input
          id="invoice-competence"
          type="month"
          value={competenceMonth}
          onChange={event => setCompetenceMonth(event.target.value)}
        />
        <p className="text-sm text-muted-foreground">
          The reporting month defaults to the invoice due month. Purchase dates stay unchanged.
        </p>
      </div>

      {hasPending ? (
        <>
          <div className="mb-3 space-y-3">
            <ImportReviewToolbar
              pendingCount={review.pendingTransactions.length}
              selectedCount={review.selectedTransactions.length}
              savedCount={review.savedCount}
              allSelected={review.allSelected}
              someSelected={review.someSelected}
              isSaving={isSavingTransactions || isSavingCompetence}
              isSaveBlocked={!competenceMonth}
              onToggleAll={review.toggleAll}
              onSaveSelected={() => void saveTransactions(review.selectedTransactions)}
              onSaveAll={() => void saveTransactions(review.pendingTransactions)}
            />
            <p className="px-3 text-sm text-muted-foreground sm:px-4">
              Selected net: {formatBRL(selectedNet)} · All pending: {formatBRL(pendingNet)}
            </p>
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
            ? `All ${review.savedCount} transactions from this invoice were saved.`
            : 'No transactions were found in this invoice.'}
        </p>
      )}
    </Card>
  );
};
