import { useState } from 'react';
import type { FormEvent } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/domains/ui-system/components/card';
import { Button } from '@/domains/ui-system/components/button';
import { Input } from '@/domains/ui-system/components/input';
import { Label } from '@/domains/ui-system/components/label';
import { ChevronLeft, ChevronRight, TrendingUpIcon } from 'lucide-react';
import { cn } from '@/domains/ui-system/utils';
import { format, parseISO } from 'date-fns';

import { useMonthlyBalanceSummaries } from '../hooks/use-monthly-balance-summaries';
import { useCreateBalancePoint } from '../hooks/use-create-balance-point';
import { useAccounts } from '@/domains/accounts/hooks/use-accounts';
import { TransactionDatePicker } from '@/domains/transactions/components/transaction-date-picker';
import { Route as InvestmentsRoute } from '@/routes/(auth)/investments/index';

const CURRENT_YEAR = new Date().getFullYear();

// 6555.5 -> "6.555,50"; typing a comma works, the value stays a plain number
const formatMoneyInput = (value: string) => {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';
  const cents = Number(digits) / 100;
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents);
};

const parseMoneyInput = (value: string) => Number(value.replace(/\./g, '').replace(',', '.'));

export const InvestmentDataInputScreen = () => {
  // Arriving from the Overview preselects the investment (?investment=<id>)
  const { investment } = InvestmentsRoute.useSearch();
  const [selectedInvestment, setSelectedInvestment] = useState<string>(investment ?? '');
  const [selectedYear, setSelectedYear] = useState(CURRENT_YEAR);
  const [formData, setFormData] = useState({
    date: format(new Date(), 'yyyy-MM-dd'),
    balance: '',
    note: '',
  });

  // Fetch all accounts and filter for investment type
  const {
    accounts: { query: accountsQuery },
  } = useAccounts();

  // Filter accounts to only show investment type accounts
  const investmentAccounts =
    accountsQuery.data?.accounts.filter(account => account.type === 'investment') ?? [];
  const isLoadingInvestments = accountsQuery.isLoading;
  const investmentsError = accountsQuery.error;

  // Fetch monthly summaries for selected investment
  const {
    data: monthlyData,
    isLoading: isLoadingMonthly,
    error: monthlyError,
  } = useMonthlyBalanceSummaries({
    account_id: selectedInvestment,
    year: selectedYear,
    months: 12,
  });

  const investmentHistory = monthlyData || [];

  // Create balance point mutation
  const createBalancePointMutation = useCreateBalancePoint();

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const balance = parseMoneyInput(formData.balance);
    if (!selectedInvestment || !formData.balance || Number.isNaN(balance)) {
      return;
    }

    createBalancePointMutation.mutate(
      {
        account_id: selectedInvestment,
        date: formData.date,
        balance,
        note: formData.note || undefined,
      },
      {
        // Show the year the balance was saved in.
        onSuccess: () => setSelectedYear(Number(formData.date.slice(0, 4))),
      }
    );
  };

  const handleInputChange = (field: keyof typeof formData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const selectedInvestmentName = investmentAccounts.find(
    account => account.id === selectedInvestment
  )?.name;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)_320px]">
      {/* Account selector */}
      <Card className="h-fit">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Account</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5">
          {isLoadingInvestments ? (
            <p className="text-sm text-muted-foreground">Loading investments...</p>
          ) : investmentsError ? (
            <p className="text-sm text-destructive">Error: {investmentsError.message}</p>
          ) : investmentAccounts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No investment accounts found. Create one from the Overview tab.
            </p>
          ) : (
            investmentAccounts.map(account => (
              <button
                key={account.id}
                type="button"
                onClick={() => setSelectedInvestment(account.id)}
                aria-pressed={selectedInvestment === account.id}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors',
                  selectedInvestment === account.id
                    ? 'border-foreground bg-muted font-semibold'
                    : 'border-border hover:bg-muted/50'
                )}
              >
                <span className="min-w-0">
                  <span className="block truncate">{account.name}</span>
                  <span className="block truncate text-xs font-normal text-muted-foreground">
                    {account.broker.name}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-xs">
                  {new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(
                    account.balance
                  )}
                </span>
              </button>
            ))
          )}
        </CardContent>
      </Card>

      {/* Monthly summary */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">
              {selectedInvestmentName ? `${selectedInvestmentName} — monthly summary` : 'Monthly summary'}
            </CardTitle>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Previous year"
                disabled={!selectedInvestment}
                onClick={() => setSelectedYear(year => year - 1)}
              >
                <ChevronLeft />
              </Button>
              <span className="w-12 text-center font-mono text-sm" aria-live="polite">
                {selectedYear}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Next year"
                disabled={!selectedInvestment || selectedYear >= CURRENT_YEAR}
                onClick={() => setSelectedYear(year => year + 1)}
              >
                <ChevronRight />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!selectedInvestment ? (
            <div className="flex h-40 flex-col items-center justify-center gap-1 text-center">
              <TrendingUpIcon className="h-5 w-5 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Pick an account to see its monthly summary.
              </p>
            </div>
          ) : isLoadingMonthly ? (
            <div className="text-center py-8">
              <div className="text-muted-foreground">Loading monthly data...</div>
            </div>
          ) : monthlyError ? (
            <div className="text-center py-8">
              <div className="text-destructive">Error loading monthly data: {monthlyError.message}</div>
            </div>
          ) : investmentHistory.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-muted-foreground">
                No monthly data available for this investment.
              </div>
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {investmentHistory.map(entry => (
                <Card key={`${entry.month}-${entry.year}`} className="border p-2 gap-0">
                  <CardHeader className="p-2">
                    <CardTitle className="text-base">{entry.month_name}</CardTitle>
                    {!entry.has_data && (
                      <div className="w-fit rounded-full border px-2.5 py-1 text-xs font-medium">
                        No data
                      </div>
                    )}
                  </CardHeader>
                  <CardContent className="p-2">
                    {entry.has_data ? (
                      <>
                        <div className="text-sm">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Started with</span>
                            <span className="font-mono">
                              R$ {parseFloat(entry.started_with).toFixed(2)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Mov</span>
                            <span className="font-mono">
                              R$ {parseFloat(entry.movement).toFixed(2)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Ended with</span>
                            <span className="font-mono">
                              R$ {parseFloat(entry.ended_with).toFixed(2)}
                            </span>
                          </div>
                        </div>

                        <div className="pt-2 border-t">
                          <div className="flex justify-between items-center">
                            <span className="text-sm font-medium">Profit</span>
                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                                  entry.profit_percentage >= 0
                                    ? 'text-positive'
                                    : 'text-destructive'
                                }`}
                              >
                                {entry.profit_percentage.toFixed(1)}%
                              </span>
                              <div
                                className={`text-sm font-mono ${
                                  parseFloat(entry.profit) >= 0
                                    ? 'text-positive'
                                    : 'text-destructive'
                                }`}
                              >
                                R$ {parseFloat(entry.profit).toFixed(2)}
                              </div>
                            </div>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="text-center py-4 text-muted-foreground text-sm">
                        No balance data for this month
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add balance point */}
      <Card className="h-fit">
        <CardHeader>
          <CardTitle className="text-base">Add balance point</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="date">Date</Label>
              <TransactionDatePicker
                date={formData.date ? parseISO(formData.date) : undefined}
                setDate={date => handleInputChange('date', date ? format(date, 'yyyy-MM-dd') : '')}
                className="h-10 w-full justify-start font-normal"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="balance">Balance</Label>
              <div className="flex h-10 items-center gap-2 rounded-md border border-input bg-background px-3 focus-within:ring-2 focus-within:ring-ring">
                <span className="text-sm text-muted-foreground">R$</span>
                <Input
                  id="balance"
                  type="text"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={formData.balance}
                  onChange={e => handleInputChange('balance', formatMoneyInput(e.target.value))}
                  className="h-8 flex-1 border-0 bg-transparent p-0 font-mono text-base shadow-none focus-visible:ring-0"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="note">
                Note <span className="font-normal text-muted-foreground">· optional</span>
              </Label>
              <Input
                id="note"
                type="text"
                placeholder="Add a note about this balance point"
                value={formData.note}
                onChange={e => handleInputChange('note', e.target.value)}
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={
                !selectedInvestment ||
                createBalancePointMutation.isPending ||
                !formData.balance
              }
            >
              {createBalancePointMutation.isPending ? 'Saving...' : 'Save balance point'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};