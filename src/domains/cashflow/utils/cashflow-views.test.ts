import { beforeEach, describe, expect, it } from 'vitest';
import type {
  I_CashflowViewGroupResponse,
  I_CashflowViewResponse,
} from '@/domains/cashflow/types/index';
import {
  describeChainTags,
  findViewGroupsUsingTag,
  getChainTransactionsFilter,
  indexGroupKeys,
  indexLandingSpotNames,
  indexSummaryTotals,
  listParentGroupKeys,
  listViewGroups,
  readOpenGroupKeys,
  resolveBreakdownPath,
  resolveSelectedViewId,
  saveOpenGroupKeys,
  splitsByTag,
} from './cashflow-views';

const buildView = (overrides: Partial<I_CashflowViewResponse>): I_CashflowViewResponse => ({
  id: 'view',
  name: 'View',
  display_order: 0,
  groups: [],
  created_at: '',
  updated_at: '',
  ...overrides,
});

const tagGroup = (id: string, name: string, tagIds: string[]): I_CashflowViewGroupResponse => ({
  id,
  name,
  match: 'any',
  tag_ids: tagIds,
  groups: [],
});

const folder = (
  id: string,
  name: string,
  groups: I_CashflowViewGroupResponse[]
): I_CashflowViewGroupResponse => ({ id, name, match: null, tag_ids: [], groups });

const PERSONAL_TAG = 't-personal';
const PHARMACY_TAG = 't-pharmacy';
const DRUGSTORE_TAG = 't-drugstore';
const PHARMACY_GROUP_ID = 'g-pharmacy';

const BY_KIND = buildView({
  id: 'by-kind',
  name: 'By kind',
  groups: [
    tagGroup('g-rent', 'Rent', ['t-family', PERSONAL_TAG]),
    tagGroup('g-food', 'Food', ['t-food']),
  ],
});
const BY_PERSON = buildView({
  id: 'by-person',
  name: 'By person',
  groups: [tagGroup('g-family', 'Family', ['t-rent', 't-food'])],
});
const MAINTENANCE_ID = 'g-maintenance';
const MONTHLY = buildView({
  id: 'monthly',
  name: 'Monthly',
  groups: [
    folder('g-home', 'Home', [
      tagGroup('g-bills', 'Bills', ['t-rent', 't-water']),
      tagGroup(MAINTENANCE_ID, 'Maintenance', ['t-plumber']),
    ]),
  ],
});
const VIEWS = [BY_KIND, BY_PERSON];

describe('resolveSelectedViewId', () => {
  it('reopens the last used view when it still exists', () => {
    expect(resolveSelectedViewId(VIEWS, 'by-person')).toBe('by-person');
  });

  it('falls back to the first view', () => {
    expect(resolveSelectedViewId(VIEWS, 'deleted-view')).toBe('by-kind');
    expect(resolveSelectedViewId(VIEWS, null)).toBe('by-kind');
  });

  it('returns nothing when there are no views', () => {
    expect(resolveSelectedViewId([], 'by-kind')).toBeUndefined();
  });
});

describe('findViewGroupsUsingTag', () => {
  it('lists every view group containing the tag', () => {
    expect(findViewGroupsUsingTag(VIEWS, 't-food')).toEqual([
      { viewName: 'By kind', groupName: 'Food' },
      { viewName: 'By person', groupName: 'Family' },
    ]);
  });

  it('returns an empty list when no group uses the tag', () => {
    expect(findViewGroupsUsingTag(VIEWS, 't-unused')).toEqual([]);
  });

  it('names a nested group by its path', () => {
    expect(findViewGroupsUsingTag([MONTHLY], 't-water')).toEqual([
      { viewName: 'Monthly', groupName: 'Home › Bills' },
    ]);
  });
});

describe('listViewGroups', () => {
  it('lists parents before their groups, each with its path', () => {
    expect(listViewGroups(MONTHLY.groups).map(({ group, path }) => [group.id, path])).toEqual([
      ['g-home', 'Home'],
      ['g-bills', 'Home › Bills'],
      [MAINTENANCE_ID, 'Home › Maintenance'],
    ]);
  });
});

