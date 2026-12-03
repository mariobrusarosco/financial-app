import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { format, parseISO } from 'date-fns';
import { ChevronRight, Layers, Loader2, Pencil } from 'lucide-react';
import { Button } from '@/domains/ui-system/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/domains/ui-system/components/dialog';
import { cn } from '@/domains/ui-system/utils';
import { TagChip } from '@/domains/tags/components/tag-chip';
import { useTags } from '@/domains/tags/hooks/use-tags';
import type { I_Tag } from '@/domains/tags/types/types-and-interfaces';
import {
  ChangeLabel,
  CashflowViewLineExpenses,
  CashflowViewRow,
} from '@/domains/cashflow/components/views/cashflow-view-group';
import type { T_TransactionsFilter } from '@/domains/cashflow/components/views/cashflow-view-group';
import { useCashflow } from '@/domains/cashflow/hooks/use-cashflow';
import {
  useCashflowViewOverlaps,
  useCashflowViewSummary,
} from '@/domains/cashflow/hooks/use-cashflow-views';
import type {
  I_CashflowViewGroupResponse,
  I_CashflowViewOverlapResponse,
  I_CashflowViewReportParams,
  I_CashflowViewResponse,
  T_CashflowViewLine,
} from '@/domains/cashflow/types/index';
import { formatCashflowCurrency } from '@/domains/cashflow/utils/cashflow-formatting';
import {
  getPercentChange,
  getPreviousPeriod,
  isFullMonth,
  parseUrlDate,
} from '@/domains/cashflow/utils/cashflow-periods';
import {
  describeChainTags,
  getChainTransactionsFilter,
  indexGroupKeys,
  indexLandingSpotNames,
  indexSummaryTotals,
  listViewGroups,
  resolveBreakdownPath,
  toLineTotals,
} from '@/domains/cashflow/utils/cashflow-views';
import type {
  I_GroupLineTotals,
  I_LineTotals,
  T_BreakdownLineStep,
  T_BreakdownStep,
} from '@/domains/cashflow/utils/cashflow-views';

const NO_TOTALS: I_GroupLineTotals = { total: 0, count: 0, other: null, tags: [] };
const UNGROUPED_NAME = 'Not in any group';
// Below this width the details sit under the list instead of next to it (Tailwind's `lg`)
const SIDE_BY_SIDE_QUERY = '(min-width: 1024px)';

interface CashflowViewBreakdownProps {
  view: I_CashflowViewResponse;
  from?: string;
  to?: string;
  // Opens the view's edit mode
  onEdit: () => void;
}

// A line on screen, and the step that opens it
interface I_BreakdownRow {
  id: string;
  step: T_BreakdownStep;
  name?: string;
  tags: I_Tag[];
  totals: I_LineTotals;
  isRemainder: boolean;
}

/**
 * A view's expenses for the period, in two columns: its groups on the left, biggest first, and
 * everything about the one picked on the right: how it compares with the previous period, what's
 * inside it (a step deeper with each click), which other groups share its expenses, and the
 * expenses themselves. It opens on the biggest group.
 */
