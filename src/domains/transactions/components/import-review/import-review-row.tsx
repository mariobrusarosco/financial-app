import { useState } from 'react';
import { Check, Edit, Pencil, Sparkles, Store, X } from 'lucide-react';
import { CategoryPicker } from '@/domains/categories/components/category-picker';
import type {
  I_SuggestionRowResponse,
  T_Teach,
} from '@/domains/classification/types/types-and-interfaces';
import { vendorLabel, type I_RowReview } from '@/domains/classification/utils/import-review';
import { TransactionAmount } from '@/domains/transactions/components/transaction/transaction-amount';
import { formatDateShort } from '@/domains/global/utils/formatting';
import type { I_TransactionResponse } from '@/domains/transactions/types/types-and-interfaces';
import { Button } from '@/domains/ui-system/components/button';
import { Input } from '@/domains/ui-system/components/input';
import { cn } from '@/domains/ui-system/utils';

export interface I_ImportReviewRowProps {
  transaction: I_TransactionResponse;
  suggestion: I_SuggestionRowResponse | undefined;
  review: I_RowReview;
  askToTeach: boolean;
  // Name of the AI's pick, shown as a hint on Needs you rows
  hintName: string | null;
  typeLabel: string | null;
  isSelected: boolean;
  onSelectionChange: (selected: boolean) => void;
  onEdit: () => void;
  onCategoryChange: (categoryId: string) => void;
  onAccept: () => void;
  onDismiss: () => void;
  onApplyHint: () => void;
  onTeach: (teach: T_Teach) => void;
  onVendorChange: (vendor: I_RowReview['vendor']) => void;
}

const PAYMENT_LABELS: Record<string, string> = {
  paypal: 'PayPal',
  pagseguro: 'PagSeguro',
  dlocal: 'dLocal',
  ebanx: 'EBANX',
  mercadopago: 'Mercado Pago',
  pix: 'Pix',
  boleto: 'Boleto',
};

/** One import row: what the bank said, what it reads as, and its vendor and category. */
export const ImportReviewRow = ({
  transaction,
  suggestion,
  review,
  askToTeach,
  hintName,
  typeLabel,
  isSelected,
  onSelectionChange,
  onEdit,
  onCategoryChange,
  onAccept,
  onDismiss,
  onApplyHint,
  onTeach,
  onVendorChange,
}: I_ImportReviewRowProps) => {
  const understanding = suggestion?.understanding;
  const details = [
    understanding?.payment_method &&
      `via ${PAYMENT_LABELS[understanding.payment_method] ?? understanding.payment_method}`,
    understanding?.seller &&
      understanding.marketplace &&
      `${understanding.seller} on ${understanding.marketplace}`,
    understanding?.counterparty === 'person' && 'a person',
  ].filter(Boolean);
  const vendorName = vendorLabel(review.vendor);

  return (
    <li
      data-ui="import-review-row"
      className={cn(
        'rounded-xl border border-border/70 bg-card px-3 py-3 transition-colors sm:px-4',
        isSelected && 'border-brand/30 bg-accent/45'
      )}
    >
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={event => onSelectionChange(event.target.checked)}
          aria-label={`Select ${transaction.description}`}
          className="mt-1 h-4 w-4 shrink-0 rounded border-input accent-brand"
        />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">
                {transaction.description}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatDateShort(transaction.date)}
                {details.length > 0 && <span> · {details.join(' · ')}</span>}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <TransactionAmount
                amount={transaction.amount}
                movementType={transaction.movement_type}
                size="compact"
              />
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label="Edit row"
                onClick={onEdit}
              >
                <Edit className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <VendorChip vendor={review.vendor} onChange={onVendorChange} />
            {/* The picker and its accept / dismiss stay together when the row wraps */}
            <div className="flex items-center gap-0.5">
              <CategoryPicker
                value={review.categoryId}
                onChange={onCategoryChange}
                movementType={transaction.movement_type}
                emptyLabel="Pick a category"
                size="sm"
                className={cn(
                  'w-52',
                  review.categoryState === 'suggested' && 'border-dashed border-brand/50',
                  review.categoryState === 'accepted' && 'border-brand/60 bg-accent/40',
                  !review.categoryId && 'text-muted-foreground'
                )}
              />
              {review.categoryState === 'suggested' && (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    aria-label="Accept category"
                    onClick={onAccept}
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    aria-label="Dismiss category"
                    onClick={onDismiss}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </>
              )}
            </div>
            {review.categoryState === 'auto' && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                Auto · {vendorName}
              </span>
            )}
            {!review.categoryId && hintName && (
              <Button
                variant="outline"
                size="sm"
                className="h-7 gap-1 text-xs"
                onClick={onApplyHint}
              >
                <Sparkles className="h-3 w-3" />
                Maybe {hintName}
              </Button>
            )}
          </div>

          {review.categoryState === 'suggested' && suggestion?.category.reason && (
            <p className="text-xs text-muted-foreground">
              {suggestion.category.reason}
              {suggestion.category.confidence === 'medium' && ' · check it'}
            </p>
          )}

          {askToTeach && (
            <div className="flex flex-wrap items-center gap-2 text-xs" data-ui="teach-prompt">
              <span className="text-muted-foreground">Remember this?</span>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={() => onTeach('once')}
              >
                Just this once
              </Button>
              {review.vendor && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => onTeach('vendor')}
                >
                  Always for {vendorName}
                </Button>
              )}
              {typeLabel && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => onTeach('type')}
                >
                  Always for {typeLabel.toLocaleLowerCase()}
                </Button>
              )}
            </div>
          )}
          {review.teach && review.teach !== 'once' && (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Check className="h-3 w-3" />
              {review.teach === 'vendor'
                ? `Will be ${vendorName}'s usual category`
                : `Will be used for ${typeLabel?.toLocaleLowerCase() ?? 'this type'}`}
            </p>
          )}
        </div>
      </div>
    </li>
  );
};

