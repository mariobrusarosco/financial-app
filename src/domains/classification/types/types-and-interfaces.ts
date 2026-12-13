import type { T_TransactionType } from '@/domains/transactions/types/types-and-interfaces';

import type { T_CategoryKind } from '@/domains/categories/types/types-and-interfaces';

// "none": not spending (transfers, card bill payments, investments); takes no category
export type T_FamilyKind = T_CategoryKind | 'none';

export interface I_TaxonomyTypeResponse {
  key: string;
  label_en: string;
  label_pt: string;
  // Decided per row (a marketplace sells anything), never by a mapping
  ambiguous: boolean;
}

export interface I_TaxonomyFamilyResponse {
  key: string;
  kind: T_FamilyKind;
  label_en: string;
  label_pt: string;
  types: I_TaxonomyTypeResponse[];
}

// GET /classification/types: what a transaction can be, the same for every user
export interface I_TaxonomyResponse {
  version: number;
  families: I_TaxonomyFamilyResponse[];
}

export interface I_TypeMappingResponse {
  // A family or type key
  taxonomy_key: string;
  category_id: string;
}

export interface I_TypeMappingsResponse {
  mappings: I_TypeMappingResponse[];
}

export interface I_TypeMappingPayload {
  // null removes the mapping
  category_id: string | null;
}

export interface I_StarterCategoryResponse {
  name: string;
  taxonomy_keys: string[];
}

export interface I_StarterGroupResponse {
  name: string;
  kind: T_CategoryKind;
  categories: I_StarterCategoryResponse[];
}

export interface I_StarterSetResponse {
  groups: I_StarterGroupResponse[];
}

// ---- import review ----

export type T_ImportKind = 'invoice' | 'statement';
export type T_SuggestionSource = 'vendor_rule' | 'vendor_history' | 'type_mapping' | 'ai';
export type T_Confidence = 'high' | 'medium' | 'low';
export type T_ReviewSection = 'needs_you' | 'suggested' | 'auto_filled' | 'not_spending';
// Changing a category can teach: nothing, the vendor's usual category, or the type's
export type T_Teach = 'once' | 'vendor' | 'type';

export interface I_ImportRef {
  kind: T_ImportKind;
  id?: string | null;
}

export interface I_SuggestionRowPayload {
  key: string;
  description: string;
  amount: number;
  movement_type: T_TransactionType;
  kind?: string | null;
}

export interface I_SuggestionsPayload {
  import: I_ImportRef;
  rows: I_SuggestionRowPayload[];
}

export interface I_RowUnderstandingResponse {
  clean_text: string;
  vendor_name: string | null;
  type_key: string | null;
  payment_method: string | null;
  marketplace: string | null;
  seller: string | null;
  counterparty: 'business' | 'person' | null;
  special: string | null;
}

export interface I_SuggestionRowResponse {
  key: string;
  understanding: I_RowUnderstandingResponse;
  vendor: {
    id: string | null;
    // The vendor's name, or the proposed name for a new one
    name: string | null;
    proposed_name: string | null;
    match: 'alias' | 'name' | 'new' | null;
  };
  category: {
    id: string | null;
    source: T_SuggestionSource | null;
    confidence: T_Confidence | null;
    reason: string | null;
  };
  section: T_ReviewSection;
  offer_autopilot: boolean;
}

export interface I_SuggestionsResponse {
  rows: I_SuggestionRowResponse[];
}

export type T_ReviewVendorPayload = { id: string } | { new_name: string };

export interface I_ReviewRowPayload {
  key: string;
  account_id?: string | null;
  credit_card_id?: string | null;
  broker_id: string;
  is_paid: boolean;
  date: string;
  amount: number;
  description: string;
  movement_type: string;
  category_id: string | null;
  person_id?: string | null;
  invoice_id?: string | null;
  invoice_row?: number | null;
  statement_id?: string | null;
  statement_row?: number | null;
  competence_month?: string | null;
  vendor: T_ReviewVendorPayload | null;
  suggestion: {
    category_id: string | null;
    source: T_SuggestionSource | null;
    confidence: T_Confidence | null;
  } | null;
  teach: T_Teach | null;
  clean_text: string | null;
  type_key: string | null;
}

export interface I_SaveReviewPayload {
  import: I_ImportRef;
  rows: I_ReviewRowPayload[];
  autopilot_vendor_ids: string[];
}

export interface I_SavedRowsResponse {
  // Row numbers of the import already saved as transactions
  rows: number[];
}

export interface I_SaveReviewResponse {
  total_submitted: number;
  total_successful: number;
  total_failed: number;
  results: { success: boolean; transaction_id: string | null; already_exists: boolean }[];
  created_vendors: { id: string; name: string }[];
}

// ---- measuring ----

export interface I_SourceStatsResponse {
  // null: nothing was suggested
  source: T_SuggestionSource | null;
  confidence: T_Confidence | null;
  accepted: number;
  changed: number;
  dismissed: number;
  manual: number;
  total: number;
}

export interface I_SuggestionStatsResponse {
  since: string | null;
  rows: I_SourceStatsResponse[];
}
