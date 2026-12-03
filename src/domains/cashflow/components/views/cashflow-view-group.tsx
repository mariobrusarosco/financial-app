import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { format, parseISO } from 'date-fns';
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Landmark,
  Loader2,
} from 'lucide-react';
import { Button } from '@/domains/ui-system/components/button';
import { cn } from '@/domains/ui-system/utils';
import { TagChip } from '@/domains/tags/components/tag-chip';
import type { I_Tag } from '@/domains/tags/types/types-and-interfaces';
import { useCashflowViewLineTransactions } from '@/domains/cashflow/hooks/use-cashflow-views';
import type {
  I_CashflowViewGroupTransactionResponse,
  I_CashflowViewReportParams,
  T_CashflowViewGroupMatch,
  T_CashflowViewLine,
} from '@/domains/cashflow/types/index';
import { formatCashflowCurrency } from '@/domains/cashflow/utils/cashflow-formatting';

const PAGE_SIZE = 10;

// Same as the Transactions filter a line's expenses can open in
export type T_TransactionsFilter = {
  tag_ids: string[];
  tag_match: T_CashflowViewGroupMatch;
} | null;

interface CashflowViewRowProps {
  // Omitted on tag lines: their tag chip is their name
  name?: string;
  // The group's own tags (or a tag line's tag), shown as chips next to its name
  tags?: I_Tag[];
  total: number;
  // Bar length relative to the largest line on screen (0–100)
  barWidth: number;
  // "Other" and "Not in any group": muted, below the groups
  isRemainder?: boolean;
  // The line whose details are on screen
  isSelected?: boolean;
  // Empty lines can't be opened
  onOpen?: () => void;
  className?: string;
}

// Chips shown in a line; the rest are counted ("+3")
const TAGS_SHOWN = 2;

/**
 * One line of a view's breakdown: a group, a tag line, "Other" or "Not in any group". The line
 * itself is the bar (its length is the line's total next to the largest one), with the total.
 * Opening it shows the line's details.
 */
export const CashflowViewRow = ({
  name,
  tags = [],
  total,
  barWidth,
  isRemainder = false,
  isSelected = false,
  onOpen,
  className,
}: CashflowViewRowProps) => {
  const shownTags = tags.slice(0, TAGS_SHOWN);
  const hiddenTagsCount = tags.length - shownTags.length;

  return (
    <li className={className}>
      <button
        type="button"
        onClick={onOpen}
        disabled={!onOpen}
        aria-current={isSelected ? 'true' : undefined}
        className={cn(
          'relative grid w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors',
          'grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_auto_1rem]',
          'hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          'disabled:cursor-default disabled:hover:bg-transparent',
          isSelected && 'bg-muted ring-1 ring-border hover:bg-muted'
        )}
      >
        {total > 0 && (
          <span
            aria-hidden
            className={cn(
              'absolute inset-y-1 left-0 min-w-1.5 rounded-md',
              isRemainder ? 'bg-muted-foreground/10' : 'bg-destructive/10'
            )}
            style={{ width: `${barWidth}%` }}
          />
        )}
        <span className="relative flex min-w-0 items-center gap-1.5">
          {name && (
            <span
              className={cn(
                'shrink-0 truncate',
                isRemainder ? 'italic text-muted-foreground' : 'font-medium text-foreground'
              )}
            >
              {name}
            </span>
          )}
          {shownTags.map(tag => (
            <TagChip key={tag.id} tag={tag} className="hidden max-w-[8rem] sm:inline-flex" />
          ))}
          {hiddenTagsCount > 0 && (
            <span className="hidden text-xs text-muted-foreground sm:inline">
              +{hiddenTagsCount}
            </span>
          )}
          {!name && shownTags[0] && <TagChip tag={shownTags[0]} className="sm:hidden" />}
        </span>
        <span
          className={cn(
            'relative text-right font-semibold tabular-nums',
            isRemainder && 'text-muted-foreground'
          )}
        >
          {formatCashflowCurrency(total)}
        </span>
        <ChevronRight
          aria-hidden
          className={cn(
            'relative hidden h-4 w-4 text-muted-foreground sm:block',
            isSelected && 'text-foreground',
            !onOpen && 'invisible'
          )}
        />
      </button>
    </li>
  );
};

