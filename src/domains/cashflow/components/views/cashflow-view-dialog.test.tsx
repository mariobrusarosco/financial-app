import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { server } from '@/domains/testing/msw/server';
import {
  fireEvent,
  render,
  screen,
  userEvent,
  waitFor,
  within,
} from '@/domains/testing/render-utils';
import type { I_Tag } from '@/domains/tags/types/types-and-interfaces';
import type {
  I_CashflowViewGroupResponse,
  I_CashflowViewResponse,
  I_CashflowViewUpdatePayload,
} from '@/domains/cashflow/types/index';
import { CashflowViewDialog } from './cashflow-view-dialog';

const HEALTH_PLAN = 'Health Plan';
const PHARMACY_SHOWS = 'Expenses tagged personal + pharmacy';

const buildTag = (id: string, name: string): I_Tag => ({
  id,
  user_id: 'user',
  name,
  display_order: 0,
  is_active: true,
  icon: null,
  bg_color: null,
  icon_color: null,
  created_at: '',
  updated_at: '',
});

const tagGroup = (
  id: string,
  name: string,
  tagIds: string[],
  groups: I_CashflowViewGroupResponse[] = []
): I_CashflowViewGroupResponse => ({ id, name, match: 'any', tag_ids: tagIds, groups });

const folder = (
  id: string,
  name: string,
  groups: I_CashflowViewGroupResponse[]
): I_CashflowViewGroupResponse => ({ id, name, match: null, tag_ids: [], groups });

const TAGS = [
  buildTag('t-personal', 'personal'),
  buildTag('t-pharmacy', 'pharmacy'),
  buildTag('t-health-plan', 'health-plan'),
];

// Myself (personal) › Health (no tags) › Pharmacy, Health Plan
const BY_PERSON: I_CashflowViewResponse = {
  id: 'by-person',
  name: 'By Person',
  display_order: 0,
  created_at: '',
  updated_at: '',
  groups: [
    tagGroup(
      'myself',
      'Myself',
      ['t-personal'],
      [
        folder('health', 'Health', [
          tagGroup('pharmacy', 'Pharmacy', ['t-pharmacy']),
          tagGroup('plan', HEALTH_PLAN, ['t-health-plan']),
        ]),
      ]
    ),
  ],
};

const renderDialog = async () => {
  const savedPayloads: I_CashflowViewUpdatePayload[] = [];
  server.use(
    http.get('*/tags', () => HttpResponse.json(TAGS)),
    http.get('*/cashflow/views', () => HttpResponse.json([BY_PERSON])),
    http.patch('*/cashflow/views/:viewId', async ({ request }) => {
      savedPayloads.push((await request.json()) as I_CashflowViewUpdatePayload);
      return HttpResponse.json(BY_PERSON);
    })
  );
  render(<CashflowViewDialog open onOpenChange={vi.fn()} view={BY_PERSON} />);
  // The dialog shows up after the first render
  await screen.findByRole('list', { name: 'Groups' });
  return { user: userEvent.setup(), savedPayloads };
};

// The details panel edits one group at a time
const groupNameField = () => screen.getByRole('textbox', { name: 'Group name' });

const tree = () => within(screen.getByRole('list', { name: 'Groups' }));

// Names in the tree, top to bottom
const treeNames = () =>
  tree()
    .getAllByRole('button')
    .map(button => button.textContent);

const selectGroup = async (user: ReturnType<typeof userEvent.setup>, groupName: string) =>
  user.click(tree().getByRole('button', { name: groupName }));

// user-event's click doesn't submit this form (create-account.test.tsx works around the same)
const clickSave = () => fireEvent.click(screen.getByRole('button', { name: 'Save view' }));

describe('CashflowViewDialog', () => {
  it('opens on the first group and explains what the selected group shows', async () => {
    const { user } = await renderDialog();

    expect(groupNameField()).toHaveValue('Myself');
    expect(await screen.findByText('Expenses tagged personal')).toBeInTheDocument();

    await selectGroup(user, 'Health');
    expect(
      screen.getByText('The expenses of the groups inside it, each counted once')
    ).toBeInTheDocument();
    expect(screen.getByText('No tags: it holds the groups inside it.')).toBeInTheDocument();

    await selectGroup(user, 'Pharmacy');
    expect(screen.getByText(PHARMACY_SHOWS)).toBeInTheDocument();
    expect(screen.getByText('Includes the tags of the groups above it.')).toBeInTheDocument();
    expect(screen.getByText('Myself › Health ›')).toBeInTheDocument();
  });

  it('moves a group down, out of its parent, and back into the group above', async () => {
    const { user } = await renderDialog();
    await selectGroup(user, 'Pharmacy');

    await user.click(screen.getByRole('button', { name: 'Move down' }));
    expect(treeNames()).toEqual(['Myself', 'Health', HEALTH_PLAN, 'Pharmacy']);

    await user.click(screen.getByRole('button', { name: 'Move out of Health' }));
    expect(screen.getByText('Myself ›')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Move into Health' }));
    expect(screen.getByText('Myself › Health ›')).toBeInTheDocument();
    expect(treeNames()).toEqual(['Myself', 'Health', HEALTH_PLAN, 'Pharmacy']);
  });

  it('says what is missing instead of saving an incomplete group', async () => {
    const { user, savedPayloads } = await renderDialog();
    await screen.findByText('Expenses tagged personal');

    await user.click(screen.getByRole('button', { name: 'Add group inside' }));
    const newGroupName = groupNameField();
    await waitFor(() => expect(newGroupName).toHaveFocus());
    expect(newGroupName).toHaveValue('');
    expect(screen.getByText('Myself ›')).toBeInTheDocument();
    expect(screen.getByText('Add tags or a group inside.')).toBeInTheDocument();

    clickSave();

    expect(screen.getByText('Name this group')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('1 group needs attention');
    expect(tree().getByRole('button', { name: 'Untitled group (needs attention)' })).toBeVisible();
    expect(newGroupName).toHaveFocus();
    expect(savedPayloads).toEqual([]);
  });

  it('deletes a group and moves on to the one below it', async () => {
    const { user } = await renderDialog();
    await selectGroup(user, 'Pharmacy');

    await user.click(screen.getByRole('button', { name: 'Delete group' }));

    expect(treeNames()).toEqual(['Myself', 'Health', HEALTH_PLAN]);
    expect(groupNameField()).toHaveValue(HEALTH_PLAN);
  });

  it('saves the rearranged tree', async () => {
    const { user, savedPayloads } = await renderDialog();
    await selectGroup(user, HEALTH_PLAN);

    await user.click(screen.getByRole('button', { name: 'Move up' }));
    clickSave();

    await waitFor(() => expect(savedPayloads).toHaveLength(1));
    const [payload] = savedPayloads;
    expect(payload.name).toBeUndefined();
    expect(payload.groups?.[0].groups[0].groups.map(group => group.name)).toEqual([
      HEALTH_PLAN,
      'Pharmacy',
    ]);
  });
});
