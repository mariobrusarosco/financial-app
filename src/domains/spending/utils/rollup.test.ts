import { describe, expect, it } from 'vitest';
import type {
  I_CategoryGroupResponse,
  I_CategoryResponse,
  I_PersonResponse,
} from '@/domains/categories/types/types-and-interfaces';
import type { I_SpendingCellResponse } from '../types/types-and-interfaces';
import { spendingLines, totalsByPerson } from './rollup';

const groups: I_CategoryGroupResponse[] = [
  { id: 'g-ess', name: 'Essentials', kind: 'expense', parent_id: null },
  { id: 'g-health', name: 'Health', kind: 'expense', parent_id: 'g-ess' },
];
const categories: I_CategoryResponse[] = [
  { id: 'c-rent', name: 'Rent', kind: 'expense', group_id: 'g-ess', transaction_count: 1 },
  { id: 'c-pharma', name: 'Pharmacy', kind: 'expense', group_id: 'g-health', transaction_count: 2 },
  { id: 'c-fun', name: 'Fun', kind: 'expense', group_id: null, transaction_count: 1 },
  { id: 'c-idle', name: 'Idle', kind: 'expense', group_id: null, transaction_count: 0 },
];
const people: I_PersonResponse[] = [
  { id: 'p-me', name: 'Me', is_me: true, transaction_count: 3 },
  { id: 'p-ana', name: 'Ana', is_me: false, transaction_count: 1 },
];
const cell = (
  category_id: string | null,
  person_id: string,
  total: number,
  transaction_count = 1
): I_SpendingCellResponse => ({
  category_id,
  person_id,
  total: total.toFixed(2),
  transaction_count,
});

const expenses = [
  cell('c-rent', 'p-me', 2000),
  cell('c-pharma', 'p-me', 150, 2),
  cell('c-pharma', 'p-ana', 50),
  cell('c-fun', 'p-me', 80),
  cell(null, 'p-me', 30),
];

describe('spendingLines', () => {
  it('rolls categories up into nested groups, then ungrouped, then uncategorized', () => {
    const lines = spendingLines('expense', expenses, categories, groups);

    expect(lines.map(line => [line.name, line.depth, line.total])).toEqual([
      ['Essentials', 0, 2200],
      ['Rent', 1, 2000],
      ['Health', 1, 200],
      ['Pharmacy', 2, 200],
      ['Not in any group', 0, 80],
      ['Fun', 1, 80],
      ['Uncategorized', 0, 30],
    ]);
  });

  it("shows one person's share only", () => {
    const lines = spendingLines('expense', expenses, categories, groups, 'p-ana');
    expect(lines.map(line => [line.name, line.total])).toEqual([
      ['Essentials', 50],
      ['Health', 50],
      ['Pharmacy', 50],
    ]);
  });

  it('counts a refund against its category', () => {
    const lines = spendingLines(
      'expense',
      [cell('c-fun', 'p-me', 80), cell('c-fun', 'p-me', -20)],
      categories,
      groups
    );
    expect(lines.find(line => line.id === 'c-fun')?.total).toBe(60);
  });
});

describe('totalsByPerson', () => {
  it('sums each side per person and drops people with nothing', () => {
    const rows = totalsByPerson(people, expenses, [cell(null, 'p-me', 5000)]);
    expect(rows.map(row => [row.person.name, row.expenses, row.income])).toEqual([
      ['Me', 2260, 5000],
      ['Ana', 50, 0],
    ]);
  });
});
