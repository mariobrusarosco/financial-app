import type {
  I_CashflowViewGroupResponse,
  I_CashflowViewGroupSummaryResponse,
  I_CashflowViewResponse,
  I_CashflowViewTotalsResponse,
  T_CashflowViewGroupMatch,
} from '@/domains/cashflow/types/index';

// Top-level groups are level 1. Same limit as the API
export const MAX_GROUP_DEPTH = 10;

const LAST_VIEW_STORAGE_KEY = 'cashflow:last-view-id';
const PATH_SEPARATOR = ' › ';

const toOpenGroupsStorageKey = (viewId: string) => `cashflow:open-groups:${viewId}`;

/** The view to open: the last one used if it still exists, otherwise the first one. */
export const resolveSelectedViewId = (
  views: I_CashflowViewResponse[],
  preferredViewId: string | null
): string | undefined => views.find(view => view.id === preferredViewId)?.id ?? views[0]?.id;

/** Every group of a view at any level, parents first, each with its path, e.g. "Health › Mine". */
export const listViewGroups = (groups: I_CashflowViewGroupResponse[], parentPath = '') =>
  groups.flatMap((group): { group: I_CashflowViewGroupResponse; path: string }[] => {
    const path = parentPath ? `${parentPath}${PATH_SEPARATOR}${group.name}` : group.name;
    return [{ group, path }, ...listViewGroups(group.groups, path)];
  });

/**
 * A key per group that survives saves (the API gives groups new ids on every save): its path of
 * names. Groups with the same name under the same parent are told apart by their order.
 */
export const indexGroupKeys = (
  groups: I_CashflowViewGroupResponse[],
  parentPath: [string, number][] = []
): Map<string, string> => {
  const keys = new Map<string, string>();
  const timesNameSeen = new Map<string, number>();

  groups.forEach(group => {
    const occurrence = timesNameSeen.get(group.name) ?? 0;
    timesNameSeen.set(group.name, occurrence + 1);
    const path: [string, number][] = [...parentPath, [group.name, occurrence]];

    keys.set(group.id, JSON.stringify(path));
    indexGroupKeys(group.groups, path).forEach((key, groupId) => keys.set(groupId, key));
  });

  return keys;
};

/**
 * Whether the group opens into one line per tag: it matches "any" of two or more tags and has
 * no groups inside (same rule as the API). With "all", every tag line would be the whole group.
 */
export const splitsByTag = (group: I_CashflowViewGroupResponse) =>
  group.match === 'any' && group.tag_ids.length > 1 && group.groups.length === 0;

// Opens into other lines (groups inside it, or its tag lines) rather than into its expenses
const opensIntoLines = ({ group }: { group: I_CashflowViewGroupResponse }) =>
  group.groups.length > 0 || splitsByTag(group);

/**
 * Keys of the groups that open into other lines (groups inside them, or one line per tag): the
 * ones "Expand all" opens and Cashflow remembers.
 */
export const listParentGroupKeys = (groups: I_CashflowViewGroupResponse[]) => {
  const keys = indexGroupKeys(groups);
  return listViewGroups(groups)
    .filter(opensIntoLines)
    .flatMap(({ group }) => keys.get(group.id) ?? []);
};

/** Every view group (at any level) that contains `tagId`, e.g. to warn before deactivating that tag. */
export const findViewGroupsUsingTag = (views: I_CashflowViewResponse[], tagId: string) =>
  views.flatMap(view =>
    listViewGroups(view.groups)
      .filter(({ group }) => group.tag_ids.includes(tagId))
      .map(({ path }) => ({ viewName: view.name, groupName: path }))
  );

/**
 * Where an overlapping expense lands, by group id: the group's path, or "<path> › Other" for a
 * group with groups inside it (the expense is in its "Other" line).
 */
export const indexLandingSpotNames = (groups: I_CashflowViewGroupResponse[]) =>
  new Map(
    listViewGroups(groups).map(({ group, path }) => [
      group.id,
      group.groups.length > 0 ? `${path}${PATH_SEPARATOR}Other` : path,
    ])
  );

export interface I_LineTotals {
  total: number;
  count: number;
}

export interface I_GroupLineTotals extends I_LineTotals {
  // Null when the group has no "Other" line
  other: I_LineTotals | null;
  // One per tag when the group splits by tag; empty otherwise
  tags: (I_LineTotals & { tagId: string })[];
}

/** Total, count, "Other" and tag lines of every group in a summary, by id. */
export const indexSummaryTotals = (
  groups: I_CashflowViewGroupSummaryResponse[]
): Map<string, I_GroupLineTotals> =>
  new Map(
    flattenSummaryGroups(groups).map(group => [
      group.group_id,
      {
        ...toLineTotals(group),
        other: group.other ? toLineTotals(group.other) : null,
        tags: group.tags.map(tagLine => ({ ...toLineTotals(tagLine), tagId: tagLine.tag_id })),
      },
    ])
  );

export const toLineTotals = (totals: I_CashflowViewTotalsResponse): I_LineTotals => ({
  total: Number(totals.total),
  count: totals.count,
});

interface I_GroupTags {
  match: T_CashflowViewGroupMatch | null;
  tag_ids: string[];
}

/**
 * The tags a group's expenses carry, from its top-level group down to it (`chain` ends with the
 * group), e.g. "health + personal + pharmacy". An "any" group with several tags reads
 * "(pharmacy or drugstore)". Groups without tags add nothing.
 */