describe('indexSummaryTotals', () => {
  it('indexes every level by id, as numbers, with its "Other" and tag lines', () => {
    const totals = indexSummaryTotals([
      {
        group_id: 'g-health',
        total: '2725.00',
        count: 7,
        other: { total: '60.00', count: 1 },
        tags: [],
        groups: [
          {
            group_id: 'g-mine',
            total: '788.00',
            count: 2,
            other: null,
            tags: [],
            groups: [
              {
                group_id: PHARMACY_GROUP_ID,
                total: '95.00',
                count: 1,
                other: null,
                tags: [
                  { tag_id: PHARMACY_TAG, total: '70.00', count: 1 },
                  { tag_id: DRUGSTORE_TAG, total: '95.00', count: 1 },
                ],
                groups: [],
              },
            ],
          },
        ],
      },
    ]);

    expect(totals.get('g-health')).toEqual({
      total: 2725,
      count: 7,
      other: { total: 60, count: 1 },
      tags: [],
    });
    expect(totals.get(PHARMACY_GROUP_ID)).toEqual({
      total: 95,
      count: 1,
      other: null,
      tags: [
        { tagId: PHARMACY_TAG, total: 70, count: 1 },
        { tagId: DRUGSTORE_TAG, total: 95, count: 1 },
      ],
    });
    expect(totals.size).toBe(3);
  });
});

describe('splitsByTag', () => {
  it('splits a group matching any of several tags, with no groups inside', () => {
    expect(splitsByTag(tagGroup('g-home', 'Home', ['t-home', 't-bills']))).toBe(true);
  });

  it('does not split one tag, "all", or a group with groups inside', () => {
    const home = tagGroup('g-home', 'Home', ['t-home', 't-bills']);

    expect(splitsByTag(tagGroup('g-food', 'Food', ['t-food']))).toBe(false);
    expect(splitsByTag({ ...home, match: 'all' })).toBe(false);
    expect(splitsByTag({ ...home, groups: [tagGroup('g-bills', 'Bills', ['t-bills'])] })).toBe(
      false
    );
  });
});

// Health [health] › Mine [personal] › Pharmacy [pharmacy]
const tagged = (
  id: string,
  tagIds: string[],
  match: 'any' | 'all' = 'any',
  groups: I_CashflowViewGroupResponse[] = []
): I_CashflowViewGroupResponse => ({ id, name: id, match, tag_ids: tagIds, groups });
const HEALTH = tagged('health', ['t-health']);
const MINE = tagged('mine', [PERSONAL_TAG]);
const PHARMACY = tagged('pharmacy', [PHARMACY_TAG]);
const DRUGS = tagged('drugs', [PHARMACY_TAG, DRUGSTORE_TAG]);
const FOLDER = folder('folder', 'Folder', []);
const nameOf = (tagId: string) => tagId.replace('t-', '');

describe('describeChainTags', () => {
  it('joins the tags of every group in the chain', () => {
    expect(describeChainTags([HEALTH, MINE, PHARMACY], nameOf)).toBe(
      'health + personal + pharmacy'
    );
  });

  it('reads an "any" group with several tags as alternatives', () => {
    expect(describeChainTags([HEALTH, DRUGS], nameOf)).toBe('health + (pharmacy or drugstore)');
    expect(describeChainTags([DRUGS], nameOf)).toBe('pharmacy or drugstore');
  });

  it('reads an "all" group with several tags as one combination', () => {
    expect(describeChainTags([{ ...DRUGS, match: 'all' }], nameOf)).toBe('pharmacy + drugstore');
  });

  it('skips groups without tags', () => {
    expect(describeChainTags([FOLDER, MINE], nameOf)).toBe('personal');
  });
});

describe('getChainTransactionsFilter', () => {
  it('combines the tags of every group with tags', () => {
    expect(getChainTransactionsFilter([HEALTH, FOLDER, MINE, PHARMACY])).toEqual({
      tag_ids: ['t-health', PERSONAL_TAG, PHARMACY_TAG],
      tag_match: 'all',
    });
  });

  it("keeps a lone group's own match", () => {
    expect(getChainTransactionsFilter([FOLDER, DRUGS])).toEqual({
      tag_ids: [PHARMACY_TAG, DRUGSTORE_TAG],
      tag_match: 'any',
    });
  });

  it('has no filter for folders or "any" groups combined with others', () => {
    expect(getChainTransactionsFilter([HEALTH, FOLDER])).toBeNull();
    expect(getChainTransactionsFilter([HEALTH, DRUGS])).toBeNull();
  });

  it('has no filter when a group lost all its tags', () => {
    expect(getChainTransactionsFilter([tagged('empty', []), MINE])).toBeNull();
  });
});

describe('indexLandingSpotNames', () => {
  it('names a group with groups inside it by its "Other" line', () => {
    const names = indexLandingSpotNames([{ ...HEALTH, name: 'Health', groups: [MINE] }]);

    expect(names.get('health')).toBe('Health › Other');
    expect(names.get('mine')).toBe('Health › mine');
  });
});

