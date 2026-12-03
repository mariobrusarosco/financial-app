import { describe, expect, it } from 'vitest';
import type { I_DraftGroup } from '@/domains/cashflow/utils/cashflow-view-drafts';
import { canMoveGroupTo, moveGroupTo } from '@/domains/cashflow/utils/cashflow-view-drafts';
import { MAX_GROUP_DEPTH } from '@/domains/cashflow/utils/cashflow-views';

const draft = (key: string, groups: I_DraftGroup[] = []): I_DraftGroup => ({
  key,
  name: key,
  match: 'any',
  tag_ids: ['tag'],
  groups,
});

// A sketch of the tree: "a(b,c)" is a with b and c inside it
const describeTree = (groups: I_DraftGroup[]): string =>
  groups
    .map(group =>
      group.groups.length > 0 ? `${group.key}(${describeTree(group.groups)})` : group.key
    )
    .join(',');

// health(pharmacy,plan),home
const TREE = [draft('health', [draft('pharmacy'), draft('plan')]), draft('home')];

// A chain of `levels` groups, each inside the previous one: level1 › level2 › …
const chainOf = (levels: number, level = 1): I_DraftGroup =>
  draft(`level${level}`, level < levels ? [chainOf(levels, level + 1)] : []);

describe('moveGroupTo', () => {
  it('moves a group before or after another one, at any level', () => {
    expect(describeTree(moveGroupTo(TREE, 'plan', 'pharmacy', 'before'))).toBe(
      'health(plan,pharmacy),home'
    );
    expect(describeTree(moveGroupTo(TREE, 'pharmacy', 'home', 'after'))).toBe(
      'health(plan),home,pharmacy'
    );
  });

  it('moves a group inside another one, as its last group', () => {
    expect(describeTree(moveGroupTo(TREE, 'home', 'health', 'inside'))).toBe(
      'health(pharmacy,plan,home)'
    );
  });

  it('carries the groups inside it along', () => {
    expect(describeTree(moveGroupTo(TREE, 'health', 'home', 'inside'))).toBe(
      'home(health(pharmacy,plan))'
    );
  });

  it('leaves the tree as it was for a move it does not allow', () => {
    expect(moveGroupTo(TREE, 'health', 'pharmacy', 'inside')).toBe(TREE);
  });
});

describe('canMoveGroupTo', () => {
  it('never moves a group onto itself or into a group inside it', () => {
    expect(canMoveGroupTo(TREE, 'health', 'health', 'after')).toBe(false);
    expect(canMoveGroupTo(TREE, 'health', 'pharmacy', 'before')).toBe(false);
    expect(canMoveGroupTo(TREE, 'health', 'pharmacy', 'inside')).toBe(false);
  });

  it('keeps the whole moved branch within the depth limit', () => {
    const deepest = `level${MAX_GROUP_DEPTH}`;
    const tree = [chainOf(MAX_GROUP_DEPTH), draft('home', [draft('kitchen')])];

    // A group without groups inside fits next to the deepest group, not inside it
    expect(canMoveGroupTo(tree, 'kitchen', deepest, 'before')).toBe(true);
    expect(canMoveGroupTo(tree, 'kitchen', deepest, 'inside')).toBe(false);
    // "home" brings "kitchen" one level further down
    expect(canMoveGroupTo(tree, 'home', `level${MAX_GROUP_DEPTH - 1}`, 'inside')).toBe(false);
    expect(canMoveGroupTo(tree, 'home', `level${MAX_GROUP_DEPTH - 2}`, 'inside')).toBe(true);
  });
});