export const CashflowViewBreakdown = ({ view, from, to, onEdit }: CashflowViewBreakdownProps) => {
  // The line picked on the left (null: the biggest one), and the steps taken inside it
  const [selectedStep, setSelectedStep] = useState<T_BreakdownStep | null>(null);
  const [innerPath, setInnerPath] = useState<T_BreakdownStep[]>([]);
  const [isOverlapsOpen, setIsOverlapsOpen] = useState(false);
  const detailsRef = useRef<HTMLElement>(null);

  const params: I_CashflowViewReportParams = {
    date_from: from,
    date_to: to,
    movement_type: 'expense',
  };
  const previousPeriod = getPreviousPeriod(from, to);
  const summaryQuery = useCashflowViewSummary(view.id, params);
  // Only compares once the selected range is known
  const previousSummaryQuery = useCashflowViewSummary(previousPeriod ? view.id : undefined, {
    ...params,
    date_from: previousPeriod?.from,
    date_to: previousPeriod?.to,
  });
  // The period's expenses, counted the same way as the view's (see the API's cashflow scope)
  const { data: periodCashflow } = useCashflow({ date_from: from, date_to: to });
  const overlapsQuery = useCashflowViewOverlaps(view.id, params);
  // Includes inactive tags, so groups that still use one show its chip
  const {
    tags: { query: tagsQuery },
  } = useTags({ includeInactive: true });

  const tagsById = new Map((tagsQuery.data ?? []).map(tag => [tag.id, tag]));
  const tagsOf = (tagIds: string[]) =>
    tagIds.map(tagId => tagsById.get(tagId)).filter((tag): tag is I_Tag => Boolean(tag));
  const tagNameOf = (tagId: string) => tagsById.get(tagId)?.name ?? 'unknown tag';

  const totalsById = indexSummaryTotals(summaryQuery.data?.groups ?? []);
  const previousTotalsById = previousSummaryQuery.data
    ? indexSummaryTotals(previousSummaryQuery.data.groups)
    : null;
  const ungrouped = summaryQuery.data ? toLineTotals(summaryQuery.data.ungrouped) : NO_TOTALS;
  const previousUngrouped = previousSummaryQuery.data
    ? toLineTotals(previousSummaryQuery.data.ungrouped)
    : undefined;
  const periodTotal = periodCashflow ? Math.abs(periodCashflow.total_expenses) : undefined;
  const groupKeys = indexGroupKeys(view.groups);
  const overlaps = overlapsQuery.data ?? [];

  const groupRow = (group: I_CashflowViewGroupResponse): I_BreakdownRow => ({
    id: group.id,
    step: { kind: 'group', key: groupKeys.get(group.id) ?? group.id },
    name: group.name,
    tags: tagsOf(group.tag_ids),
    totals: totalsById.get(group.id) ?? NO_TOTALS,
    isRemainder: false,
  });

  // The lines inside a group (or the view's, without one); null when it holds no lines
  const rowsInside = (group?: I_CashflowViewGroupResponse): I_BreakdownRow[] | null => {
    if (!group) {
      return [
        ...view.groups.map(groupRow).sort(byTotalDesc),
        {
          id: 'ungrouped',
          step: { kind: 'ungrouped' },
          name: UNGROUPED_NAME,
          tags: [],
          totals: ungrouped,
          isRemainder: true,
        },
      ];
    }

    const groupTotals = totalsById.get(group.id) ?? NO_TOTALS;
    if (group.groups.length > 0) {
      const childRows = group.groups.map(groupRow).sort(byTotalDesc);
      if (!groupTotals.other || groupTotals.other.count === 0) return childRows;
      return [
        ...childRows,
        {
          id: 'other',
          step: { kind: 'other' },
          name: `Other in ${group.name}`,
          tags: [],
          totals: groupTotals.other,
          isRemainder: true,
        },
      ];
    }
    if (groupTotals.tags.length > 0) {
      return groupTotals.tags
        .map(tagLine => ({
          id: tagLine.tagId,
          step: { kind: 'tag' as const, tagId: tagLine.tagId },
          tags: tagsOf([tagLine.tagId]),
          totals: tagLine,
          isRemainder: false,
        }))
        .sort(byTotalDesc);
    }
    return null;
  };

  const topRows = rowsInside() ?? [];
  const biggestStep = (topRows.find(row => row.totals.count > 0) ?? topRows[0]).step;

  // What the details show: the picked line and the steps inside it that still exist (saving the
  // view can remove or rename groups), else the biggest line
  const requestedPath = selectedStep ? [selectedStep, ...innerPath] : [];
  const requestedLocation = resolveBreakdownPath(view.groups, requestedPath);
  const path =
    requestedLocation.validSteps > 0
      ? requestedPath.slice(0, requestedLocation.validSteps)
      : [biggestStep];
  const { chain, line } =
    requestedLocation.validSteps > 0 ? requestedLocation : resolveBreakdownPath(view.groups, path);
  const group = chain[chain.length - 1];

  const goTo = (nextPath: T_BreakdownStep[]) => {
    setSelectedStep(nextPath[0] ?? null);
    setInnerPath(nextPath.slice(1));
  };
  const pickTopLine = (step: T_BreakdownStep) => {
    goTo([step]);
    // Under the list, the details would change out of sight
    if (window.matchMedia && !window.matchMedia(SIDE_BY_SIDE_QUERY).matches) {
      detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (summaryQuery.isLoading) {
    return (
      <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Calculating totals…
      </div>
    );
  }

  if (summaryQuery.isError) {
    return (
      <p className="py-4 text-sm text-destructive">Couldn&apos;t load this view. Try again.</p>
    );
  }

  // The picked line's own numbers
  const levelTotals = line
    ? lineTotals(line, group, totalsById, ungrouped)
    : (totalsById.get(group?.id ?? '') ?? NO_TOTALS);
  const previousLevelTotal =
    !previousTotalsById || !previousUngrouped
      ? undefined
      : line
        ? lineTotals(line, group, previousTotalsById, previousUngrouped).total
        : (previousTotalsById.get(group?.id ?? '')?.total ?? 0);
  const insideRows = line ? null : rowsInside(group);
  const title = line ? lineName(line, group, tagNameOf) : (group?.name ?? '');
  const sharedExpenses = findSharedExpenses(overlaps, group, line);
  const landingSpotNames = indexLandingSpotNames(view.groups);

  return (
    <div className="space-y-3">
      {overlaps.length > 0 && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Layers aria-hidden className="h-3.5 w-3.5 shrink-0" />
          {pluralizeExpenses(overlaps.length)} {overlaps.length === 1 ? 'is' : 'are'} in more than
          one group, so the totals overlap.
          <button
            type="button"
            onClick={() => setIsOverlapsOpen(true)}
            className="font-medium text-brand hover:underline"
          >
            See {overlaps.length === 1 ? 'it' : 'them'}
          </button>
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="space-y-1">
          {view.groups.length === 0 && (
            <div className="mb-2 rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              This view has no groups yet.{' '}
              <button
                type="button"
                onClick={onEdit}
                className="font-medium text-brand hover:underline"
              >
                Add a group
              </button>
            </div>
          )}
          <RowList
            label={`Groups in ${view.name}`}
            // Names only: the picked group's tags show in its details
            rows={topRows.map(row => ({ ...row, tags: [] }))}
            selectedStep={path[0]}
            onOpen={row => pickTopLine(row.step)}
          />
        </div>

        <section
          ref={detailsRef}
          aria-label={`About ${title}`}
          className="min-w-0 scroll-mt-4 space-y-5 rounded-2xl border border-border/80 bg-muted/20 p-4"
        >
          <header className="space-y-2">
            {path.length > 1 && (
              <Breadcrumb
                items={[...chain.map(link => link.name), ...(line ? [title] : [])]}
                onSelect={index => goTo(path.slice(0, index + 1))}
              />
            )}
            <div className="flex flex-wrap items-center gap-1.5">
              <h4 className="text-lg font-semibold text-primary">{title}</h4>
              {(line?.kind === 'tag'
                ? tagsOf([line.tagId])
                : line
                  ? []
                  : tagsOf(group?.tag_ids ?? [])
              ).map(tag => (
                <TagChip key={tag.id} tag={tag} />
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{describeLevel(chain, line, tagNameOf)}</p>
          </header>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-3xl font-semibold tabular-nums">
                {formatCashflowCurrency(levelTotals.total)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {pluralizeExpenses(levelTotals.count)}
                {levelTotals.count > 0 &&
                  ` · ${formatCashflowCurrency(levelTotals.total / levelTotals.count)} on average`}
              </p>
              {formatShare(levelTotals.total, periodTotal) && (
                <p className="text-xs text-muted-foreground">
                  {formatShare(levelTotals.total, periodTotal)} of all expenses
                </p>
              )}
            </div>
            {previousPeriod && previousLevelTotal !== undefined && (
              <PeriodComparison
                current={levelTotals.total}
                previous={previousLevelTotal}
                currentLabel={toCurrentPeriodLabel(from, to)}
                previousLabel={previousPeriod.label.replace(/^vs /, '')}
                comparisonLabel={previousPeriod.label}
              />
            )}
          </div>

          {insideRows && insideRows.length > 0 && (
            <DetailsSection title={group?.groups.length ? 'Inside it' : 'By tag'}>
              <RowList
                label={`Lines in ${title}`}
                rows={insideRows}
                onOpen={row => goTo([...path, row.step])}
              />
            </DetailsSection>
          )}

          {sharedExpenses.length > 0 && (
            <p className="flex items-start gap-1.5 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
              <Layers aria-hidden className="mt-px h-3.5 w-3.5 shrink-0" />
              <span>
                {describeSharedExpenses(
                  sharedExpenses.length,
                  levelTotals.count,
                  listOtherGroups(sharedExpenses, group, landingSpotNames)
                )}
              </span>
            </p>
          )}

          {line?.kind === 'ungrouped' && levelTotals.count > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
              <span>To place these in this view, add a group with their tags.</span>
              <Button type="button" variant="outline" size="sm" className="h-7" onClick={onEdit}>
                <Pencil className="h-3.5 w-3.5" />
                Edit view
              </Button>
            </div>
          )}

          {levelTotals.count > 0 && (
            <DetailsSection title="Expenses, newest first">
              <CashflowViewLineExpenses
                // A fresh list (back on page 1) per line
                key={JSON.stringify(path)}
                viewId={view.id}
                line={toViewLine(line, group)}
                params={params}
                transactionsFilter={toTransactionsFilter(chain, line)}
              />
            </DetailsSection>
          )}
        </section>
      </div>

      <OverlapsDialog
        open={isOverlapsOpen}
        onOpenChange={setIsOverlapsOpen}
        view={view}
        overlaps={overlaps}
      />
    </div>
  );
};

const byTotalDesc = (left: I_BreakdownRow, right: I_BreakdownRow) =>
  right.totals.total - left.totals.total;

const pluralizeExpenses = (count: number) => `${count} ${count === 1 ? 'expense' : 'expenses'}`;

// "60%", "<1%", or undefined while the whole isn't known
const formatShare = (total: number, whole?: number) => {
  if (!whole) return undefined;
  const share = (total / whole) * 100;
  return share > 0 && share < 1 ? '<1%' : `${Math.round(share)}%`;
};

const isSameStep = (left?: T_BreakdownStep, right?: T_BreakdownStep) =>
  JSON.stringify(left) === JSON.stringify(right);

// "Nov" for a full month, otherwise a generic name
const toCurrentPeriodLabel = (from?: string, to?: string) => {
  const start = parseUrlDate(from);
  const end = parseUrlDate(to);
  return start && end && isFullMonth(start, end) ? format(start, 'MMM') : 'This period';
};

// The API line behind the picked line's expenses
const toViewLine = (
  line: T_BreakdownLineStep | null,
  group?: I_CashflowViewGroupResponse
): T_CashflowViewLine => {
  if (!group || line?.kind === 'ungrouped') return { kind: 'ungrouped' };
  if (!line) return { kind: 'group', groupId: group.id };
  return line.kind === 'tag'
    ? { kind: 'tag', groupId: group.id, tagId: line.tagId }
    : { kind: 'other', groupId: group.id };
};

// The Transactions filter listing the same expenses, when one can
const toTransactionsFilter = (
  chain: I_CashflowViewGroupResponse[],
  line: T_BreakdownLineStep | null
): T_TransactionsFilter => {
  const group = chain[chain.length - 1];
  if (!line) return getChainTransactionsFilter(chain);
  if (line.kind !== 'tag' || !group) return null;
  return getChainTransactionsFilter([...chain.slice(0, -1), { ...group, tag_ids: [line.tagId] }]);
};

const lineName = (
  line: T_BreakdownLineStep,
  group: I_CashflowViewGroupResponse | undefined,
  tagNameOf: (tagId: string) => string
) => {
  if (line.kind === 'tag') return tagNameOf(line.tagId);
  if (line.kind === 'other') return `Other in ${group?.name ?? 'group'}`;
  return UNGROUPED_NAME;
};

const lineTotals = (
  line: T_BreakdownLineStep,
  group: I_CashflowViewGroupResponse | undefined,
  totalsById: Map<string, I_GroupLineTotals>,
  ungrouped: I_LineTotals
): I_LineTotals => {
  if (line.kind === 'ungrouped' || !group) return ungrouped;
  const groupTotals = totalsById.get(group.id);
  if (line.kind === 'other') return groupTotals?.other ?? NO_TOTALS;
  return groupTotals?.tags.find(tagLine => tagLine.tagId === line.tagId) ?? NO_TOTALS;
};

// What the picked line holds, in words
const describeLevel = (
  chain: I_CashflowViewGroupResponse[],
  line: T_BreakdownLineStep | null,
  tagNameOf: (tagId: string) => string
) => {
  const group = chain[chain.length - 1];
  if (line?.kind === 'ungrouped') return 'Expenses in none of this view’s groups';
  if (line?.kind === 'other') {
    return `Expenses in ${group?.name} that fit none of the groups inside it`;
  }
  const described =
    line?.kind === 'tag' && group
      ? [...chain.slice(0, -1), { ...group, match: 'any' as const, tag_ids: [line.tagId] }]
      : chain;
  const tags = describeChainTags(described, tagNameOf);
  return tags
    ? `Expenses tagged ${tags}`
    : 'The expenses of the groups inside it, each counted once';
};

// Overlapping expenses are reported by where they land: the deepest group that takes them, or
// a parent's "Other" (reported as the parent)
const landingIdsOf = (
  group: I_CashflowViewGroupResponse | undefined,
  line: T_BreakdownLineStep | null
) => {
  if (!group || line?.kind === 'ungrouped') return new Set<string>();
  if (line) return new Set([group.id]);
  return new Set(listViewGroups([group]).map(({ group: inside }) => inside.id));
};

// The picked line's expenses that other groups count too
const findSharedExpenses = (
  overlaps: I_CashflowViewOverlapResponse[],
  group: I_CashflowViewGroupResponse | undefined,
  line: T_BreakdownLineStep | null
) => {
  const ids = landingIdsOf(group, line);
  return overlaps.filter(
    overlap =>
      overlap.group_ids.some(groupId => ids.has(groupId)) &&
      overlap.group_ids.some(groupId => !ids.has(groupId))
  );
};

// "1 of these expenses is also in Food, so both totals count it."
const describeSharedExpenses = (sharedCount: number, count: number, otherGroups: string) => {
  const isOne = sharedCount === 1;
  const subject =
    sharedCount === count
      ? isOne
        ? 'This expense is'
        : 'All of these expenses are'
      : `${sharedCount} of these expenses ${isOne ? 'is' : 'are'}`;
  return `${subject} also in ${otherGroups}, so both totals count ${isOne ? 'it' : 'them'}.`;
};

// "Food and Health › Pharmacy"
const listOtherGroups = (
  sharedExpenses: I_CashflowViewOverlapResponse[],
  group: I_CashflowViewGroupResponse | undefined,
  landingSpotNames: Map<string, string>
) => {
  const ids = landingIdsOf(group, null);
  const names = [
    ...new Set(
      sharedExpenses.flatMap(overlap =>
        overlap.group_ids
          .filter(groupId => !ids.has(groupId))
          .map(groupId => landingSpotNames.get(groupId) ?? 'another group')
      )
    ),
  ];
  return names.length === 1
    ? names[0]
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
};

const RowList = ({
  label,
  rows,
  selectedStep,
  onOpen,
}: {
  label: string;
  rows: I_BreakdownRow[];
  selectedStep?: T_BreakdownStep;
  onOpen: (row: I_BreakdownRow) => void;
}) => {
  // Bars compare the lines with the largest one
  const largestTotal = Math.max(0, ...rows.map(row => row.totals.total));

  return (
    <ul aria-label={label} className="space-y-0.5">
      {rows.map(row => (
        <CashflowViewRow
          key={row.id}
          className={cn(row.isRemainder && 'mt-1 border-t border-border/70 pt-1')}
          name={row.name}
          tags={row.tags}
          total={row.totals.total}
          barWidth={largestTotal > 0 ? (row.totals.total / largestTotal) * 100 : 0}
          isRemainder={row.isRemainder}
          isSelected={selectedStep !== undefined && isSameStep(row.step, selectedStep)}
          onOpen={row.totals.count > 0 ? () => onOpen(row) : undefined}
        />
      ))}
    </ul>
  );
};

// This period next to the previous one, as two bars on the same scale
const PeriodComparison = ({
  current,
  previous,
  currentLabel,
  previousLabel,
  comparisonLabel,
}: {
  current: number;
  previous: number;
  currentLabel: string;
  previousLabel: string;
  comparisonLabel: string;
}) => {
  const largest = Math.max(current, previous);
  const difference = current - previous;
  const bars = [
    { label: currentLabel, amount: current, className: 'bg-destructive/60' },
    { label: previousLabel, amount: previous, className: 'bg-muted-foreground/30' },
  ];

  return (
    <div className="space-y-1.5">
      {bars.map(bar => (
        <div
          key={bar.label}
          className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-2 text-xs"
        >
          <span className="truncate text-muted-foreground">{bar.label}</span>
          <span className="h-2 overflow-hidden rounded-full bg-muted">
            <span
              className={cn('block h-full rounded-full', bar.className)}
              style={{ width: `${largest > 0 ? (bar.amount / largest) * 100 : 0}%` }}
            />
          </span>
          <span className="tabular-nums">{formatCashflowCurrency(bar.amount)}</span>
        </div>
      ))}
      <p className="flex items-center gap-1 text-xs text-muted-foreground">
        <ChangeLabel
          change={getPercentChange(current, previous)}
          comparisonLabel={comparisonLabel}
        />
        {difference === 0
          ? `Same as ${previousLabel}`
          : `${formatCashflowCurrency(Math.abs(difference))} ${difference > 0 ? 'more' : 'less'} than ${previousLabel}`}
      </p>
    </div>
  );
};

const DetailsSection = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-1.5">
    <h5 className="text-xs font-medium text-muted-foreground">{title}</h5>
    {children}
  </section>
);

const Breadcrumb = ({
  items,
  onSelect,
}: {
  items: string[];
  // Index of the item to go back to
  onSelect: (index: number) => void;
}) => (
  <nav aria-label="Breakdown level">
    <ol className="flex flex-wrap items-center gap-1 text-xs">
      {items.map((item, index) => {
        const isCurrent = index === items.length - 1;
        return (
          <li key={`${index}-${item}`} className="flex min-w-0 items-center gap-1">
            {index > 0 && (
              <ChevronRight aria-hidden className="h-3 w-3 shrink-0 text-muted-foreground" />
            )}
            {isCurrent ? (
              <span aria-current="page" className="truncate text-muted-foreground">
                {item}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onSelect(index)}
                className="truncate font-medium text-brand hover:underline"
              >
                {item}
              </button>
            )}
          </li>
        );
      })}
    </ol>
  </nav>
);

const OverlapsDialog = ({
  open,
  onOpenChange,
  view,
  overlaps,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  view: I_CashflowViewResponse;
  overlaps: I_CashflowViewOverlapResponse[];
}) => {
  // Groups show with their parents, e.g. "Health › Mine › Pharmacy" or "Health › Other"
  const landingSpotNames = indexLandingSpotNames(view.groups);
  const groupName = (groupId: string) => landingSpotNames.get(groupId) ?? 'Unknown group';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Expenses in 2+ groups of &ldquo;{view.name}&rdquo;</DialogTitle>
          <DialogDescription>
            Each one counts in every group it&apos;s in, so group totals can add up to more than
            your expenses.
          </DialogDescription>
        </DialogHeader>
        <ul className="max-h-80 divide-y overflow-y-auto rounded-lg border">
          {overlaps.map(overlap => (
            <li key={overlap.transaction_id} className="space-y-1 p-3">
              <div className="flex items-start justify-between gap-3 text-sm">
                <span className="min-w-0 truncate font-medium">{overlap.description}</span>
                <span className="shrink-0 font-semibold">
                  {formatCashflowCurrency(Number(overlap.amount))}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {format(parseISO(overlap.date), 'PP')} ·{' '}
                {overlap.group_ids.map(groupName).join(', ')}
              </p>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
};