describe('indexGroupKeys', () => {
  it('keys groups by their path of names, so keys survive the new ids of a save', () => {
    const keys = indexGroupKeys(MONTHLY.groups);
    const savedKeys = indexGroupKeys([
      folder('new-home', 'Home', [tagGroup('new-bills', 'Bills', ['t-rent', 't-water'])]),
    ]);

    expect(savedKeys.get('new-home')).toBe(keys.get('g-home'));
    expect(savedKeys.get('new-bills')).toBe(keys.get('g-bills'));
  });

  it('tells same-named groups apart by their parents and their order', () => {
    const keys = indexGroupKeys([
      folder('mother', 'Mother', [tagGroup('mother-pharmacy', 'Pharmacy', [PHARMACY_TAG])]),
      folder('mine', 'Mine', [tagGroup('mine-pharmacy', 'Pharmacy', [PHARMACY_TAG])]),
      tagGroup('first-misc', 'Misc', ['t-gifts']),
      tagGroup('second-misc', 'Misc', ['t-fees']),
    ]);

    expect(new Set(keys.values()).size).toBe(6);
  });
});

describe('listParentGroupKeys', () => {
  it('lists the groups that open into other lines: groups inside, or one per tag', () => {
    const keys = indexGroupKeys(MONTHLY.groups);

    // Home has groups inside; Bills (any of rent, water) splits by tag; Maintenance does neither
    expect(listParentGroupKeys(MONTHLY.groups)).toEqual([keys.get('g-home'), keys.get('g-bills')]);
  });
});

describe('open group keys', () => {
  const VIEW_ID = 'by-person';

  beforeEach(() => window.localStorage.clear());

  it('remembers the open groups of each view', () => {
    saveOpenGroupKeys(VIEW_ID, ['home', 'health']);

    expect(readOpenGroupKeys(VIEW_ID)).toEqual(['home', 'health']);
    expect(readOpenGroupKeys('by-kind')).toEqual([]);
  });

  it('forgets a view once none of its groups is open', () => {
    saveOpenGroupKeys(VIEW_ID, ['home']);
    saveOpenGroupKeys(VIEW_ID, []);

    expect(window.localStorage.length).toBe(0);
  });

  it('ignores a stored value it cannot read', () => {
    window.localStorage.setItem(`cashflow:open-groups:${VIEW_ID}`, 'not json');

    expect(readOpenGroupKeys(VIEW_ID)).toEqual([]);
  });
});

describe('resolveBreakdownPath', () => {
  // Home (home or bills) › Condo; Health (folder) › Pharmacy
  const condo = tagGroup('g-condo', 'Condo', ['t-condo']);
  const home: I_CashflowViewGroupResponse = {
    ...tagGroup('g-home', 'Home', ['t-home', 't-bills']),
    groups: [condo],
  };
  const pharmacy = tagGroup(PHARMACY_GROUP_ID, 'Pharmacy', [PHARMACY_TAG, DRUGSTORE_TAG]);
  const health = folder('g-health', 'Health', [pharmacy]);
  const groups = [home, health];
  const keys = indexGroupKeys(groups);
  const stepInto = (groupId: string) => ({ kind: 'group' as const, key: keys.get(groupId)! });

  it('follows groups down by their keys', () => {
    const location = resolveBreakdownPath(groups, [stepInto('g-home'), stepInto('g-condo')]);
    expect(location.chain.map(group => group.name)).toEqual(['Home', 'Condo']);
    expect(location.line).toBeNull();
    expect(location.validSteps).toBe(2);
  });

  it('ends on a line that lists its expenses', () => {
    expect(resolveBreakdownPath(groups, [stepInto('g-home'), { kind: 'other' }]).line).toEqual({
      kind: 'other',
    });
    expect(
      resolveBreakdownPath(groups, [
        stepInto('g-health'),
        stepInto(PHARMACY_GROUP_ID),
        { kind: 'tag', tagId: DRUGSTORE_TAG },
      ]).line
    ).toEqual({ kind: 'tag', tagId: DRUGSTORE_TAG });
    expect(resolveBreakdownPath(groups, [{ kind: 'ungrouped' }]).line).toEqual({
      kind: 'ungrouped',
    });
  });

  it('stops at the last step that still exists', () => {
    const renamed = [{ ...home, name: 'House' }, health];
    expect(resolveBreakdownPath(renamed, [stepInto('g-home'), stepInto('g-condo')])).toEqual({
      chain: [],
      line: null,
      validSteps: 0,
    });
    // A folder has no "Other"
    expect(resolveBreakdownPath(groups, [stepInto('g-health'), { kind: 'other' }])).toEqual({
      chain: [health],
      line: null,
      validSteps: 1,
    });
  });
});