export const describeChainTags = (chain: I_GroupTags[], nameOf: (tagId: string) => string) => {
  const terms = chain
    .filter(group => group.tag_ids.length > 0)
    .map(group => {
      const names = group.tag_ids.map(nameOf);
      if (names.length === 1) return { text: names[0], isAlternative: false };
      return group.match === 'all'
        ? { text: names.join(' + '), isAlternative: false }
        : { text: names.join(' or '), isAlternative: true };
    });

  // Parentheses only matter when an alternative sits next to other terms
  return terms
    .map(term => (term.isAlternative && terms.length > 1 ? `(${term.text})` : term.text))
    .join(' + ');
};

/**
 * The Transactions filter listing the same expenses as the group at the end of `chain`, or null
 * when no single filter can: folders, and chains mixing an "any" group with other groups.
 */
export const getChainTransactionsFilter = (
  chain: I_CashflowViewGroupResponse[]
): { tag_ids: string[]; tag_match: T_CashflowViewGroupMatch } | null => {
  const group = chain[chain.length - 1];
  if (!group?.match) return null;

  // Folders pass their parent's expenses through, so only groups with tags narrow
  const withTags = chain.filter(link => link.match !== null);
  // A group whose tags were all deleted matches nothing; no filter says that
  if (withTags.some(link => link.tag_ids.length === 0)) return null;
  if (withTags.length === 1) return { tag_ids: group.tag_ids, tag_match: group.match };

  const canCombine = withTags.every(link => link.match === 'all' || link.tag_ids.length === 1);
  if (!canCombine) return null;
  return { tag_ids: [...new Set(withTags.flatMap(link => link.tag_ids))], tag_match: 'all' };
};

/**
 * One step into a view's breakdown: into a group (by its key, see `indexGroupKeys`, so the
 * step survives saving the view), or into a line that lists its expenses: one of a group's tag
 * lines, a group's "Other", or "Not in any group".
 */
export type T_BreakdownStep =
  | { kind: 'group'; key: string }
  | { kind: 'tag'; tagId: string }
  | { kind: 'other' }
  | { kind: 'ungrouped' };

export type T_BreakdownLineStep = Exclude<T_BreakdownStep, { kind: 'group' }>;

export interface I_BreakdownLocation {
  // The groups stepped into, from the top-level group down
  chain: I_CashflowViewGroupResponse[];
  // Set when the last step is a line that lists its expenses
  line: T_BreakdownLineStep | null;
  // How many steps of the path still exist: a saved view can lose or rename groups
  validSteps: number;
}

/** Where a breakdown path leads in the view's current groups, up to its last valid step. */
export const resolveBreakdownPath = (
  groups: I_CashflowViewGroupResponse[],
  path: T_BreakdownStep[]
): I_BreakdownLocation => {
  const keys = indexGroupKeys(groups);
  const chain: I_CashflowViewGroupResponse[] = [];
  let siblings = groups;

  for (const [index, step] of path.entries()) {
    if (step.kind === 'group') {
      const group = siblings.find(sibling => keys.get(sibling.id) === step.key);
      if (!group) return { chain, line: null, validSteps: index };
      chain.push(group);
      siblings = group.groups;
      continue;
    }

    // A line is always the last step
    const parent = chain[chain.length - 1];
    const lineExists =
      step.kind === 'ungrouped'
        ? chain.length === 0
        : step.kind === 'tag'
          ? Boolean(parent && splitsByTag(parent) && parent.tag_ids.includes(step.tagId))
          : Boolean(parent && parent.tag_ids.length > 0 && parent.groups.length > 0);
    return lineExists
      ? { chain, line: step, validSteps: index + 1 }
      : { chain, line: null, validSteps: index };
  }

  return { chain, line: null, validSteps: path.length };
};

const flattenSummaryGroups = (
  groups: I_CashflowViewGroupSummaryResponse[]
): I_CashflowViewGroupSummaryResponse[] =>
  groups.flatMap(group => [group, ...flattenSummaryGroups(group.groups)]);

// Browser storage can be unavailable (private mode, blocked storage); fall back silently
export const readLastViewId = (): string | null => {
  try {
    return window.localStorage.getItem(LAST_VIEW_STORAGE_KEY);
  } catch {
    return null;
  }
};

export const saveLastViewId = (viewId: string) => {
  try {
    window.localStorage.setItem(LAST_VIEW_STORAGE_KEY, viewId);
  } catch {
    // Not critical: Cashflow just opens the first view next time
  }
};

/** Keys (see `indexGroupKeys`) of the groups left open in a view, in this browser. */
export const readOpenGroupKeys = (viewId: string): string[] => {
  try {
    const stored: unknown = JSON.parse(
      window.localStorage.getItem(toOpenGroupsStorageKey(viewId)) ?? '[]'
    );
    return Array.isArray(stored)
      ? stored.filter((key): key is string => typeof key === 'string')
      : [];
  } catch {
    return [];
  }
};

export const saveOpenGroupKeys = (viewId: string, keys: string[]) => {
  try {
    if (keys.length === 0) window.localStorage.removeItem(toOpenGroupsStorageKey(viewId));
    else window.localStorage.setItem(toOpenGroupsStorageKey(viewId), JSON.stringify(keys));
  } catch {
    // Not critical: the view just opens with its groups closed next time
  }
};
