import type {
  I_CashflowViewGroupPayload,
  I_CashflowViewGroupResponse,
  T_CashflowViewGroupMatch,
} from '@/domains/cashflow/types/index';
import { MAX_GROUP_DEPTH } from '@/domains/cashflow/utils/cashflow-views';

/** A group while the view editor is open. Sent to the API as a full tree on save. */
export interface I_DraftGroup {
  // Stable React key while editing
  key: string;
  name: string;
  // Used while the group has tags; kept without tags, in case some are added back
  match: T_CashflowViewGroupMatch;
  tag_ids: string[];
  groups: I_DraftGroup[];
}

// Where a moved group lands, next to `target` or as its last group inside
export type T_DropPosition = 'before' | 'after' | 'inside';

export const NEEDS_TAGS_OR_GROUPS = 'Add tags or a group inside';

export const toGroupInputId = (key: string) => `cashflow-view-group-${key}`;

let draftGroupCounter = 0;

export const createDraftGroup = (group?: Partial<I_CashflowViewGroupResponse>): I_DraftGroup => ({
  key: `group-${draftGroupCounter++}`,
  name: group?.name ?? '',
  match: group?.match ?? 'any',
  tag_ids: group?.tag_ids ?? [],
  groups: (group?.groups ?? []).map(createDraftGroup),
});

/** What a group still needs before the view can be saved, or null when it's complete. */
export const getGroupProblem = (group: I_DraftGroup) => {
  if (group.name.trim().length === 0) return 'Name this group';
  if (group.tag_ids.length === 0 && group.groups.length === 0) return NEEDS_TAGS_OR_GROUPS;
  return null;
};

/** Every group at any level, parents first (the order the tree shows them in). */
export const listDraftGroups = (groups: I_DraftGroup[]): I_DraftGroup[] =>
  groups.flatMap(group => [group, ...listDraftGroups(group.groups)]);

/** The group with `key` and its parents, from its top-level group down to it; null if missing. */
export const findDraftGroupChain = (groups: I_DraftGroup[], key: string): I_DraftGroup[] | null => {
  for (const group of groups) {
    if (group.key === key) return [group];
    const chain = findDraftGroupChain(group.groups, key);
    if (chain) return [group, ...chain];
  }
  return null;
};

/** Levels a group takes up, counting the deepest group inside it. */
export const getGroupHeight = (group: I_DraftGroup): number =>
  1 + Math.max(0, ...group.groups.map(getGroupHeight));

/** Replaces the group with `key` (at any level) by what `update` returns; null removes it. */
export const replaceDraftGroup = (
  groups: I_DraftGroup[],
  key: string,
  update: (group: I_DraftGroup) => I_DraftGroup | null
): I_DraftGroup[] =>
  groups.flatMap(group => {
    if (group.key !== key) {
      return [{ ...group, groups: replaceDraftGroup(group.groups, key, update) }];
    }
    const updated = update(group);
    return updated ? [updated] : [];
  });

// Replaces the list holding the group with `key` (at any level) by what `update` returns
const updateSiblingsOf = (
  groups: I_DraftGroup[],
  key: string,
  update: (siblings: I_DraftGroup[], index: number) => I_DraftGroup[]
): I_DraftGroup[] => {
  const index = groups.findIndex(group => group.key === key);
  if (index >= 0) return update(groups, index);
  return groups.map(group => ({ ...group, groups: updateSiblingsOf(group.groups, key, update) }));
};

/**
 * Whether the group with `key` can land at `position` of `targetKey`: never into itself or a
 * group inside it, and never deeper than the depth limit (counting the groups it carries along).
 */
export const canMoveGroupTo = (
  groups: I_DraftGroup[],
  key: string,
  targetKey: string,
  position: T_DropPosition
) => {
  if (key === targetKey) return false;
  const movedChain = findDraftGroupChain(groups, key);
  const targetChain = findDraftGroupChain(groups, targetKey);
  if (!movedChain || !targetChain) return false;
  if (targetChain.some(group => group.key === key)) return false;

  const moved = movedChain[movedChain.length - 1];
  const newLevel = targetChain.length + (position === 'inside' ? 1 : 0);
  return newLevel + getGroupHeight(moved) - 1 <= MAX_GROUP_DEPTH;
};

/** Moves the group with `key` (and the groups inside it) to `position` of `targetKey`. */
export const moveGroupTo = (
  groups: I_DraftGroup[],
  key: string,
  targetKey: string,
  position: T_DropPosition
): I_DraftGroup[] => {
  if (!canMoveGroupTo(groups, key, targetKey, position)) return groups;
  const movedChain = findDraftGroupChain(groups, key);
  const moved = movedChain?.[movedChain.length - 1];
  if (!moved) return groups;

  const withoutMoved = replaceDraftGroup(groups, key, () => null);
  if (position === 'inside') {
    return replaceDraftGroup(withoutMoved, targetKey, target => ({
      ...target,
      groups: [...target.groups, moved],
    }));
  }
  return updateSiblingsOf(withoutMoved, targetKey, (siblings, index) => {
    const at = position === 'before' ? index : index + 1;
    return [...siblings.slice(0, at), moved, ...siblings.slice(at)];
  });
};

export const toGroupsPayload = (groups: I_DraftGroup[]): I_CashflowViewGroupPayload[] =>
  groups.map(group => ({
    name: group.name.trim(),
    // The API stores no match on a group without tags
    match: group.tag_ids.length > 0 ? group.match : null,
    tag_ids: group.tag_ids,
    groups: toGroupsPayload(group.groups),
  }));

export const haveSameGroups = (
  left: I_CashflowViewGroupPayload[],
  right: I_CashflowViewGroupPayload[]
): boolean =>
  left.length === right.length &&
  left.every(
    (group, index) =>
      group.name === right[index].name &&
      group.match === right[index].match &&
      group.tag_ids.length === right[index].tag_ids.length &&
      group.tag_ids.every((tagId, tagIndex) => tagId === right[index].tag_ids[tagIndex]) &&
      haveSameGroups(group.groups, right[index].groups)
  );
