import { describe, expect, it } from 'vitest';
import type { I_CategoryGroupResponse, I_CategoryResponse } from '../types/types-and-interfaces';
import { buildKindTree, categoryFits, descendantGroupIds, groupPath } from './tree';

const group = (
  id: string,
  parent_id: string | null = null,
  kind: 'expense' | 'income' = 'expense'
): I_CategoryGroupResponse => ({
  id,
  name: id,
  kind,
  parent_id,
});
const category = (
  id: string,
  group_id: string | null = null,
  kind: 'expense' | 'income' = 'expense'
): I_CategoryResponse => ({
  id,
  name: id,
  kind,
  group_id,
  transaction_count: 0,
});

describe('buildKindTree', () => {
  it('nests groups, places categories and keeps only one kind', () => {
    const groups = [
      group('Essentials'),
      group('Health', 'Essentials'),
      group('Salary', null, 'income'),
    ];
    const categories = [
      category('Pharmacy', 'Health'),
      category('Rent', 'Essentials'),
      category('Fun'),
      category('Job', null, 'income'),
    ];

    const tree = buildKindTree('expense', groups, categories);

    expect(tree.roots.map(node => node.group.id)).toEqual(['Essentials']);
    const [essentials] = tree.roots;
    expect(essentials.categories.map(item => item.id)).toEqual(['Rent']);
    expect(essentials.children[0].group.id).toBe('Health');
    expect(essentials.children[0].depth).toBe(1);
    expect(essentials.children[0].categories.map(item => item.id)).toEqual(['Pharmacy']);
    expect(tree.ungrouped.map(item => item.id)).toEqual(['Fun']);
  });
});

describe('groupPath and descendantGroupIds', () => {
  const groups = [group('A'), group('B', 'A'), group('C', 'B'), group('D')];

  it('names a group by its parents', () => {
    expect(groupPath('C', groups)).toBe('A › B › C');
    expect(groupPath(null, groups)).toBe('');
  });

  it('lists a group and everything inside it', () => {
    expect([...descendantGroupIds('A', groups)].sort()).toEqual(['A', 'B', 'C']);
  });
});

describe('categoryFits', () => {
  it('lets income take an expense category (a refund) but not the other way round', () => {
    expect(categoryFits('expense', 'expense')).toBe(true);
    expect(categoryFits('income', 'expense')).toBe(false);
    expect(categoryFits('expense', 'income')).toBe(true);
    expect(categoryFits('income', 'income')).toBe(true);
    expect(categoryFits('expense', 'transfer')).toBe(false);
  });
});
