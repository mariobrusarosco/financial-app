import type {
  I_CategoryGroupResponse,
  I_CategoryResponse,
  I_PersonResponse,
  T_CategoryKind,
} from '@/domains/categories/types/types-and-interfaces';
import { buildKindTree, type I_GroupNode } from '@/domains/categories/utils/tree';
import type { I_SpendingCellResponse } from '../types/types-and-interfaces';

export interface I_SpendingLine {
  id: string;
  name: string;
  total: number;
  count: number;
  kind: 'group' | 'category' | 'heading';
  depth: number;
}

interface I_Totals {
  total: number;
  count: number;
}

const EMPTY: I_Totals = { total: 0, count: 0 };

/** Sums cells by category id ('' for uncategorized), optionally for one person only. */
export const totalsByCategory = (cells: I_SpendingCellResponse[], personId?: string) => {
  const totals = new Map<string, I_Totals>();
  for (const cell of cells) {
    if (personId && cell.person_id !== personId) continue;
    const key = cell.category_id ?? '';
    const current = totals.get(key) ?? EMPTY;
    totals.set(key, {
      total: current.total + Number(cell.total),
      count: current.count + cell.transaction_count,
    });
  }
  return totals;
};

/**
 * One side of the month as indented lines: groups with their rolled-up totals, their
 * categories, then categories in no group, then Uncategorized. Lines with no money are left out.
 */
export const spendingLines = (
  kind: T_CategoryKind,
  cells: I_SpendingCellResponse[],
  categories: I_CategoryResponse[],
  groups: I_CategoryGroupResponse[],
  personId?: string
): I_SpendingLine[] => {
  const totals = totalsByCategory(cells, personId);
  const tree = buildKindTree(kind, groups, categories);
  const lines: I_SpendingLine[] = [];
  const has = (value: I_Totals) => value.count > 0;
  const byTotal = <T extends I_Totals>(a: T, b: T) => b.total - a.total;

  const categoryLine = (category: I_CategoryResponse, depth: number): I_SpendingLine => ({
    id: category.id,
    name: category.name,
    depth,
    kind: 'category',
    ...(totals.get(category.id) ?? EMPTY),
  });

  const nodeTotals = (node: I_GroupNode): I_Totals =>
    [
      ...node.categories.map(category => totals.get(category.id) ?? EMPTY),
      ...node.children.map(nodeTotals),
    ].reduce(
      (sum, value) => ({ total: sum.total + value.total, count: sum.count + value.count }),
      EMPTY
    );

  const addNode = (node: I_GroupNode) => {
    const own = nodeTotals(node);
    if (!has(own)) return;
    lines.push({
      id: node.group.id,
      name: node.group.name,
      depth: node.depth,
      kind: 'group',
      ...own,
    });
    const children = [
      ...node.children.map(child => ({ ...nodeTotals(child), add: () => addNode(child) })),
      ...node.categories.map(category => {
        const line = categoryLine(category, node.depth + 1);
        return { ...line, add: () => lines.push(line) };
      }),
    ];
    children
      .filter(has)
      .sort(byTotal)
      .forEach(child => child.add());
  };

  tree.roots
    .map(node => ({ node, ...nodeTotals(node) }))
    .filter(has)
    .sort(byTotal)
    .forEach(({ node }) => addNode(node));

  const ungrouped = tree.ungrouped
    .map(category => categoryLine(category, 1))
    .filter(has)
    .sort(byTotal);
  if (ungrouped.length > 0) {
    const sum = ungrouped.reduce(
      (acc, line) => ({ total: acc.total + line.total, count: acc.count + line.count }),
      EMPTY
    );
    lines.push({ id: 'ungrouped', name: 'Not in any group', depth: 0, kind: 'heading', ...sum });
    lines.push(...ungrouped);
  }

  const uncategorized = totals.get('') ?? EMPTY;
  if (has(uncategorized)) {
    lines.push({
      id: 'uncategorized',
      name: 'Uncategorized',
      depth: 0,
      kind: 'heading',
      ...uncategorized,
    });
  }

  return lines;
};

export interface I_PersonTotals {
  person: I_PersonResponse;
  expenses: number;
  income: number;
  count: number;
}

/** Each person's expense and income totals for the month, biggest spender first. */
export const totalsByPerson = (
  people: I_PersonResponse[],
  expenses: I_SpendingCellResponse[],
  income: I_SpendingCellResponse[]
): I_PersonTotals[] => {
  const sum = (cells: I_SpendingCellResponse[], personId: string) =>
    cells
      .filter(cell => cell.person_id === personId)
      .reduce(
        (acc, cell) => ({
          total: acc.total + Number(cell.total),
          count: acc.count + cell.transaction_count,
        }),
        EMPTY
      );

  return people
    .map(person => {
      const spent = sum(expenses, person.id);
      const earned = sum(income, person.id);
      return {
        person,
        expenses: spent.total,
        income: earned.total,
        count: spent.count + earned.count,
      };
    })
    .filter(row => row.count > 0)
    .sort((a, b) => b.expenses - a.expenses);
};