interface VendorChipProps {
  vendor: I_RowReview['vendor'];
  onChange: (vendor: I_RowReview['vendor']) => void;
}

/** An existing vendor, or a new one the user can rename or drop before saving. */
const VendorChip = ({ vendor, onChange }: VendorChipProps) => {
  const [isRenaming, setIsRenaming] = useState(false);
  const [name, setName] = useState('');

  if (!vendor) {
    return <span className="text-xs text-muted-foreground">No vendor</span>;
  }
  if ('id' in vendor) {
    return (
      <span className="flex items-center gap-1 rounded-full border border-border px-2.5 py-0.5 text-xs">
        <Store className="h-3 w-3 text-muted-foreground" />
        {vendor.name}
      </span>
    );
  }
  if (isRenaming) {
    return (
      <form
        className="flex items-center gap-1"
        onSubmit={event => {
          event.preventDefault();
          if (name.trim()) onChange({ newName: name.trim() });
          setIsRenaming(false);
        }}
      >
        <Input
          autoFocus
          value={name}
          onChange={event => setName(event.target.value)}
          className="h-7 w-40 text-xs"
          aria-label="Vendor name"
        />
        <Button
          type="submit"
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          aria-label="Keep name"
        >
          <Check className="h-3 w-3" />
        </Button>
      </form>
    );
  }
  return (
    <span className="flex items-center gap-1 rounded-full border border-dashed border-brand/50 py-0.5 pr-0.5 pl-2.5 text-xs">
      <span className="text-muted-foreground">New:</span>
      {vendor.newName}
      <Button
        variant="ghost"
        size="icon"
        className="h-5 w-5 rounded-full"
        aria-label="Rename new vendor"
        onClick={() => {
          setName(vendor.newName);
          setIsRenaming(true);
        }}
      >
        <Pencil className="h-3 w-3" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="h-5 w-5 rounded-full"
        aria-label="No vendor"
        onClick={() => onChange(null)}
      >
        <X className="h-3 w-3" />
      </Button>
    </span>
  );
};
