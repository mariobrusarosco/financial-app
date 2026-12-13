import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InvoiceTransactionsRefinementProcess } from '@/domains/credit-cards/components/invoice-transactions-refinement-process';
import type {
  I_SaveReviewPayload,
  I_SaveReviewResponse,
} from '@/domains/classification/types/types-and-interfaces';
import type { I_CreditCardInvoiceResponse } from '@/domains/credit-cards/types/types-and-interfaces';
import type { I_TransactionResponse } from '@/domains/transactions/types/types-and-interfaces';

interface I_MockRowProps {
  transaction: I_TransactionResponse;
  isSelected: boolean;
  onSelectionChange: (selected: boolean) => void;
}

const { save, changeMonth, savedRows } = vi.hoisted(() => ({
  save: vi.fn<(payload: I_SaveReviewPayload) => Promise<I_SaveReviewResponse>>(),
  changeMonth: vi.fn(),
  savedRows: vi.fn<() => Promise<{ rows: number[] }>>(),
}));
vi.mock('@/domains/classification/api/classification.api', () => ({
  classificationApi: {
    // No suggestions: every row needs the user
    getSuggestions: () => Promise.resolve({ rows: [] }),
    getTypes: () => Promise.resolve({ families: [] }),
    getSavedRows: savedRows,
    saveReview: save,
  },
}));
vi.mock('@/domains/categories/hooks', () => ({
  useClassification: () => ({ data: undefined }),
}));
vi.mock('@/domains/credit-cards/api/credit-cards.api', () => ({
  creditCardApi: { updateInvoiceCompetence: changeMonth },
}));
vi.mock('@/domains/transactions/components/import-review/import-review-row', () => ({
  ImportReviewRow: ({ transaction, isSelected, onSelectionChange }: I_MockRowProps) => (
    <li>
      {transaction.description}
      <input
        type="checkbox"
        aria-label={`Select ${transaction.id}`}
        checked={isSelected}
        onChange={event => onSelectionChange(event.target.checked)}
      />
    </li>
  ),
}));

const SAVE_ALL = 'Save all (3)';
const NOVEMBER = '2026-11-01';

const invoice = {
  id: 'invoice-1',
  credit_card_id: 'card-1',
  broker_id: 'broker-1',
  competence_month: NOVEMBER,
  created_at: NOVEMBER,
  updated_at: NOVEMBER,
  raw_invoice: {
    due_date: '2026-11-06',
    total_due: '55.00',
    transactions: [
      {
        date: '2026-09-29',
        description: 'Same purchase',
        amount: '30.00',
        movement_type: 'expense',
        invoice_row: 1,
      },
      {
        date: '2026-09-29',
        description: 'Same purchase',
        amount: '30.00',
        movement_type: 'expense',
        invoice_row: 2,
      },
      {
        date: '2026-10-10',
        description: 'IOF refund',
        amount: '5.00',
        movement_type: 'income',
        invoice_row: 3,
      },
    ],
    import_audit: {
      page_count: 10,
      processed_pages: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      transaction_count: 3,
      status: 'reconciled',
      calculated_total: '55.00',
    },
  },
} as unknown as I_CreditCardInvoiceResponse;

const show = (value = invoice) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}
    >
      <InvoiceTransactionsRefinementProcess invoice={value} />
    </QueryClientProvider>
  );

const saved = (...success: boolean[]) =>
  ({
    total_submitted: success.length,
    total_successful: success.filter(Boolean).length,
    total_failed: success.filter(ok => !ok).length,
    results: success.map(ok => ({ success: ok, transaction_id: null, already_exists: false })),
    created_vendors: [],
  }) as I_SaveReviewResponse;

beforeEach(() => {
  vi.clearAllMocks();
  changeMonth.mockResolvedValue(invoice);
  savedRows.mockResolvedValue({ rows: [] });
  save.mockImplementation(payload => Promise.resolve(saved(...payload.rows.map(() => true))));
});

describe('invoice save boundary', () => {
  it('preserves refunds, duplicate source rows, source dates, and an editable reporting month', async () => {
    show();
    await screen.findByText('Needs you');
    fireEvent.change(screen.getByLabelText('Competência'), { target: { value: '2026-12' } });
    fireEvent.click(screen.getByRole('button', { name: SAVE_ALL }));
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(changeMonth).toHaveBeenCalledWith('card-1', 'invoice-1', '2026-12-01');
    const request = save.mock.calls[0][0].rows;
    expect(save.mock.calls[0][0].import).toEqual({ kind: 'invoice', id: 'invoice-1' });
    expect(request).toHaveLength(3);
    expect(request.every(row => row.invoice_id === 'invoice-1')).toBe(true);
    expect(request.map(row => row.invoice_row)).toEqual([1, 2, 3]);
    expect(request[2].movement_type).toBe('income');
    expect(request[0].date).toMatch(/^2026-09-29/);
    expect(request.every(row => row.competence_month === '2026-12-01')).toBe(true);
  });

  it('saves only the selected rows, without renumbering source rows', async () => {
    show();
    await screen.findByText('Needs you');
    expect(screen.getByRole('button', { name: 'Save selected (0)' })).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Select 1'));
    fireEvent.click(screen.getByLabelText('Select 2'));
    fireEvent.click(screen.getByRole('button', { name: 'Save selected (2)' }));
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(save.mock.calls[0][0].rows.map(row => row.invoice_row)).toEqual([2, 3]);
  });

  it('select all toggles every pending row', async () => {
    show();
    await screen.findByText('Needs you');
    fireEvent.click(screen.getByLabelText('Select all transactions'));
    expect(screen.getByRole('button', { name: 'Save selected (3)' })).toBeEnabled();
    fireEvent.click(screen.getByLabelText('Clear selection'));
    expect(screen.getByRole('button', { name: 'Save selected (0)' })).toBeDisabled();
  });

  it('removes saved rows from the review and keeps failed ones', async () => {
    save.mockResolvedValue(saved(true, false));
    show();
    await screen.findByText('Needs you');
    fireEvent.click(screen.getByLabelText('Select 0'));
    fireEvent.click(screen.getByLabelText('Select 1'));
    fireEvent.click(screen.getByRole('button', { name: 'Save selected (2)' }));
    await waitFor(() => expect(screen.queryByLabelText('Select 0')).not.toBeInTheDocument());
    expect(screen.getByLabelText('Select 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save all (2)' })).toBeEnabled();
    expect(screen.getByText(/1 saved/)).toBeInTheDocument();
  });

  it('a reopened invoice leaves out the rows already saved', async () => {
    savedRows.mockResolvedValue({ rows: [2] });
    show();
    await screen.findByText('Needs you');
    expect(screen.queryByLabelText('Select 1')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save all (2)' }));
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(save.mock.calls[0][0].rows.map(row => row.invoice_row)).toEqual([1, 3]);
  });

  it('does not save after a month-update failure', async () => {
    changeMonth.mockRejectedValue(new Error('Could not update month'));
    show();
    await screen.findByText('Needs you');
    fireEvent.click(screen.getByRole('button', { name: SAVE_ALL }));
    await waitFor(() => expect(changeMonth).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.getByRole('button', { name: SAVE_ALL })).toBeEnabled());
    expect(save).not.toHaveBeenCalled();
  });
});
