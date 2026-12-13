import { useMemo } from 'react';
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import { format, eachDayOfInterval, parseISO } from 'date-fns';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/domains/ui-system/components/chart';
import { formatCompactCurrency, formatCurrencyAmount } from '@/domains/global/utils/formatting';
import { usePortfolioBalancePoints } from '@/domains/investments/hooks/use-portfolio-balance-points';

const chartConfig = {
  balance: {
    label: 'Balance',
    color: 'var(--chart-1)',
  },
} satisfies ChartConfig;

interface PortfolioBalanceChartProps {
  dateFrom?: string;
  dateTo?: string;
}

// The total balance over time: each investment's last recorded balance carries
// forward until its next point, summed across investments.
export const PortfolioBalanceChart = ({ dateFrom, dateTo }: PortfolioBalanceChartProps) => {
  const { data: points, isLoading } = usePortfolioBalancePoints(dateTo);

  const chartData = useMemo(() => {
    if (!points || !dateFrom || !dateTo) return [];
    if (points.length === 0) return [];

    // Group each investment's points by date, oldest first
    const byInvestment = new Map<string, { date: string; balance: number }[]>();
    for (const point of points) {
      const list = byInvestment.get(point.investment_id) ?? [];
      list.push({ date: point.date, balance: Number(point.balance) });
      byInvestment.set(point.investment_id, list);
    }
    for (const list of byInvestment.values()) {
      list.sort((a, b) => a.date.localeCompare(b.date));
    }

    const start = parseISO(dateFrom);
    const end = parseISO(dateTo);
    const days = eachDayOfInterval({ start, end });

    return days.map(day => {
      const dayKey = format(day, 'yyyy-MM-dd');
      let total = 0;
      for (const list of byInvestment.values()) {
        // The latest point on or before this day
        let latest = 0;
        for (const point of list) {
          if (point.date > dayKey) break;
          latest = point.balance;
        }
        total += latest;
      }
      return { day: format(day, 'MMM d'), rawDate: dayKey, balance: total };
    });
  }, [points, dateFrom, dateTo]);

  if (isLoading) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
        Loading portfolio balance…
      </div>
    );
  }

  if (chartData.length === 0) {
    return (
      <div className="flex h-48 flex-col items-center justify-center gap-1 text-center">
        <p className="text-muted-foreground">No balance history for this period</p>
        <p className="text-sm text-muted-foreground">
          Balance points will appear here as they are recorded
        </p>
      </div>
    );
  }

  return (
    <div className="h-48 min-w-0 overflow-hidden">
      <ChartContainer config={chartConfig} className="h-full w-full">
        <LineChart
          accessibilityLayer
          data={chartData}
          margin={{ left: 0, right: 12, top: 12, bottom: 0 }}
        >
          <CartesianGrid vertical={false} />
          <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
          <YAxis
            width={64}
            tickLine={false}
            axisLine={false}
            domain={['auto', 'auto']}
            padding={{ top: 12, bottom: 12 }}
            tickFormatter={(value: number) => formatCompactCurrency(value)}
          />
          <ChartTooltip
            cursor={{ strokeDasharray: '3 3' }}
            content={
              <ChartTooltipContent
                formatter={value => (
                  <div className="flex items-center justify-between gap-8">
                    <span className="text-muted-foreground">Balance</span>
                    <span className="font-mono font-semibold text-primary">
                      {formatCurrencyAmount(value as number, { locale: 'pt-BR', currency: 'BRL' })}
                    </span>
                  </div>
                )}
              />
            }
          />
          <Line
            dataKey="balance"
            type="stepAfter"
            stroke="var(--color-balance)"
            strokeWidth={2}
            dot={false}
            activeDot={{
              r: 6,
              fill: 'var(--color-balance)',
              stroke: 'var(--background)',
              strokeWidth: 2,
            }}
          />
        </LineChart>
      </ChartContainer>
    </div>
  );
};
