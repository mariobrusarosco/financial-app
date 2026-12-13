import { useState, type ReactNode } from 'react';
import { addMonths, format, parse } from 'date-fns';
import { ChevronLeft, ChevronRight, Loader2, PieChart } from 'lucide-react';
import { PageHeader } from '@/domains/global/components/page-header';
import { formatCurrencyAmount } from '@/domains/global/utils/formatting';
import { Button } from '@/domains/ui-system/components/button';
import { Tabs, TabsList, TabsTrigger } from '@/domains/ui-system/components/tabs';
import { cn } from '@/domains/ui-system/utils';
import { useClassification } from '@/domains/categories/hooks';
import type { I_ClassificationResponse } from '@/domains/categories/types/types-and-interfaces';
import { Route } from '@/routes/(auth)/spending/index';
import { SpendingLines } from '../components/spending-lines';
import { useSpending } from '../hooks';
import type { I_SpendingResponse } from '../types/types-and-interfaces';
import { spendingLines, totalsByPerson } from '../utils/rollup';

const MONTH_FORMAT = 'yyyy-MM';

export const SpendingMainScreen = () => {
  const navigate = Route.useNavigate();
  const search = Route.useSearch();
  const month = search.month ?? format(new Date(), MONTH_FORMAT);
  const view = search.view ?? 'group';

  const spending = useSpending(month);
  const classification = useClassification();

  const shiftMonth = (by: number) =>
    void navigate({
      search: prev => ({
        ...prev,
        month: format(addMonths(parse(month, MONTH_FORMAT, new Date()), by), MONTH_FORMAT),
      }),
    });

  const data = spending.data;
  const lists = classification.data;

  return (
    <div className="space-y-6" data-ui="spending-screen">
      <PageHeader
        title="Spending"
        icon={PieChart}
        description="Where the month's money went, by competência."
        showAddButton={false}
        actions={
          <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-32 text-center text-sm font-medium capitalize">
              {format(parse(month, MONTH_FORMAT, new Date()), 'MMMM yyyy')}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        }
      />

      {spending.isError || classification.isError ? (
        <p className="py-10 text-center text-sm text-destructive">Could not load spending.</p>
      ) : !data || !lists ? (
        <div className="grid place-items-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div
          className={cn('space-y-6 transition-opacity', spending.isPlaceholderData && 'opacity-60')}
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <SummaryTile label="Spent" value={Number(data.total_expenses)} />
            <SummaryTile label="Income" value={Number(data.total_income)} />
            <SummaryTile
              label="Balance"
              value={Number(data.total_income) - Number(data.total_expenses)}
            />
          </div>

          <Tabs
            value={view}
            onValueChange={value =>
              void navigate({ search: prev => ({ ...prev, view: value as 'group' | 'person' }) })
            }
          >
            <TabsList>
              <TabsTrigger value="group">By group</TabsTrigger>
              <TabsTrigger value="person">By person</TabsTrigger>
            </TabsList>
          </Tabs>

          {view === 'person' ? (
            <ByPerson data={data} lists={lists} />
          ) : (
            <BySide data={data} lists={lists} />
          )}
        </div>
      )}
    </div>
  );
};

const SummaryTile = ({ label, value }: { label: string; value: number }) => (
  <div className="rounded-2xl border border-border/80 bg-card p-4 shadow-[var(--shadow-panel)]">
    <p className="text-xs font-medium text-muted-foreground">{label}</p>
    <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">
      {formatCurrencyAmount(value)}
    </p>
  </div>
);

const Panel = ({
  title,
  total,
  children,
}: {
  title: string;
  total?: number;
  children: ReactNode;
}) => (
  <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-[var(--shadow-panel)]">
    <header className="mb-3 flex items-baseline justify-between gap-2">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {total !== undefined && (
        <span className="text-sm font-semibold tabular-nums">{formatCurrencyAmount(total)}</span>
      )}
    </header>
    {children}
  </section>
);

/** Expenses and income, each as its own tree of groups. Optionally one person's share. */
const BySide = ({
  data,
  lists,
  personId,
}: {
  data: I_SpendingResponse;
  lists: I_ClassificationResponse;
  personId?: string;
}) => {
  const expenseLines = spendingLines(
    'expense',
    data.expenses,
    lists.categories,
    lists.groups,
    personId
  );
  const incomeLines = spendingLines(
    'income',
    data.income,
    lists.categories,
    lists.groups,
    personId
  );
  const sideTotal = (lines: typeof expenseLines) =>
    lines.filter(line => line.depth === 0).reduce((sum, line) => sum + line.total, 0);
  const expenseTotal = sideTotal(expenseLines);
  const incomeTotal = sideTotal(incomeLines);

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Panel title="Expenses" total={expenseTotal}>
        <SpendingLines
          lines={expenseLines}
          total={expenseTotal}
          emptyText="No expenses this month."
        />
      </Panel>
      <Panel title="Income" total={incomeTotal}>
        <SpendingLines lines={incomeLines} total={incomeTotal} emptyText="No income this month." />
      </Panel>
    </div>
  );
};

const ByPerson = ({
  data,
  lists,
}: {
  data: I_SpendingResponse;
  lists: I_ClassificationResponse;
}) => {
  const rows = totalsByPerson(lists.people, data.expenses, data.income);
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const selected = rows.find(row => row.person.id === selectedId) ?? rows[0];

  if (!selected) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Nothing this month.</p>;
  }

  return (
    <div className="space-y-6">
      <Panel title="People">
        <ul className="space-y-1">
          {rows.map(row => (
            <li key={row.person.id}>
              <button
                type="button"
                onClick={() => setSelectedId(row.person.id)}
                aria-pressed={row.person.id === selected.person.id}
                className={cn(
                  'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-muted/60',
                  row.person.id === selected.person.id && 'bg-accent text-accent-foreground'
                )}
              >
                <span className="min-w-0 flex-1 truncate font-medium">{row.person.name}</span>
                <span className="text-xs text-muted-foreground">
                  {row.count} {row.count === 1 ? 'transaction' : 'transactions'}
                </span>
                <span className="w-32 text-right tabular-nums">
                  <span className="text-xs text-muted-foreground">spent </span>
                  {formatCurrencyAmount(row.expenses)}
                </span>
                <span className="hidden w-32 text-right tabular-nums sm:inline">
                  <span className="text-xs text-muted-foreground">income </span>
                  {formatCurrencyAmount(row.income)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Panel>
      <BySide data={data} lists={lists} personId={selected.person.id} />
    </div>
  );
};