/** "▲ 12%" in red (spent more) or "▼ 8%" in green (spent less) than the previous period. */
export const ChangeLabel = ({
  change,
  comparisonLabel,
}: {
  change?: number;
  comparisonLabel?: string;
}) => {
  if (change === undefined || Math.round(change) === 0) {
    return (
      <span className="relative text-right text-xs text-muted-foreground">
        —<span className="sr-only"> no change {comparisonLabel}</span>
      </span>
    );
  }

  const isUp = change > 0;
  const Arrow = isUp ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        'relative inline-flex items-center justify-end gap-0.5 text-xs font-medium tabular-nums',
        isUp ? 'text-destructive' : 'text-positive'
      )}
    >
      <Arrow aria-hidden className="h-3 w-3 shrink-0" />
      <span className="sr-only">{isUp ? 'up' : 'down'} </span>
      {Math.abs(Math.round(change))}%<span className="sr-only"> {comparisonLabel}</span>
    </span>
  );
};

export const OpenInTransactionsLink = ({
  filter,
  params,
  label,
}: {
  filter: NonNullable<T_TransactionsFilter>;
  params: I_CashflowViewReportParams;
  label: string;
}) => (
  <Link
    to="/transactions"
    search={{
      ...filter,
      movement_type: 'expense',
      date_from: params.date_from,
      date_to: params.date_to,
    }}
    className="font-medium text-brand hover:underline"
  >
    {label}
  </Link>
);

/** A line's expenses, newest first, a page at a time. */
export const CashflowViewLineExpenses = ({
  viewId,
  line,
  params,
  transactionsFilter,
}: {
  viewId: string;
  line: T_CashflowViewLine;
  params: I_CashflowViewReportParams;
  transactionsFilter: T_TransactionsFilter;
}) => {
  const [page, setPage] = useState(1);
  const query = useCashflowViewLineTransactions(viewId, line, {
    ...params,
    page,
    per_page: PAGE_SIZE,
  });

  if (query.isLoading) {
    return (
      <div className="flex items-center gap-2 py-3 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading expenses…
      </div>
    );
  }

  if (query.isError || !query.data) {
    return <p className="py-3 text-sm text-destructive">Couldn&apos;t load these expenses.</p>;
  }

  const { data: transactions, meta } = query.data;

  return (
    <div className={cn('space-y-2', query.isPlaceholderData && 'opacity-60')}>
      <ul className="divide-y rounded-lg border">
        {transactions.map(transaction => (
          <CompactTransaction key={transaction.id} transaction={transaction} />
        ))}
      </ul>

      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        {transactionsFilter ? (
          <OpenInTransactionsLink
            filter={transactionsFilter}
            params={params}
            label="Open in Transactions"
          />
        ) : (
          <span />
        )}

        {(meta.has_previous || meta.has_next) && (
          <div className="flex items-center gap-1">
            <span className="mr-1">
              {(meta.page - 1) * meta.per_page + 1}–
              {Math.min(meta.page * meta.per_page, meta.total)} of {meta.total}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setPage(current => current - 1)}
              disabled={!meta.has_previous}
              aria-label="Previous expenses"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setPage(current => current + 1)}
              disabled={!meta.has_next}
              aria-label="Next expenses"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

const CompactTransaction = ({
  transaction,
}: {
  transaction: I_CashflowViewGroupTransactionResponse;
}) => {
  const source = transaction.credit_card ?? transaction.account;
  const SourceIcon = transaction.credit_card ? CreditCard : Landmark;

  return (
    <li className="flex items-center gap-3 px-3 py-2 text-sm">
      <span className="w-12 shrink-0 text-xs text-muted-foreground">
        {format(parseISO(transaction.date), 'dd MMM')}
      </span>
      <span className="min-w-0 flex-1 truncate">{transaction.description}</span>
      {source && (
        <span className="hidden shrink-0 items-center gap-1 text-xs text-muted-foreground sm:flex">
          <SourceIcon className="h-3 w-3" />
          {source.name}
        </span>
      )}
      <span className="shrink-0 font-medium">
        {formatCashflowCurrency(Number(transaction.amount))}
      </span>
    </li>
  );
};
