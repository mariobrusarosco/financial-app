import { describe, expect, it } from 'vitest';
import type { I_CategoryResponse } from '@/domains/categories/types/types-and-interfaces';
import type { I_TaxonomyFamilyResponse } from '../types/types-and-interfaces';
import { buildFamilyRows } from './type-mappings';

const type = (key: string, ambiguous = false) => ({
  key,
  label_en: key,
  label_pt: key,
  ambiguous,
});

const families: I_TaxonomyFamilyResponse[] = [
  {
    key: 'transport',
    kind: 'expense',
    label_en: 'Transport',
    label_pt: 'Transporte',
    types: [type('ride_hailing'), type('fuel')],
  },
  {
    key: 'shopping',
    kind: 'expense',
    label_en: 'Shopping',
    label_pt: 'Compras',
    types: [type('clothing'), type('marketplace', true)],
  },
  {
    key: 'not_spending',
    kind: 'none',
    label_en: 'Not spending',
    label_pt: 'Não é gasto',
    types: [type('own_transfer')],
  },
];

const car: I_CategoryResponse = {
  id: 'car',
  name: 'Car',
  kind: 'expense',
  group_id: null,
  transaction_count: 0,
};

describe('buildFamilyRows', () => {
  it('lets types without a category of their own use the family one', () => {
    const [transport] = buildFamilyRows(
      families,
      [
        { taxonomy_key: 'transport', category_id: 'car' },
        { taxonomy_key: 'ride_hailing', category_id: 'rides' },
      ],
      [car]
    );

    expect(transport.categoryId).toBe('car');
    expect(transport.types.map(row => [row.ownCategoryId, row.inherited?.name])).toEqual([
      ['rides', 'Car'],
      ['', 'Car'],
    ]);
    expect(transport.unmappedCount).toBe(0);
  });

  it('counts unmapped types, but not ambiguous ones or not-spending families', () => {
    const rows = buildFamilyRows(families, [], [car]);

    expect(rows.map(row => [row.family.key, row.unmappedCount])).toEqual([
      ['transport', 2],
      ['shopping', 1],
    ]);
  });
});
