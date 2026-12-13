import { Button } from '@/domains/ui-system/components/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/domains/ui-system/components/table';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/domains/ui-system/components/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/domains/ui-system/components/select';
import { parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight, Loader2, TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/domains/ui-system/utils';
import { useAllInvestmentBalancesWithPagination } from '../hooks/use-investment-balance-history';
import { useInvestments } from '../hooks/use-investments';
import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import type { I_InvestmentBalanceWithCalculations } from '../types/types-and-interfaces';
import { formatCurrencyAmount } from '@/domains/global/utils/formatting';
import { ReportingPeriod } from '@/domains/investments/components/reporting-period';
import { Route as AuthRoute } from '@/routes/(auth)/route';
import { Route as InvestmentsRoute } from '@/routes/(auth)/investments/index';

const ITEMS_PER_PAGE = 20;
const ALL_INVESTMENTS = 'all';

interface InvestmentBalanceTableProps {
  investmentId?: string;
  title?: string;
  description?: string;
}

export const InvestmentBalanceTable = ({
  investmentId,
  title = 'Investment Balance History',
  description = 'Track your investment performance over time',
}: InvestmentBalanceTableProps) => {
  const navigate = useNavigate();
  const { from, to } = AuthRoute.useSearch();
  // Pagination lives in the URL so it survives tab switches and deep-links
  const { page: urlPage } = InvestmentsRoute.useSearch();
  const currentPage = urlPage ?? 1;
  const [filterId, setFilterId] = useState(ALL_INVESTMENTS);

  // The history rows only carry the investment id; names come from the investments list
  const { data: investmentsData } = useInvestments();
  const nameById = new Map(
    (investmentsData?.data ?? []).map(portfolio => [
      portfolio.investment.id,
      portfolio.investment.name,
    ])
  );

  const isAllInvestments = !investmentId;
  const effectiveInvestmentId = isAllInvestments
    ? filterId === ALL_INVESTMENTS
      ? undefined
      : filterId
    : investmentId;

  const { data, isLoading, error } = useAllInvestmentBalancesWithPagination(
    currentPage,
    ITEMS_PER_PAGE,
    {
      investment_id: effectiveInvestmentId,
      date_from: from,
      date_to: to,
    }
  );

  const goToPage = (page: number) => {
    void navigate({
      to: '/investments',
      search: ((prev: Record<string, unknown>) => {
        const { page: _page, ...rest } = prev;
        return page > 1 ? { ...rest, page } : rest;
      }) as never,
    });
  };

  const handleFilterChange = (value: string) => {
    setFilterId(value);
    goToPage(1);
  };

  const formatCurrency = (amount: string, showSign = false) => {
    const numericAmount = parseFloat(amount);
    const formatted = formatCurrencyAmount(Math.abs(numericAmount));

    if (!showSign) return formatted;

    return (
      <span
        className={cn('font-medium', numericAmount >= 0 ? 'text-positive' : 'text-destructive')}
      >
        {numericAmount >= 0 ? '+' : '-'}
        {formatted}
      </span>
    );
  };

  const formatPercentage = (percentage: number) => {
    const isPositive = percentage >= 0;
    return (
      <div className="flex items-center gap-1">
        {isPositive ? (
          <TrendingUp className="h-3 w-3 text-positive" />
        ) : (
          <TrendingDown className="h-3 w-3 text-destructive" />
        )}
        <span className={cn('font-medium', isPositive ? 'text-positive' : 'text-destructive')}>
          {Math.abs(percentage).toFixed(2)}%
        </span>
      </div>
    );
  };

  const formatDate = (dateString: string) => {
    // parseISO reads a plain date ("2023-01-31") as local time; new Date() would read
    // it as UTC and show the previous day west of UTC.
    return parseISO(dateString).toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'short',
      year: '2-digit',
    });
  };

  const getMovementBadge = (amount: string | undefined) => {
    if (!amount || parseFloat(amount) === 0) return null;

    const numericAmount = parseFloat(amount);
    const isDeposit = numericAmount > 0;

    return (
      <div
        className={cn(
          'rounded-full border px-2.5 py-0.5 text-xs',
          'font-medium',
          isDeposit
            ? 'bg-accent text-accent-foreground hover:bg-accent/80 border-accent-foreground/20'
            : 'bg-warning/15 text-warning hover:bg-warning/25 border-warning/20'
        )}
      >
        {isDeposit ? 'Deposit' : 'Withdrawal'}
      </div>
    );
  };

  const columnCount = isAllInvestments ? 6 : 5;

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <p className="text-destructive">Error loading investment data: {error.message}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {isAllInvestments && <ReportingPeriod />}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <CardTitle>{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </div>
            {isAllInvestments && (
              <Select value={filterId} onValueChange={handleFilterChange}>
                <SelectTrigger className="w-56" aria-label="Filter by investment">
                  <SelectValue placeholder="All investments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_INVESTMENTS}>All investments</SelectItem>
                  {(investmentsData?.data ?? []).map(portfolio => (
                    <SelectItem key={portfolio.investment.id} value={portfolio.investment.id}>
                      {portfolio.investment.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent border-b">
                  <TableHead className="font-semibold text-primary">Date</TableHead>
                  {isAllInvestments && (
                    <TableHead className="font-semibold text-primary">Investment</TableHead>
                  )}
                  <TableHead className="font-semibold text-primary">Movement</TableHead>
                  <TableHead className="font-semibold text-primary text-right">Balance</TableHead>
                  <TableHead className="font-semibold text-primary text-right">Diff</TableHead>
                  <TableHead className="font-semibold text-primary text-right">%</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={columnCount} className="h-32 text-center">
                      <div className="flex items-center justify-center">
                        <Loader2 className="h-6 w-6 animate-spin mr-2" />
                        <span>Loading investment data...</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : data?.data.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={columnCount}
                      className="h-32 text-center text-muted-foreground"
                    >
                      No investment data found
                    </TableCell>
                  </TableRow>
                ) : (
                  data?.data.map((balance: I_InvestmentBalanceWithCalculations) => (
                    <TableRow key={balance.id} className="hover:bg-muted/50 transition-colors">
                      <TableCell className="font-medium text-muted-foreground">
                        {formatDate(balance.date)}
                      </TableCell>
                      {isAllInvestments && (
                        <TableCell className="font-medium">
                          {nameById.get(balance.investment_id) ?? '—'}
                        </TableCell>
                      )}
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {balance.movement_amount && (
                            <>
                              <span className="font-medium">
                                {formatCurrency(balance.movement_amount)}
                              </span>
                              {getMovementBadge(balance.movement_amount)}
                            </>
                          )}
                          {!balance.movement_amount && (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(balance.balance)}
                      </TableCell>
                      <TableCell className="text-right">
                        {balance.diff_amount && parseFloat(balance.diff_amount) !== 0 ? (
                          formatCurrency(balance.diff_amount, true)
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {balance.diff_percentage !== 0 ? (
                          formatPercentage(balance.diff_percentage)
                        ) : (
                          <span className="text-muted-foreground">0.00%</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {data && (
            <div className="flex items-center justify-between mt-4">
              <p className="text-sm text-muted-foreground">
                Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1} to{' '}
                {Math.min(currentPage * ITEMS_PER_PAGE, data.meta.total)} of {data.meta.total}{' '}
                records
              </p>
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!data.meta.has_previous}
                  onClick={() => goToPage(Math.max(1, currentPage - 1))}
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!data.meta.has_next}
                  onClick={() => goToPage(currentPage + 1)}
                >
                  Next
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};