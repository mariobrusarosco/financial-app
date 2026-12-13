export type T_CategoryKind = 'expense' | 'income';

export interface I_CategoryResponse {
  id: string;
  name: string;
  kind: T_CategoryKind;
  group_id: string | null;
  transaction_count: number;
}

export interface I_CategoryGroupResponse {
  id: string;
  name: string;
  kind: T_CategoryKind;
  parent_id: string | null;
}

export interface I_PersonResponse {
  id: string;
  name: string;
  is_me: boolean;
  transaction_count: number;
}

// GET /categories: everything the pickers and the Spending page need
export interface I_ClassificationResponse {
  categories: I_CategoryResponse[];
  groups: I_CategoryGroupResponse[];
  people: I_PersonResponse[];
}

export interface I_CategoryPayload {
  name?: string;
  kind?: T_CategoryKind;
  // null takes the category out of its group
  group_id?: string | null;
}

export interface I_CategoryGroupPayload {
  name?: string;
  kind?: T_CategoryKind;
  // null moves the group to the top level
  parent_id?: string | null;
}

export interface I_PersonPayload {
  name: string;
}

// One set of old tags and the transactions that had exactly that set
export interface I_TagCombinationResponse {
  tag_names: string[];
  transaction_count: number;
  expense_count: number;
  income_count: number;
  sample_descriptions: string[];
}

export interface I_TagMappingResponse {
  combinations: I_TagCombinationResponse[];
}

export interface I_TagMappingPayload {
  tag_names: string[];
  category_id?: string;
  person_id?: string;
}

export interface I_TagMappingApplyResponse {
  updated_count: number;
  // Left for another choice: their type doesn't fit the category
  skipped_count: number;
}
