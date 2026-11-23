import { describe, expect, it } from 'vitest';
import { toAccountExpensesCharts } from '@/domains/accounts/utils/expense-charts';
import type { I_TransactionResponse } from '@/domains/transactions/types/types-and-interfaces';

const expense = (overrides: Partial<I_TransactionResponse>) =>
  ({
    id: crypto.randomUUID(),
    amount: '100.00',
    description: 'Expense',
    movement_type: 'expense',
    ignored: false,
    tags: [],
    ...overrides,
  }) as I_TransactionResponse;

const NOVEMBER_INVOICE = '2026-11-01';
const POSTED_BEFORE_NOVEMBER = '2026-09-29T00:00:00';

const totalOn = (charts: ReturnType<typeof toAccountExpensesCharts>, key: string) =>
  charts.buckets.find(bucket => bucket.key === key)?.total;

describe('toAccountExpensesCharts', () => {
  it('puts a card installment posted before the range on the first day of its invoice month', () => {
    const charts = toAccountExpensesCharts(
      [
        expense({ date: '2026-11-05T00:00:00', account_id: 'account' }),
        expense({
          date: POSTED_BEFORE_NOVEMBER,
          credit_card_id: 'card',
          competence_month: NOVEMBER_INVOICE,
          amount: '1800.00',
        }),
      ],
      '2026-11-01',
      '2026-11-30'
    );

    expect(charts.total).toBe(1900);
    expect(totalOn(charts, NOVEMBER_INVOICE)).toBe(1800);
    expect(totalOn(charts, '2026-11-05')).toBe(100);
    expect(charts.buckets.reduce((sum, bucket) => sum + bucket.total, 0)).toBe(charts.total);
  });

  it('keeps a card purchase on its own day when that day is in the range', () => {
    const charts = toAccountExpensesCharts(
      [expense({ date: '2026-09-12T00:00:00', credit_card_id: 'card', competence_month: null })],
      '2026-09-01',
      '2026-09-30'
    );

    expect(totalOn(charts, '2026-09-12')).toBe(100);
  });

  it('groups card purchases by invoice month and account expenses by date in long ranges', () => {
    const charts = toAccountExpensesCharts(
      [
        expense({ date: '2026-09-15T00:00:00', account_id: 'account' }),
        expense({
          date: POSTED_BEFORE_NOVEMBER,
          credit_card_id: 'card',
          competence_month: NOVEMBER_INVOICE,
          amount: '1800.00',
        }),
      ],
      '2026-09-01',
      '2026-12-31'
    );

    expect(charts.grouping).toBe('month');
    expect(totalOn(charts, '2026-09')).toBe(100);
    expect(totalOn(charts, '2026-11')).toBe(1800);
  });
});
