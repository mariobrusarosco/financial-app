import type {
  I_CategoryGroupResponse,
  I_CategoryResponse,
  T_CategoryKind,
} from '../types/types-and-interfaces';
import type { T_TransactionType } from '@/domains/transactions/types/types-and-interfaces';

export interface I_GroupNode {
  group: I_CategoryGroupResponse;
  children: I_GroupNode[];
  categories: I_CategoryResponse[];
  depth: number;
}

export interface I_KindTree {
  roots: I_GroupNode[];
  // Categories not in any group
  ungrouped: I_CategoryResponse[];
}

const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name);

/** Groups of one kind as a tree, with their categories, plus the categories in no group. */
export const buildKindTree = (
  kind: T_CategoryKind,
  groups: I_CategoryGroupResponse[],
  categories: I_CategoryResponse[]
): I_KindTree => {
  const kindGroups = groups.filter(group => group.kind === kind).sort(byName);
  const kindCategories = categories.filter(category => category.kind === kind).sort(byName);
  const known = new Set(kindGroups.map(group => group.id));

  const toNode = (group: I_CategoryGroupResponse, depth: number): I_GroupNode => ({
    group,
    depth,
    children: kindGroups
      .filter(child => child.parent_id === group.id)
      .map(child => toNode(child, depth + 1)),
    categories: kindCategories.filter(category => category.group_id === group.id),
  });

  return {
    roots: kindGroups
      .filter(group => !group.parent_id || !known.has(group.parent_id))
      .map(group => toNode(group, 0)),
    ungrouped: kindCategories.filter(
      category => !category.group_id || !known.has(category.group_id)
    ),
  };
};

/** "Essentials › Health" for a group, walking up its parents. */
export const groupPath = (groupId: string | null, groups: I_CategoryGroupResponse[]) => {
  const names: string[] = [];
  const seen = new Set<string>();
  let current = groups.find(group => group.id === groupId);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    names.unshift(current.name);
    current = groups.find(group => group.id === current?.parent_id);
  }
  return names.join(' › ');
};

/** Ids of a group and every group inside it. */
export const descendantGroupIds = (groupId: string, groups: I_CategoryGroupResponse[]) => {
  const ids = new Set([groupId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const group of groups) {
      if (group.parent_id && ids.has(group.parent_id) && !ids.has(group.id)) {
        ids.add(group.id);
        grew = true;
      }
    }
  }
  return ids;
};

/** Expenses take expense categories; income takes either (an expense one is a refund). */
export const categoryFits = (kind: T_CategoryKind, movementType: T_TransactionType) =>
  movementType === 'expense' ? kind === 'expense' : movementType === 'income';

export const takesClassification = (movementType: T_TransactionType) =>
  movementType === 'expense' || movementType === 'income';
