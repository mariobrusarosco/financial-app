import { useNavigate } from '@tanstack/react-router';
import { ArrowLeft, TrendingDown, TrendingUp } from 'lucide-react';
import { Button } from '@/domains/ui-system/components/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/domains/ui-system/components/card';
import { AccountBalancePoints } from '@/domains/accounts/components/account-balance-points';
import { InvestmentBalanceTable } from '@/domains/investments/components/investment-balance-table';
import { ReportingPeriod } from '@/domains/investments/components/reporting-period';
import { useInvestments } from '@/domains/investments/hooks/use-investments';
import useBrokers from '@/domains/broker/hooks/use-brokers';
import { cn } from '@/domains/ui-system/utils';
import { formatCurrencyAmount } from '@/domains/global/utils/formatting';
import { Route } from '@/routes/(auth)/route';

interface InvestmentDetailProps {
  investmentId: string;
}

// The drill-down reached from an Overview row; the investment id lives in the URL
// (?section=individual&investment=<id>) so it survives refresh and deep-links.
// An investment is an account of type investment, so the id works for account APIs too.
export const InvestmentDetail = ({ investmentId }: InvestmentDetailProps) => {
  const navigate = useNavigate();
  const { from, to } = Route.useSearch();
  const { data, isLoading } = useInvestments(
    { date_from: from, date_to: to },
    { enabled: !!from && !!to }
  );
  const { data: brokers } = useBrokers();

  const portfolio = data?.data.find(item => item.investment.id === investmentId);
  const brokerName = brokers?.find(
    broker => broker.id === portfolio?.investment.broker_id
  )?.name;

  const backToOverview = () => {
    void navigate({
      to: '/investments',
      search: ((prev: Record<string, unknown>) => {
        const { investment: _investment, page: _page, ...rest } = prev;
        return { ...rest, section: 'overview' };
      }) as never,
    });
  };

  const goToDataInput = () => {
    void navigate({
      to: '/investments',
      search: ((prev: Record<string, unknown>) => ({
        ...prev,
        section: 'data-input',
        investment: investmentId,
      })) as never,
    });
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
            <p className="text-muted-foreground">Loading investment...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!portfolio) {
    return (
      <Card>
        <CardContent className="text-center py-8 space-y-4">
          <p className="text-muted-foreground">This investment is no longer available.</p>
          <Button variant="outline" onClick={backToOverview}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to overview
          </Button>
        </CardContent>
      </Card>
    );
  }

  const growth = parseFloat(portfolio.total_growth);
  const isPositive = growth >= 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={backToOverview}>
            <ArrowLeft className="h-4 w-4 mr-1" />
            Investments
          </Button>
          <span className="text-muted-foreground">/</span>
          <h2 className="text-lg font-semibold">{portfolio.investment.name}</h2>
          {brokerName && (
            <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
              {brokerName}
            </span>
          )}
        </div>
        <Button variant="outline" onClick={goToDataInput}>
          Update balance
        </Button>
      </div>

      <ReportingPeriod />

      <Card>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Current balance</p>
            <p className="text-2xl font-bold">
              {formatCurrencyAmount(parseFloat(portfolio.current_balance))}
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Growth in period</p>
            <p className={cn('text-2xl font-bold', isPositive ? 'text-positive' : 'text-destructive')}>
              {formatCurrencyAmount(growth)}
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Performance</p>
            <div className="flex items-center gap-1 text-2xl font-bold">
              {isPositive ? (
                <TrendingUp className="h-5 w-5 text-positive" />
              ) : (
                <TrendingDown className="h-5 w-5 text-destructive" />
              )}
              <span className={isPositive ? 'text-positive' : 'text-destructive'}>
                {isPositive ? '+' : ''}
                {portfolio.growth_percentage.toFixed(2)}%
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Balance over time</CardTitle>
        </CardHeader>
        <CardContent>
          <AccountBalancePoints title="Balance over time" slug={investmentId} />
        </CardContent>
      </Card>

      <InvestmentBalanceTable
        investmentId={investmentId}
        title={`${portfolio.investment.name} balance history`}
        description="Every recorded balance, compared with the previous one"
      />
    </div>
  );
};