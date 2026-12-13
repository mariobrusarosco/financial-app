import { describe, expect, it } from 'vitest';
import type { I_TransactionResponse } from '@/domains/transactions/types/types-and-interfaces';
import type { I_SuggestionRowResponse, T_ReviewSection } from '../types/types-and-interfaces';
import {
  buildReviewSections,
  initialReview,
  shouldAskToTeach,
  toReviewRowPayload,
  type I_RowReview,
} from './import-review';

const suggestion = (
  key: string,
  section: T_ReviewSection,
  overrides: Partial<I_SuggestionRowResponse> = {}
): I_SuggestionRowResponse => ({
  key,
  understanding: {
    clean_text: 'uber do brasi',
    vendor_name: 'Uber',
    type_key: 'ride_hailing',
    payment_method: 'paypal',
    marketplace: null,
    seller: null,
    counterparty: 'business',
    special: null,
  },
  vendor: { id: 'uber', name: 'Uber', proposed_name: null, match: 'alias' },
  category: { id: 'rides', source: 'vendor_rule', confidence: 'high', reason: "Uber's usual" },
  section,
  offer_autopilot: false,
  ...overrides,
});

const row = (id: string): I_TransactionResponse =>
  ({
    id,
    account_id: 'acc',
    credit_card_id: undefined,
    broker_id: 'brk',
    is_paid: false,
    date: '2026-11-10',
    amount: '23.90',
    description: 'Paypal *Uber',
    movement_type: 'expense',
  }) as unknown as I_TransactionResponse;

describe('initialReview', () => {
  it('pre-fills suggested and auto-filled rows, not AI hints in Needs you', () => {
    expect(initialReview(suggestion('1', 'suggested'))).toMatchObject({
      vendor: { id: 'uber', name: 'Uber' },
      categoryId: 'rides',
      categoryState: 'suggested',
    });
    expect(initialReview(suggestion('1', 'auto_filled')).categoryState).toBe('auto');
    expect(
      initialReview(
        suggestion('1', 'needs_you', {
          category: { id: 'shop', source: 'ai', confidence: 'low', reason: 'Looks like Shop' },
        })
      )
    ).toMatchObject({ categoryId: '', categoryState: 'none' });
  });

  it('proposes a new vendor by name', () => {
    const review = initialReview(
      suggestion('1', 'suggested', {
        vendor: { id: null, name: 'Nutricar', proposed_name: 'Nutricar', match: 'new' },
      })
    );
    expect(review.vendor).toEqual({ newName: 'Nutricar' });
  });
});

describe('shouldAskToTeach', () => {
  it('asks only when the user overrode the suggestion', () => {
    const s = suggestion('1', 'suggested');
    const chosen: I_RowReview = { ...initialReview(s), categoryId: 'car', categoryState: 'chosen' };
    expect(shouldAskToTeach(chosen, s)).toBe(true);
    expect(shouldAskToTeach({ ...chosen, teach: 'once' }, s)).toBe(false);
    expect(shouldAskToTeach({ ...chosen, categoryId: 'rides' }, s)).toBe(false);
    expect(shouldAskToTeach(initialReview(s), s)).toBe(false);
  });
});

describe('buildReviewSections', () => {
  it('puts rows in their sections, grouped by vendor, bigger groups first', () => {
    const suggestions = new Map([
      ['1', suggestion('1', 'suggested')],
      ['2', suggestion('2', 'suggested', { offer_autopilot: true })],
      [
        '3',
        suggestion('3', 'suggested', {
          vendor: { id: 'ifood', name: 'iFood', proposed_name: null, match: 'alias' },
        }),
      ],
      ['4', suggestion('4', 'not_spending')],
    ]);
    const reviews = new Map([...suggestions].map(([k, s]) => [k, initialReview(s)]));
    // Row 5 has no suggestion (still loading): it needs the user
    const views = buildReviewSections(['1', '2', '3', '4', '5'].map(row), suggestions, reviews);

    expect(views.map(v => [v.section, v.count])).toEqual([
      ['needs_you', 1],
      ['suggested', 3],
      ['not_spending', 1],
    ]);
    const suggested = views[1].groups;
    expect(suggested.map(g => [g.label, g.rows.length, g.offerAutopilot])).toEqual([
      ['Uber', 2, true],
      ['iFood', 1, false],
    ]);
  });
});

describe('toReviewRowPayload', () => {
  it('sends the decided vendor, category and what was suggested', () => {
    const s = suggestion('1', 'suggested');
    const review: I_RowReview = {
      vendor: { newName: 'Uber BR' },
      categoryId: 'car',
      categoryState: 'chosen',
      teach: 'vendor',
    };
    expect(toReviewRowPayload(row('1'), review, s, { invoice_row: 3 })).toMatchObject({
      key: '1',
      amount: 23.9,
      vendor: { new_name: 'Uber BR' },
      category_id: 'car',
      suggestion: { category_id: 'rides', source: 'vendor_rule', confidence: 'high' },
      teach: 'vendor',
      clean_text: 'uber do brasi',
      type_key: 'ride_hailing',
      invoice_row: 3,
    });
  });
});
