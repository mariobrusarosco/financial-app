import { GlobalDateFilter } from '@/domains/global/components/global-date-filter';

// The reporting-period panel shared by the Investments sections that follow the URL range
export const ReportingPeriod = () => (
  <div className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-card p-4 shadow-[var(--shadow-panel)] lg:flex-row lg:items-center lg:justify-between">
    <div>
      <h2 className="text-sm font-semibold text-foreground">Reporting period</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Balances, growth, and performance follow this range.
      </p>
    </div>
    <GlobalDateFilter />
  </div>
);