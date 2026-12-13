import { Input } from '@/domains/ui-system/components/input';
import { Label } from '@/domains/ui-system/components/label';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarClock, FileText, Receipt } from 'lucide-react';
import { Button } from '@/domains/ui-system/components/button';
import { CREDIT_CARD_KEYS } from '@/domains/credit-cards/hooks/use-parse-credit-card';
import { Currency } from '@/domains/ui-system/components/currency';
import { Skeleton } from '@/domains/ui-system/components/skeleton';
import { Surface } from '@/domains/global/components/surface';
import { useCreditCardInvoices } from '@/domains/credit-cards/hooks/user-credit-card-invoices';
import type { I_CreditCardInvoice } from '@/domains/credit-cards/types/types-and-interfaces';
import {
  formatInvoiceDate,
  formatInvoicePeriod,
  getInvoiceStatus,
  sortInvoicesByDueDate,
  type T_InvoiceStatus,
} from '@/domains/credit-cards/utils/invoice-utils';
import { cn } from '@/domains/ui-system/utils';

interface CreditCardInvoiceListProps {
  creditCardId: string;
  currency?: string;
}

const STATUS_STYLES: Record<T_InvoiceStatus, { label: string; className: string }> = {
  paid: { label: 'Paid', className: 'bg-positive/10 text-positive' },
  unpaid: { label: 'Open', className: 'bg-muted text-muted-foreground' },
  overdue: { label: 'Overdue', className: 'bg-destructive/10 text-destructive' },
};

const CreditCardInvoiceList = ({ creditCardId, currency }: CreditCardInvoiceListProps) => {
  const {
    query: { data: invoices, isLoading, isError },
    actions,
  } = useCreditCardInvoices(creditCardId);
  const sortedInvoices = invoices ? sortInvoicesByDueDate(invoices) : [];
  const queryClient = useQueryClient();
  // The upload panel next to this list reviews whatever invoice is in this cache entry
  const openReview = (invoice: I_CreditCardInvoice) =>
    queryClient.setQueryData(CREDIT_CARD_KEYS.uploadedInvoice(creditCardId), invoice);

  return (
    <Surface size="lg" className="flex flex-col gap-5" data-ui="credit-card-invoice-list">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">Invoice history</h2>
          <p className="text-sm text-muted-foreground">Invoices uploaded for this card</p>
        </div>
        {sortedInvoices.length > 0 && (
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
            {sortedInvoices.length}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
          We couldn&apos;t load the invoices for this card.
        </div>
      ) : sortedInvoices.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-border px-6 py-10 text-center">
          <FileText className="mb-3 h-6 w-6 text-muted-foreground" />
          <p className="text-sm font-medium text-foreground">No invoices yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload a PDF invoice to start tracking this card.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {sortedInvoices.map(invoice => (
            <InvoiceItem
              key={invoice.id}
              invoice={invoice}
              currency={currency}
              onCompetenceChange={actions.updateCompetence}
              isUpdating={actions.isUpdating}
              onReview={() => openReview(invoice)}
            />
          ))}
        </ul>
      )}
    </Surface>
  );
};

const InvoiceItem = ({
  invoice,
  currency,
  onCompetenceChange,
  isUpdating,
  onReview,
}: {
  invoice: I_CreditCardInvoice;
  currency?: string;
  onCompetenceChange: (values: { invoiceId: string; month: string }) => void;
  isUpdating: boolean;
  onReview: () => void;
}) => {
  const status = STATUS_STYLES[getInvoiceStatus(invoice)];
  const transactionsCount = invoice.raw_invoice.transactions?.length ?? 0;
  const rowsLeft = transactionsCount - (invoice.saved_row_count ?? transactionsCount);

  return (
    <li className="rounded-xl border border-border/80 p-4 transition-colors hover:bg-muted/40">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">
            {formatInvoicePeriod(invoice.raw_invoice.period)}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarClock className="h-3 w-3" />
            Due {formatInvoiceDate(invoice.raw_invoice.due_date)}
          </p>
        </div>
        <span
          className={cn('shrink-0 rounded-full px-2.5 py-1 text-xs font-medium', status.className)}
        >
          {status.label}
        </span>
      </div>

      <div className="mt-4 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs text-muted-foreground">Total due</p>
          <Currency
            value={invoice.raw_invoice.total_due}
            currency={currency}
            color="default"
            className="financial-value text-lg text-foreground"
          />
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">Minimum</p>
          <Currency
            value={invoice.raw_invoice.min_payment}
            currency={currency}
            variant="small"
            color="muted"
          />
        </div>
      </div>

      <div className="mt-3 space-y-1">
        <Label htmlFor={`competence-${invoice.id}`}>Competência</Label>
        <Input
          id={`competence-${invoice.id}`}
          type="month"
          value={(invoice.competence_month ?? invoice.raw_invoice.due_date).slice(0, 7)}
          disabled={isUpdating}
          onChange={event => {
            if (event.target.value)
              onCompetenceChange({ invoiceId: invoice.id, month: event.target.value });
          }}
        />
      </div>
      {transactionsCount > 0 && (
        <p className="mt-3 flex items-center gap-1.5 border-t border-border/60 pt-3 text-xs text-muted-foreground">
          <Receipt className="h-3 w-3" />
          {transactionsCount} {transactionsCount === 1 ? 'transaction' : 'transactions'}
          {rowsLeft > 0 && (
            <>
              <span>
                · {rowsLeft} {rowsLeft === 1 ? 'row' : 'rows'} left to review
              </span>
              <Button
                variant="link"
                size="sm"
                className="ml-auto h-auto p-0 text-xs"
                onClick={onReview}
              >
                Review
              </Button>
            </>
          )}
        </p>
      )}
    </li>
  );
};

export { CreditCardInvoiceList };
