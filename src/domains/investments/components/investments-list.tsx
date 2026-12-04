import { Button } from '@/domains/ui-system/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/domains/ui-system/components/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/domains/ui-system/components/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/domains/ui-system/components/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/domains/ui-system/components/dialog';
import { useState, type ReactNode } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { parseISO } from 'date-fns';
import {
  TrendingUp,
  TrendingDown,
  Plus,
  MoreHorizontal,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Eye,
  PlusCircle,
  Pencil,
  Trash2,
} from 'lucide-react';
import { cn } from '@/domains/ui-system/utils';
import { useInvestments, getInvestmentsQueryKey } from '../hooks/use-investments';
import { ALL_INVESTMENT_BALANCES_QUERY_KEY } from '../hooks/use-investment-balance-history';
import { PORTFOLIO_BALANCE_POINTS_QUERY_KEY } from '../hooks/use-portfolio-balance-points';
import { useDeleteAccount } from '@/domains/accounts/hooks/use-delete-account';
import useBrokers from '@/domains/broker/hooks/use-brokers';
import { useGlobalUIState } from '@/domains/global/hooks/use-global-ui-state';
import { ReportingPeriod } from '@/domains/investments/components/reporting-period';
import { PortfolioBalanceChart } from '@/domains/investments/components/portfolio-balance-chart';
import { Route } from '@/routes/(auth)/route';
import type { I_InvestmentPortfolio } from '../types/types-and-interfaces';
import type { I_Broker } from '@/domains/broker/type/types-and-interfaces';

