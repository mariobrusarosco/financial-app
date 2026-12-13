import { describe, expect, it } from 'vitest';
import { transformFormToBulkRequest } from '@/domains/transactions/api/transactions.api';
import type { I_CreateTransactionForm } from '@/domains/transactions/types/types-and-interfaces';

const base: I_CreateTransactionForm = {
  description: 'Paypal *Uber',
  amount: 23.9,
  date: '2026-12-01',
  credit_card_id: 'card-1',
  broker_id: 'broker-1',
  is_paid: false,
  ignored: false,
  movement_type: 'expense',
};

describe('transformFormToBulkRequest', () => {
  it('keeps the vendor, category and person picked for a row', () => {
    const [row] = transformFormToBulkRequest([
      { ...base, vendor_id: 'vendor-1', category_id: 'category-1', person_id: 'person-1' },
    ]);
    expect(row).toMatchObject({
      vendor_id: 'vendor-1',
      category_id: 'category-1',
      person_id: 'person-1',
    });
  });

  it('sends null when none was picked', () => {
    const [row] = transformFormToBulkRequest([base]);
    expect(row).toMatchObject({ vendor_id: null, category_id: null, person_id: null });
  });
});
