import { useState, useCallback, useMemo } from 'react';
import { Input } from '@/domains/ui-system/components/input';
import { Label } from '@/domains/ui-system/components/label';
import { Checkbox } from '@/domains/ui-system/components/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/domains/ui-system/components/select';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/domains/ui-system/components/collapsible';
import { ChevronDown, ChevronsUpDown, Filter, X } from 'lucide-react';
import { Button } from '@/domains/ui-system/components/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/domains/ui-system/components/popover';
import { cn } from '@/domains/ui-system/utils';
import { useAccount } from '@/domains/accounts/hooks/use-account';
import { useCreditCards } from '@/domains/credit-cards/hooks/use-credit-cards';
import { useDebouncedControlledValue } from '@/domains/global/hooks/use-debounced-controlled-value';
import type { I_AccountTransactionsParams } from '@/domains/transactions/types/types-and-interfaces';
import { useClassification } from '@/domains/categories/hooks';
import { groupPath } from '@/domains/categories/utils/tree';

interface AccountTransactionFiltersProps {
  params: I_AccountTransactionsParams;
  onParamsChange: (params: I_AccountTransactionsParams) => void;
  showMovementTypeFilter?: boolean;
  // Only the account transactions endpoint filters by source
  accountId?: string;
}

export const AccountTransactionFilters = ({
  params,
  onParamsChange,
  showMovementTypeFilter = true,
  accountId,
}: AccountTransactionFiltersProps) => {
  const [isOpen, setIsOpen] = useState(false);

  const updateParam = useCallback(
    <K extends keyof I_AccountTransactionsParams>(
      key: K,
      value: I_AccountTransactionsParams[K]
    ) => {
      // Add defensive checks to prevent rapid updates
      const currentValue = params[key];
      if (currentValue === value) return;

      const nextValue = value === '' ? undefined : value;

      onParamsChange({
        ...params,
        [key]: nextValue,
        page: 1, // Reset to first page when filters change
      });
    },
    [params, onParamsChange]
  );

  const clearFilters = useCallback(() => {
    onParamsChange({
      page: 1,
      per_page: params.per_page,
      sort_by: 'date',
      sort_order: 'desc',
    });
  }, [onParamsChange, params.per_page]);

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        params.description_contains ||
          (params.source_ids?.length ?? 0) > 0 ||
          params.amount_min !== undefined ||
          params.amount_max !== undefined ||
          params.is_paid !== undefined ||
          (params.category_ids?.length ?? 0) > 0 ||
          params.uncategorized ||
          (params.person_ids?.length ?? 0) > 0 ||
          params.sort_by !== 'date' ||
          params.sort_order !== 'desc' ||
          (showMovementTypeFilter && params.movement_type)
      ),
    [params, showMovementTypeFilter]
  );

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="py-3">
      <div className="flex items-center justify-between">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Filter className="h-4 w-4" />
            Filters
            <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </button>
        </CollapsibleTrigger>
        {hasActiveFilters && <ClearFiltersButton onClick={clearFilters} />}
      </div>

      <CollapsibleContent className="mt-3 space-y-4">
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-muted/35 p-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <SearchFilter
              value={params.description_contains || ''}
              onChange={value => updateParam('description_contains', value)}
            />

            {accountId && (
              <SourceFilter
                accountId={accountId}
                value={params.source_ids ?? []}
                onChange={value => updateParam('source_ids', value.length > 0 ? value : undefined)}
              />
            )}

            <ClassificationFilter
              params={params}
              onChange={changes => onParamsChange({ ...params, ...changes, page: 1 })}
            />

            {showMovementTypeFilter && (
              <TypeFilter
                value={params.movement_type}
                onChange={value => updateParam('movement_type', value)}
              />
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <AmountRangeFilter
              minAmount={params.amount_min}
              maxAmount={params.amount_max}
              onMinAmountChange={value => updateParam('amount_min', value)}
              onMaxAmountChange={value => updateParam('amount_max', value)}
            />

            <StatusFilter
              isPaid={params.is_paid}
              onIsPaidChange={value => updateParam('is_paid', value)}
            />

            <SortingFilter
              sortBy={params.sort_by}
              sortOrder={params.sort_order}
              onSortByChange={value => updateParam('sort_by', value)}
              onSortOrderChange={value => updateParam('sort_order', value)}
            />

            <ItemsPerPageFilter
              value={params.per_page}
              onChange={value => updateParam('per_page', value)}
            />
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};

const ALL = 'all';
const UNCATEGORIZED = 'uncategorized';

/** One category (or Uncategorized) and one person. Me also matches transactions with no person. */
const ClassificationFilter = ({
  params,
  onChange,
}: {
  params: I_AccountTransactionsParams;
  onChange: (changes: Partial<I_AccountTransactionsParams>) => void;
}) => {
  const { data } = useClassification();
  const categories = [...(data?.categories ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  const groups = data?.groups ?? [];
  const people = data?.people ?? [];

  const categoryValue = params.uncategorized ? UNCATEGORIZED : (params.category_ids?.[0] ?? ALL);
  const personValue = params.person_ids?.[0] ?? ALL;

  return (
    <div className="grid min-w-0 grid-cols-2 gap-2">
      <div className="flex min-w-0 flex-col gap-2">
        <Label className="text-sm font-medium">Category</Label>
        <Select
          value={categoryValue}
          onValueChange={value =>
            onChange({
              uncategorized: value === UNCATEGORIZED ? true : undefined,
              category_ids: value === ALL || value === UNCATEGORIZED ? undefined : [value],
            })
          }
        >
          <SelectTrigger aria-label="Filter by category">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All</SelectItem>
            <SelectItem value={UNCATEGORIZED}>Uncategorized</SelectItem>
            {categories.map(category => (
              <SelectItem key={category.id} value={category.id}>
                {category.name}
                {category.group_id && (
                  <span className="ml-1.5 text-xs text-muted-foreground">
                    {groupPath(category.group_id, groups)}
                  </span>
                )}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <Label className="text-sm font-medium">For</Label>
        <Select
          value={personValue}
          onValueChange={value => onChange({ person_ids: value === ALL ? undefined : [value] })}
        >
          <SelectTrigger aria-label="Filter by person">
            <SelectValue placeholder="Person" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Everyone</SelectItem>
            {people.map(person => (
              <SelectItem key={person.id} value={person.id}>
                {person.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};

const SearchFilter = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) => {
  const { draftValue: searchDraft, setDraftValue: setSearchDraft } =
    useDebouncedControlledValue<string>({
      value,
      onChange,
    });

  return (
    <div data-ui="search-filter" className="flex min-w-0 flex-col justify-between gap-2">
      <Label className="text-sm font-medium">Search</Label>
      <div className="space-y-2">
        <Input
          placeholder="Description contains..."
          value={searchDraft}
          onChange={e => setSearchDraft(e.target.value)}
        />
      </div>
    </div>
  );
};

// The account's own rows, then each active linked card (the API leaves inactive cards out)
const SourceFilter = ({
  accountId,
  value,
  onChange,
}: {
  accountId: string;
  value: string[];
  onChange: (value: string[]) => void;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const { data: account } = useAccount(accountId);
  const { data: creditCards } = useCreditCards(accountId);

  const sources = [
    ...(account ? [{ id: account.id, name: account.name }] : []),
    ...(creditCards?.data ?? []).filter(byActiveCard).map(toSource),
  ];
  const selectedNames = sources.filter(source => value.includes(source.id)).map(toName);

  const toggleSource = (sourceId: string, checked: boolean) =>
    onChange(checked ? [...value, sourceId] : value.filter(id => id !== sourceId));

  return (
    <div data-ui="source-filter" className="flex min-w-0 flex-col justify-between gap-2">
      <Label className="text-sm font-medium">Account or card</Label>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={isOpen}
            className="h-auto min-h-10 w-full justify-between bg-card px-3 py-2 font-normal"
          >
            <span className={cn('truncate', selectedNames.length === 0 && 'text-muted-foreground')}>
              {selectedNames.length > 0 ? selectedNames.join(', ') : 'All accounts and cards'}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[min(92vw,18rem)] p-2" align="start">
          <ul className="space-y-1">
            {sources.map(source => (
              <li key={source.id}>
                <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                  <Checkbox
                    checked={value.includes(source.id)}
                    onCheckedChange={checked => toggleSource(source.id, checked === true)}
                  />
                  {source.name}
                </label>
              </li>
            ))}
          </ul>
        </PopoverContent>
      </Popover>
    </div>
  );
};

const byActiveCard = (creditCard: { is_active: boolean }) => creditCard.is_active;

const toSource = ({ id, name }: { id: string; name: string }) => ({ id, name });

const toName = ({ name }: { name: string }) => name;

const TypeFilter = ({
  value,
  onChange,
}: {
  value: I_AccountTransactionsParams['movement_type'];
  onChange: (value: I_AccountTransactionsParams['movement_type']) => void;
}) => {
  return (
    <div data-ui="type-filter" className="flex flex-col justify-between gap-2">
      <Label className="text-sm font-medium">Type</Label>
      <div className="flex flex-col gap-2">
        <div className="flex items-center space-x-2">
          <Checkbox
            id="filter-income"
            checked={value === 'income'}
            onCheckedChange={checked => onChange(checked ? 'income' : undefined)}
          />
          <label
            htmlFor="filter-income"
            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
          >
            Income
          </label>
        </div>
        <div className="flex items-center space-x-2">
          <Checkbox
            id="filter-expense"
            checked={value === 'expense'}
            onCheckedChange={checked => onChange(checked ? 'expense' : undefined)}
          />
          <label
            htmlFor="filter-expense"
            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
          >
            Expense
          </label>
        </div>
      </div>
    </div>
  );
};

const AmountRangeFilter = ({
  minAmount,
  maxAmount,
  onMinAmountChange,
  onMaxAmountChange,
}: {
  minAmount: I_AccountTransactionsParams['amount_min'];
  maxAmount: I_AccountTransactionsParams['amount_max'];
  onMinAmountChange: (value: I_AccountTransactionsParams['amount_min']) => void;
  onMaxAmountChange: (value: I_AccountTransactionsParams['amount_max']) => void;
}) => {
  const { draftValue: minAmountDraft, setDraftValue: setMinAmountDraft } =
    useDebouncedControlledValue<string, I_AccountTransactionsParams['amount_min']>({
      value: minAmount,
      onChange: onMinAmountChange,
      format: value => value?.toString() ?? '',
      parse: value => {
        const parsedValue = parseFloat(value);

        return value === '' || Number.isNaN(parsedValue) ? undefined : parsedValue;
      },
    });
  const { draftValue: maxAmountDraft, setDraftValue: setMaxAmountDraft } =
    useDebouncedControlledValue<string, I_AccountTransactionsParams['amount_max']>({
      value: maxAmount,
      onChange: onMaxAmountChange,
      format: value => value?.toString() ?? '',
      parse: value => {
        const parsedValue = parseFloat(value);

        return value === '' || Number.isNaN(parsedValue) ? undefined : parsedValue;
      },
    });

  return (
    <div className="flex min-w-0 flex-col justify-between gap-2">
      <Label className="text-sm font-medium">Amount Range</Label>
      <div className="grid grid-cols-2 gap-2">
        <Input
          type="number"
          placeholder="Min amount"
          value={minAmountDraft}
          onChange={e => setMinAmountDraft(e.target.value)}
        />
        <Input
          type="number"
          placeholder="Max amount"
          value={maxAmountDraft}
          onChange={e => setMaxAmountDraft(e.target.value)}
        />
      </div>
    </div>
  );
};

const StatusFilter = ({
  isPaid,
  onIsPaidChange,
}: {
  isPaid: I_AccountTransactionsParams['is_paid'];
  onIsPaidChange: (value: I_AccountTransactionsParams['is_paid']) => void;
}) => {
  return (
    <div className="flex min-w-0 flex-col justify-between gap-2">
      <Label className="text-sm font-medium">Status</Label>
      <div className="flex gap-2">
        <Select
          value={isPaid?.toString() || 'all'}
          onValueChange={value => onIsPaidChange(value === 'all' ? undefined : value === 'true')}
        >
          <SelectTrigger>
            <SelectValue placeholder="Payment status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="true">Paid</SelectItem>
            <SelectItem value="false">Unpaid</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};

const SortingFilter = ({
  sortBy,
  sortOrder,
  onSortByChange,
  onSortOrderChange,
}: {
  sortBy: I_AccountTransactionsParams['sort_by'];
  sortOrder: I_AccountTransactionsParams['sort_order'];
  onSortByChange: (value: I_AccountTransactionsParams['sort_by']) => void;
  onSortOrderChange: (value: I_AccountTransactionsParams['sort_order']) => void;
}) => {
  return (
    <div className="flex min-w-0 flex-col justify-between gap-2">
      <Label className="text-xs font-medium">Sorting</Label>
      <div className="flex gap-2">
        <Select
          value={sortBy || 'date'}
          onValueChange={value => onSortByChange(value as I_AccountTransactionsParams['sort_by'])}
        >
          <SelectTrigger>
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="date">Date</SelectItem>
            <SelectItem value="amount">Amount</SelectItem>
            <SelectItem value="created_at">Created</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={sortOrder || 'desc'}
          onValueChange={value =>
            onSortOrderChange(value as I_AccountTransactionsParams['sort_order'])
          }
        >
          <SelectTrigger>
            <SelectValue placeholder="Order" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="desc">Newest first</SelectItem>
            <SelectItem value="asc">Oldest first</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};

const ItemsPerPageFilter = ({
  value,
  onChange,
}: {
  value: I_AccountTransactionsParams['per_page'];
  onChange: (value: I_AccountTransactionsParams['per_page']) => void;
}) => {
  return (
    <div className="flex min-w-0 flex-col justify-between gap-2">
      <Label className="text-xs font-medium">Items per page</Label>
      <Select
        value={value?.toString() || '20'}
        onValueChange={nextValue => onChange(parseInt(nextValue))}
      >
        <SelectTrigger>
          <SelectValue placeholder="Items per page" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="10">10</SelectItem>
          <SelectItem value="20">20</SelectItem>
          <SelectItem value="50">50</SelectItem>
          <SelectItem value="100">100</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
};

const ClearFiltersButton = ({ onClick }: { onClick: () => void }) => {
  return (
    <button
      type="button"
      className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-brand transition-colors hover:bg-accent"
      onClick={onClick}
    >
      <X className="h-4 w-4" />
      <span className="text-xs">Clear</span>
    </button>
  );
};
