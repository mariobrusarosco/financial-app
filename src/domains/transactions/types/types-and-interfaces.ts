export type T_TransactionType = 'expense' | 'income' | 'investment' | 'transfer';

// Single transaction payload (data going TO backend)
export interface I_TransactionPayload {
  description: string;
  amount: number | null;
  date: string;
  competence_month?: string | null;
  invoice_id?: string | null;
  invoice_row?: number | null;
  account_id?: string;
  credit_card_id?: string;
  broker_id?: string;
  vendor_id?: string;
  // null clears it: no category is "Uncategorized", no person is "Me"
  category_id?: string | null;
  person_id?: string | null;
  is_paid: boolean;
  ignored: boolean;
  movement_type: T_TransactionType;
}

// Legacy alias for backward compatibility - will be removed
export interface I_CreateTransactionForm extends I_TransactionPayload {
  subscription_id?: string;
}

// Collection transactions payload (data going TO backend)
export interface I_TransactionsPayload {
  transactions: I_TransactionPayload[];
}

// Bulk transaction request payload
export interface I_BulkTransactionRequest {
  account_id?: string | null;
  credit_card_id?: string | null;
  broker_id: string;
  is_paid: boolean;
  date: string;
  competence_month?: string | null;
  invoice_id?: string | null;
  invoice_row?: number | null;
  amount: number;
  description: string;
  movement_type: T_TransactionType;
  vendor_id?: string | null;
  // null: uncategorized / no person (Me)
  category_id?: string | null;
  person_id?: string | null;
}

export interface I_BulkTransactionRequestPayload {
  transactions: I_BulkTransactionRequest[];
}

export interface I_BulkTransactionResult {
  success: boolean;
  transaction_id?: string;
  error_message?: string;
  error_code?: string;
  original_data: I_BulkTransactionRequest;
}

export interface I_BulkTransactionResponse {
  total_submitted: number;
  total_successful: number;
  total_failed: number;
  success_rate: number;
  results: I_BulkTransactionResult[];
}

export type T_BulkTransactionChanges =
  | { amount: number }
  | { date: string }
  | { description: string }
  | { movement_type: T_TransactionType }
  | { is_paid: boolean }
  | { ignored: boolean }
  | { category_id: string | null }
  | { person_id: string | null };

export interface I_BulkUpdateTransactionsRequest {
  transaction_ids: string[];
  changes: T_BulkTransactionChanges;
}

// Account transactions endpoint types
export interface I_TransactionResponse {
  id: string;
  account_id: string | null; // null for credit card transactions
  account_name?: string | null;
  broker_id: string;
  credit_card_id?: string;
  credit_card_name?: string | null;
  vendor_id?: string;
  category_id?: string | null;
  person_id?: string | null;
  is_deleted: boolean;
  is_paid: boolean;
  ignored: boolean;
  date: string;
  competence_month?: string | null;
  invoice_id?: string | null;
  invoice_row?: number | null;
  amount: string;
  description: string;
  movement_type: T_TransactionType;
  subscription?: {
    // New
    name: string;
  } | null;
  created_at: string;
  updated_at: string;
}

export interface I_AccountTransactionsParams {
  page?: number;
  per_page?: number;
  date_from?: string;
  date_to?: string;
  amount_min?: number;
  amount_max?: number;
  // GET /accounts/:id/transactions only. The account's id stands for its own rows; card ids for theirs
  source_ids?: string[];
  description_contains?: string;
  movement_type?: T_TransactionType;
  is_paid?: boolean;
  // GET /transactions only. false: not linked to any installment, whatever is_paid says
  has_installment?: boolean;
  sort_by?: 'date' | 'amount' | 'created_at';
  sort_order?: 'asc' | 'desc';
  include_credit_cards?: boolean;
  // competence: card rows match the range by invoice month, as the account Overview counts them
  card_date_basis?: 'transaction' | 'competence';
  subscription_id?: string;
  category_ids?: string[];
  // true: transactions with no category (with category_ids: those too)
  uncategorized?: boolean;
  // Me also matches transactions with no person
  person_ids?: string[];
}

// Collection transactions response (data coming FROM backend)
export interface I_TransactionsResponse {
  data: I_TransactionResponse[];
  meta: {
    total: number;
    page: number;
    per_page: number;
    has_next: boolean;
    has_previous: boolean;
  };
}

// Legacy alias for backward compatibility - will be removed
export type I_AccountTransactionsResponse = I_TransactionsResponse;
