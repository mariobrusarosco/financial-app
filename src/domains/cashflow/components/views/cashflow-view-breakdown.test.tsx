import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { server } from '@/domains/testing/msw/server';
import { render, screen, userEvent, within } from '@/domains/testing/render-utils';
import type { I_Tag } from '@/domains/tags/types/types-and-interfaces';
import type {
  I_CashflowViewGroupResponse,
  I_CashflowViewGroupSummaryResponse,
  I_CashflowViewResponse,
  I_CashflowViewSummaryResponse,
} from '@/domains/cashflow/types/index';
import { CashflowViewBreakdown } from './cashflow-view-breakdown';

const NOVEMBER = { from: '2026-11-01', to: '2026-11-30' };
const OCTOBER_START = '2026-10-01';
const GROUPS_LIST = 'Groups in Default';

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

// Food (food) · Home (home) › Condo (condo)
const VIEW: I_CashflowViewResponse = {
  id: 'default',
  name: 'Default',
  display_order: 0,
  created_at: '',
  updated_at: '',
  groups: [
    tagGroup('food', 'Food', ['t-food']),
    tagGroup('home', 'Home', ['t-home'], [tagGroup('condo', 'Condo', ['t-condo'])]),
  ],
};

const groupSummary = (
  groupId: string,
  total: number,
  count: number,
  overrides: Partial<I_CashflowViewGroupSummaryResponse> = {}
): I_CashflowViewGroupSummaryResponse => ({
  group_id: groupId,
  total: total.toFixed(2),
  count,
  other: null,
  tags: [],
  groups: [],
  ...overrides,
});

const summary = (scale: number): I_CashflowViewSummaryResponse => ({
  groups: [
    groupSummary('food', 500 * scale, 5),
    groupSummary('home', 3000 * scale, 4, {
      other: { total: (1000 * scale).toFixed(2), count: 1 },
      groups: [groupSummary('condo', 2000 * scale, 3)],
    }),
  ],
  ungrouped: { total: (1500 * scale).toFixed(2), count: 6 },
});

const renderBreakdown = async () => {
  server.use(
    http.get('*/tags', () =>
      HttpResponse.json([
        buildTag('t-food', 'food'),
        buildTag('t-home', 'home'),
        buildTag('t-condo', 'condo'),
      ])
    ),
    // October spent half of November everywhere, so every line is up 100%
    http.get('*/cashflow/views/:viewId/summary', ({ request }) => {
      const isOctober = new URL(request.url).searchParams.get('date_from') === OCTOBER_START;
      return HttpResponse.json(summary(isOctober ? 0.5 : 1));
    }),
    http.get('*/cashflow', ({ request }) => {
      const isOctober = new URL(request.url).searchParams.get('date_from') === OCTOBER_START;
      return HttpResponse.json({
        total_income: '0',
        total_expenses: isOctober ? '2500.00' : '5000.00',
        net_cashflow: '0',
        savings_rate: 0,
        card_spending: null,
        monthly_data: [],
      });
    }),
    // A pharmacy run that's both food and condo
    http.get('*/cashflow/views/:viewId/overlaps', () =>
      HttpResponse.json([
        {
          transaction_id: 'tx-shared',
          description: 'Shared',
          amount: '50.00',
          date: '2026-11-03',
          group_ids: ['food', 'condo'],
        },
      ])
    ),
    http.get('*/cashflow/views/:viewId/groups/:groupId/transactions', () =>
      HttpResponse.json({
        data: [
          {
            id: 'tx-1',
            date: '2026-11-05',
            description: 'Condo fee',
            amount: '2000.00',
            account: { id: 'a', name: 'Checking' },
            credit_card: null,
          },
        ],
        meta: { total: 1, page: 1, per_page: 10, has_next: false, has_previous: false },
      })
    )
  );
  render(<CashflowViewBreakdown view={VIEW} {...NOVEMBER} onEdit={vi.fn()} />);
  await screen.findByRole('list', { name: GROUPS_LIST });
  return userEvent.setup();
};

// Each line's text, top to bottom
const lineTexts = (listName: string) =>
  within(screen.getByRole('list', { name: listName }))
    .getAllByRole('button')
    .map(button => button.textContent);

const details = (name: string) => within(screen.getByRole('region', { name: `About ${name}` }));

describe('CashflowViewBreakdown', () => {
  it('lists the groups biggest first, then the expenses in none of them', async () => {
    await renderBreakdown();

    const lines = lineTexts(GROUPS_LIST);
    expect(lines).toEqual([
      expect.stringMatching(/^Home\s*R\$\s3\.000,00$/),
      expect.stringMatching(/^Food\s*R\$\s500,00$/),
      expect.stringMatching(/^Not in any group\s*R\$\s1\.500,00$/),
    ]);
  });

  it('opens on the biggest group, with how it compares and what is inside it', async () => {
    await renderBreakdown();

    const home = details('Home');
    expect(home.getByText('Expenses tagged home')).toBeInTheDocument();
    expect(home.getByText('R$ 1.500,00 more than Oct')).toBeInTheDocument();
    expect(home.getByText(/4 expenses · R\$\s750,00 on average/)).toBeInTheDocument();
    expect(lineTexts('Lines in Home').map(text => text?.split('R$')[0].trim())).toEqual([
      'Condocondo',
      'Other in Home',
    ]);
    expect(await home.findByText('Condo fee')).toBeInTheDocument();
  });

  it('steps into a group inside the picked one, and back out', async () => {
    const user = await renderBreakdown();

    await user.click(
      within(screen.getByRole('list', { name: 'Lines in Home' })).getByRole('button', {
        name: /^Condo condo/,
      })
    );
    const condo = details('Condo');
    expect(condo.getByText('Expenses tagged home + condo')).toBeInTheDocument();

    const breadcrumb = condo.getByRole('navigation', { name: 'Breakdown level' });
    await user.click(within(breadcrumb).getByRole('button', { name: 'Home' }));
    expect(details('Home').getByText('Expenses tagged home')).toBeInTheDocument();
  });

  it('shows another group from the list, and the expenses it shares', async () => {
    const user = await renderBreakdown();
    expect(await screen.findByText(/1 expense is in more than one group/)).toBeInTheDocument();

    await user.click(
      within(screen.getByRole('list', { name: GROUPS_LIST })).getByRole('button', {
        name: /^Food/,
      })
    );

    expect(
      details('Food').getByText(/1 of these expenses is also in Home › Condo/)
    ).toBeInTheDocument();
  });
});
