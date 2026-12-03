import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { server } from '@/domains/testing/msw/server';
import { fireEvent, render, screen, userEvent, waitFor } from '@/domains/testing/render-utils';
import type { I_Tag } from '@/domains/tags/types/types-and-interfaces';
import type {
  I_CashflowViewGroupResponse,
  I_CashflowViewResponse,
  I_CashflowViewUpdatePayload,
} from '@/domains/cashflow/types/index';
import { CashflowViewEditor } from './cashflow-view-editor';

const HEALTH_PLAN = 'Health Plan';
const MOVE_PHARMACY_OUT = 'Move Pharmacy out of Health';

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

const renderEditor = async () => {
  const savedPayloads: I_CashflowViewUpdatePayload[] = [];
  const onDone = vi.fn();
  server.use(
    http.get('*/tags', () => HttpResponse.json(TAGS)),
    http.get('*/tags/search', () => HttpResponse.json(TAGS)),
    http.get('*/cashflow/views', () => HttpResponse.json([BY_PERSON])),
    http.patch('*/cashflow/views/:viewId', async ({ request }) => {
      savedPayloads.push((await request.json()) as I_CashflowViewUpdatePayload);
      return HttpResponse.json(BY_PERSON);
    })
  );
  render(<CashflowViewEditor view={BY_PERSON} onDone={onDone} />);
  // The editor shows up after the first render
  await screen.findByRole('list', { name: 'Groups' });
  return { user: userEvent.setup(), savedPayloads, onDone };
};

// Each line's name field, top to bottom
const groupNameFields = () => screen.getAllByRole('textbox', { name: 'Group name' });
const groupNames = () => groupNameFields().map(input => (input as HTMLInputElement).value);

// A line's actions are icon buttons, named after their group
const clickAction = async (user: ReturnType<typeof userEvent.setup>, label: string) =>
  user.click(screen.getByRole('button', { name: label }));

// user-event's click doesn't submit this form (create-account.test.tsx works around the same)
const clickSave = () => fireEvent.click(screen.getByRole('button', { name: 'Save view' }));

describe('CashflowViewEditor', () => {
  it('shows every group as an editable line, with its tags', async () => {
    await renderEditor();

    expect(groupNames()).toEqual(['Myself', 'Health', 'Pharmacy', HEALTH_PLAN]);
    expect(
      await screen.findByRole('button', { name: 'Tags of Pharmacy: pharmacy' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add tags to Health' })).toBeInTheDocument();
  });

  it('explains what a group shows in its tags popover', async () => {
    const { user } = await renderEditor();

    await user.click(await screen.findByRole('button', { name: 'Tags of Pharmacy: pharmacy' }));

    expect(await screen.findByText('Expenses tagged personal + pharmacy')).toBeInTheDocument();
    expect(screen.getByText('Includes the tags of the groups above it.')).toBeInTheDocument();
  });

  it('moves a group down, out of its parent, and back into the group above', async () => {
    const { user } = await renderEditor();

    await clickAction(user, 'Move Pharmacy down');
    expect(groupNames()).toEqual(['Myself', 'Health', HEALTH_PLAN, 'Pharmacy']);

    await clickAction(user, MOVE_PHARMACY_OUT);
    expect(screen.queryByRole('button', { name: MOVE_PHARMACY_OUT })).toBeNull();

    await clickAction(user, 'Move Pharmacy into Health');
    expect(groupNames()).toEqual(['Myself', 'Health', HEALTH_PLAN, 'Pharmacy']);
    expect(screen.getByRole('button', { name: MOVE_PHARMACY_OUT })).toBeInTheDocument();
  });

  it('says what is missing instead of saving an incomplete group', async () => {
    const { user, savedPayloads } = await renderEditor();

    await clickAction(user, 'Add group inside Myself');
    const newGroupName = groupNameFields()[4];
    await waitFor(() => expect(newGroupName).toHaveFocus());

    clickSave();

    expect(screen.getByText('Name this group')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('1 group needs attention');
    expect(newGroupName).toHaveFocus();
    expect(savedPayloads).toEqual([]);
  });

  it('deletes a group and the groups inside it', async () => {
    const { user } = await renderEditor();

    await clickAction(user, 'Delete Health with the 2 inside');

    expect(groupNames()).toEqual(['Myself']);
  });

  it('saves the renamed and rearranged tree, then leaves edit mode', async () => {
    const { user, savedPayloads, onDone } = await renderEditor();

    await clickAction(user, `Move ${HEALTH_PLAN} up`);
    const [myselfName] = groupNameFields();
    await user.clear(myselfName);
    await user.type(myselfName, 'Me');
    clickSave();

    await waitFor(() => expect(savedPayloads).toHaveLength(1));
    const [payload] = savedPayloads;
    expect(payload.name).toBeUndefined();
    expect(payload.groups?.[0].name).toBe('Me');
    expect(payload.groups?.[0].groups[0].groups.map(group => group.name)).toEqual([
      HEALTH_PLAN,
      'Pharmacy',
    ]);
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it('leaves edit mode without a request when nothing changed', async () => {
    const { savedPayloads, onDone } = await renderEditor();

    clickSave();

    expect(onDone).toHaveBeenCalled();
    expect(savedPayloads).toEqual([]);
  });
});
