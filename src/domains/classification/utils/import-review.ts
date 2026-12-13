import type { I_TransactionResponse } from '@/domains/transactions/types/types-and-interfaces';
import type {
  I_ReviewRowPayload,
  I_SuggestionRowResponse,
  T_ReviewSection,
  T_Teach,
} from '../types/types-and-interfaces';

export type T_ReviewVendor = { id: string; name: string } | { newName: string } | null;

/**
 * - suggested: filled from a suggestion, not looked at yet
 * - accepted: the user accepted the suggestion
 * - auto: filled by a vendor on autopilot
 * - chosen: the user picked it (or applied the AI's hint)
 * - none: no category
 *
 * Saving a row keeps the category it shows, suggested or not.
 */
export type T_CategoryState = 'suggested' | 'accepted' | 'auto' | 'chosen' | 'none';

export interface I_RowReview {
  vendor: T_ReviewVendor;
  categoryId: string;
  categoryState: T_CategoryState;
  // null: not asked yet; saved as "once"
  teach: T_Teach | null;
}

export const SECTION_ORDER: T_ReviewSection[] = [
  'needs_you',
  'suggested',
  'auto_filled',
  'not_spending',
];

/** What a row starts as, before the user touches it. */
export const initialReview = (suggestion: I_SuggestionRowResponse | undefined): I_RowReview => {
  if (!suggestion) return { vendor: null, categoryId: '', categoryState: 'none', teach: null };
  const { vendor, category, section } = suggestion;
  const reviewVendor: T_ReviewVendor = vendor.id
    ? { id: vendor.id, name: vendor.name ?? '' }
    : vendor.proposed_name
      ? { newName: vendor.proposed_name }
      : null;
  // An AI pick is only a hint: Needs you rows start empty
  const prefill = category.id && section !== 'needs_you' && section !== 'not_spending';
  return {
    vendor: reviewVendor,
    categoryId: prefill ? (category.id ?? '') : '',
    categoryState: prefill ? (section === 'auto_filled' ? 'auto' : 'suggested') : 'none',
    teach: null,
  };
};

/** Asking "Just this once / Always for …" only makes sense when the user overrode a suggestion. */
export const shouldAskToTeach = (
  review: I_RowReview,
  suggestion: I_SuggestionRowResponse | undefined
) =>
  review.categoryState === 'chosen' &&
  review.teach === null &&
  Boolean(review.categoryId) &&
  review.categoryId !== suggestion?.category.id &&
  Boolean(review.vendor || suggestion?.understanding.type_key);

export const vendorLabel = (vendor: T_ReviewVendor) =>
  vendor ? ('id' in vendor ? vendor.name : vendor.newName) : '';

export interface I_ReviewGroup {
  // The vendor's name, or '' for rows without one
  label: string;
  vendorId: string | null;
  offerAutopilot: boolean;
  rows: I_TransactionResponse[];
}

export interface I_ReviewSectionView {
  section: T_ReviewSection;
  count: number;
  groups: I_ReviewGroup[];
}

/** Rows in their review sections, grouped by vendor, bigger groups first. */
export const buildReviewSections = (
  rows: I_TransactionResponse[],
  suggestions: Map<string, I_SuggestionRowResponse>,
  reviews: Map<string, I_RowReview>
): I_ReviewSectionView[] =>
  SECTION_ORDER.map(section => {
    const groups = new Map<string, I_ReviewGroup>();
    for (const row of rows) {
      const suggestion = suggestions.get(row.id);
      // Without suggestions (still loading, or failed) every row needs the user
      if ((suggestion?.section ?? 'needs_you') !== section) continue;
      const vendor = reviews.get(row.id)?.vendor ?? null;
      const label = vendorLabel(vendor);
      const key = label.toLocaleLowerCase();
      const group = groups.get(key) ?? {
        label,
        vendorId: vendor && 'id' in vendor ? vendor.id : null,
        offerAutopilot: false,
        rows: [],
      };
      group.offerAutopilot ||= Boolean(suggestion?.offer_autopilot);
      group.rows.push(row);
      groups.set(key, group);
    }
    const sorted = [...groups.values()].sort(
      (a, b) =>
        // Rows without a vendor last
        Number(!a.label) - Number(!b.label) || b.rows.length - a.rows.length
    );
    return { section, count: sorted.reduce((n, g) => n + g.rows.length, 0), groups: sorted };
  }).filter(view => view.count > 0);

/** The save-review row for a draft: its transaction fields plus what the review decided. */
export const toReviewRowPayload = (
  row: I_TransactionResponse,
  review: I_RowReview,
  suggestion: I_SuggestionRowResponse | undefined,
  extra: Partial<I_ReviewRowPayload> = {}
): I_ReviewRowPayload => ({
  key: row.id,
  account_id: row.account_id ?? null,
  credit_card_id: row.credit_card_id ?? null,
  broker_id: row.broker_id,
  is_paid: row.is_paid,
  date: row.date,
  amount: parseFloat(row.amount),
  description: row.description,
  movement_type: row.movement_type,
  category_id: review.categoryId || null,
  person_id: row.person_id ?? null,
  vendor: !review.vendor
    ? null
    : 'id' in review.vendor
      ? { id: review.vendor.id }
      : { new_name: review.vendor.newName },
  suggestion: suggestion
    ? {
        category_id: suggestion.category.id,
        source: suggestion.category.source,
        confidence: suggestion.category.confidence,
      }
    : null,
  teach: review.teach,
  clean_text: suggestion?.understanding.clean_text ?? null,
  type_key: suggestion?.understanding.type_key ?? null,
  ...extra,
});