export const InvestmentsList = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { from, to } = Route.useSearch();
  // GlobalDateFilter puts the current month in the URL on the first visit; wait for it
  const { data, isLoading, error } = useInvestments(
    { date_from: from, date_to: to },
    { enabled: !!from && !!to }
  );
  const { data: brokers } = useBrokers();
  const { openAccountCreate } = useGlobalUIState();
  // No sort keeps the order the API returns
  const [sort, setSort] = useState<I_Sort | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<I_InvestmentRow | null>(null);
  const investments = sortInvestments((data?.data ?? []).map(withBrokerName(brokers)), sort);

  // An investment is an account of type investment, so its id is the account id
  const deleteAccount = useDeleteAccount(() => {
    void queryClient.invalidateQueries({ queryKey: getInvestmentsQueryKey() });
    void queryClient.invalidateQueries({ queryKey: ALL_INVESTMENT_BALANCES_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: PORTFOLIO_BALANCE_POINTS_QUERY_KEY });
  });

  const handleSort = (column: T_SortColumn) => {
    setSort(current =>
      current?.column === column && current.direction === 'asc'
        ? { column, direction: 'desc' }
        : { column, direction: 'asc' }
    );
  };

  const openDetail = (investmentId: string) => {
    void navigate({
      to: '/investments',
      search: ((prev: Record<string, unknown>) => ({
        ...prev,
        section: 'individual',
        investment: investmentId,
      })) as never,
    });
  };

  const goToDataInput = (investmentId?: string) => {
    void navigate({
      to: '/investments',
      search: ((prev: Record<string, unknown>) => ({
        ...prev,
        section: 'data-input',
        ...(investmentId ? { investment: investmentId } : {}),
      })) as never,
    });
  };

  const editAccount = (investmentId: string) => {
    void navigate({ to: '/accounts/$slug/settings', params: { slug: investmentId } });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteAccount.mutate(deleteTarget.investment.id);
    setDeleteTarget(null);
  };

  const formatCurrency = (amount: string) => {
    const numericAmount = parseFloat(amount);
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(numericAmount);
  };

  // Growth can go down as well as up, so the color follows the sign
  const growthColor = (amount: string | number) =>
    parseFloat(String(amount)) >= 0 ? 'text-positive' : 'text-destructive';

  const formatPercentage = (percentage: number) => {
    const isPositive = percentage >= 0;
    return (
      <div className="flex items-center gap-1">
        {isPositive ? (
          <TrendingUp className="h-4 w-4 text-positive" />
        ) : (
          <TrendingDown className="h-4 w-4 text-destructive" />
        )}
        <span className={cn('font-medium', isPositive ? 'text-positive' : 'text-destructive')}>
          {isPositive ? '+' : ''}
          {percentage.toFixed(2)}%
        </span>
      </div>
    );
  };

  if (error) {
    return (
      <div className="space-y-6">
        <ReportingPeriod />
        <Card>
          <CardHeader>
            <CardTitle>Investment Portfolio</CardTitle>
            <CardDescription>Manage your investment accounts</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-center py-8">
              <p className="text-destructive">Error loading investments: {error.message}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ReportingPeriod />

      {/* Portfolio Summary */}
      {data && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Investment Portfolio</CardTitle>
                <CardDescription>Total portfolio performance</CardDescription>
              </div>
              <div className="flex gap-2">
                <Button onClick={() => openAccountCreate('investment')}>
                  <Plus className="h-4 w-4 mr-2" />
                  New investment account
                </Button>
                <Button onClick={() => goToDataInput()} variant="outline">
                  <PlusCircle className="h-4 w-4 mr-2" />
                  Update balances
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Total Balance</p>
                <p className="text-2xl font-bold">{formatCurrency(data.meta.total_balance)}</p>
              </div>
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Total Growth</p>
                <p className={cn('text-2xl font-bold', growthColor(data.meta.total_growth))}>
                  {formatCurrency(data.meta.total_growth)}
                </p>
              </div>
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Overall Performance</p>
                <div className="text-2xl font-bold">
                  {formatPercentage(data.meta.overall_growth_percentage)}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Portfolio balance over the reporting period */}
      {data && (
        <Card>
          <CardHeader>
            <CardTitle>Portfolio balance over time</CardTitle>
            <CardDescription>Total balance across the reporting period</CardDescription>
          </CardHeader>
          <CardContent>
            <PortfolioBalanceChart dateFrom={from} dateTo={to} />
          </CardContent>
        </Card>
      )}

      {/* Individual Investments */}
      <div className="space-y-4">
        {isLoading ? (
          <Card>
            <CardContent className="flex items-center justify-center py-8">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
                <p className="text-muted-foreground">Loading investments...</p>
              </div>
            </CardContent>
          </Card>
        ) : data?.data.length === 0 ? (
          <Card>
            <CardContent className="text-center py-8">
              <p className="text-muted-foreground mb-4">No investments found</p>
              <Button onClick={() => openAccountCreate('investment')}>
                <Plus className="h-4 w-4 mr-2" />
                Create your first investment account
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card className="py-2">
            <CardContent className="px-2 sm:px-3">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <SortableHead column="name" sort={sort} onSort={handleSort}>
                      Investment
                    </SortableHead>
                    <SortableHead column="broker" sort={sort} onSort={handleSort}>
                      Broker
                    </SortableHead>
                    <SortableHead column="last_updated" sort={sort} onSort={handleSort}>
                      Last updated
                    </SortableHead>
                    <SortableHead
                      column="current_balance"
                      sort={sort}
                      onSort={handleSort}
                      className="text-right"
                    >
                      Current Balance
                    </SortableHead>
                    <SortableHead
                      column="total_growth"
                      sort={sort}
                      onSort={handleSort}
                      className="text-right"
                    >
                      Growth
                    </SortableHead>
                    <SortableHead
                      column="growth_percentage"
                      sort={sort}
                      onSort={handleSort}
                      className="text-right"
                    >
                      %
                    </SortableHead>
                    <TableHead className="w-10">
                      <span className="sr-only">Options</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {investments.map(investment => (
                    <TableRow
                      key={investment.investment.id}
                      className="cursor-pointer"
                      onClick={() => openDetail(investment.investment.id)}
                    >
                      <TableCell>
                        <p className="font-semibold">{investment.investment.name}</p>
                        {investment.investment.description && (
                          <p className="max-w-xs truncate text-xs text-muted-foreground">
                            {investment.investment.description}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>{investment.brokerName || '—'}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {parseISO(investment.last_updated).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right font-bold">
                        {formatCurrency(investment.current_balance)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'text-right font-medium',
                          growthColor(investment.total_growth)
                        )}
                      >
                        {formatCurrency(investment.total_growth)}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end">
                          {formatPercentage(investment.growth_percentage)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0"
                              onClick={event => event.stopPropagation()}
                            >
                              <MoreHorizontal className="h-4 w-4" />
                              <span className="sr-only">Investment options</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            onClick={event => event.stopPropagation()}
                          >
                            <DropdownMenuItem onSelect={() => openDetail(investment.investment.id)}>
                              <Eye className="h-4 w-4 mr-2" />
                              View details
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onSelect={() => goToDataInput(investment.investment.id)}
                            >
                              <PlusCircle className="h-4 w-4 mr-2" />
                              Update balance
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onSelect={() => editAccount(investment.investment.id)}
                            >
                              <Pencil className="h-4 w-4 mr-2" />
                              Edit account
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive"
                              onSelect={() => setDeleteTarget(investment)}
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Delete account
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Delete confirmation; lives outside the table so its clicks never hit a row */}
      <Dialog open={deleteTarget !== null} onOpenChange={open => !open && setDeleteTarget(null)}>
        <DialogContent showCloseButton={false} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete investment account</DialogTitle>
            <DialogDescription>
              Delete “{deleteTarget?.investment.name}”? Its balance history goes with it. This
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              Delete account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

// GET /investments only has the broker id; the name comes from GET /brokers
interface I_InvestmentRow extends I_InvestmentPortfolio {
  brokerName: string;
}

const withBrokerName =
  (brokers: I_Broker[] = []) =>
  (investment: I_InvestmentPortfolio): I_InvestmentRow => ({
    ...investment,
    brokerName: brokers.find(broker => broker.id === investment.investment.broker_id)?.name ?? '',
  });

const COMPARE_BY_COLUMN = {
  name: (a: I_InvestmentRow, b: I_InvestmentRow) =>
    a.investment.name.localeCompare(b.investment.name, 'pt-BR'),
  broker: (a: I_InvestmentRow, b: I_InvestmentRow) =>
    a.brokerName.localeCompare(b.brokerName, 'pt-BR'),
  // ISO dates sort as text
  last_updated: (a: I_InvestmentRow, b: I_InvestmentRow) =>
    a.last_updated.localeCompare(b.last_updated),
  current_balance: (a: I_InvestmentRow, b: I_InvestmentRow) =>
    parseFloat(a.current_balance) - parseFloat(b.current_balance),
  total_growth: (a: I_InvestmentRow, b: I_InvestmentRow) =>
    parseFloat(a.total_growth) - parseFloat(b.total_growth),
  growth_percentage: (a: I_InvestmentRow, b: I_InvestmentRow) =>
    a.growth_percentage - b.growth_percentage,
};

type T_SortColumn = keyof typeof COMPARE_BY_COLUMN;

interface I_Sort {
  column: T_SortColumn;
  direction: 'asc' | 'desc';
}

const sortInvestments = (investments: I_InvestmentRow[], sort: I_Sort | null) => {
  if (!sort) return investments;

  const compare = COMPARE_BY_COLUMN[sort.column];
  const sign = sort.direction === 'asc' ? 1 : -1;
  return [...investments].sort((a, b) => sign * compare(a, b));
};

const SortableHead = ({
  column,
  sort,
  onSort,
  className,
  children,
}: {
  column: T_SortColumn;
  sort: I_Sort | null;
  onSort: (column: T_SortColumn) => void;
  className?: string;
  children: ReactNode;
}) => {
  const direction = sort?.column === column ? sort.direction : null;
  const SortIcon = direction === 'asc' ? ArrowUp : direction === 'desc' ? ArrowDown : ArrowUpDown;

  return (
    <TableHead
      className={className}
      aria-sort={
        direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : undefined
      }
    >
      <button
        type="button"
        onClick={() => onSort(column)}
        className={cn(
          'inline-flex items-center gap-1 uppercase tracking-wide hover:text-foreground',
          direction && 'text-foreground'
        )}
      >
        {children}
        <SortIcon className={cn('h-3 w-3', !direction && 'opacity-50')} />
      </button>
    </TableHead>
  );
};
