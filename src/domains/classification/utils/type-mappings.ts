import type { I_CategoryResponse } from '@/domains/categories/types/types-and-interfaces';
import type {
  I_TaxonomyFamilyResponse,
  I_TaxonomyTypeResponse,
  I_TypeMappingResponse,
} from '../types/types-and-interfaces';

export interface I_TypeMappingRow {
  type: I_TaxonomyTypeResponse;
  // The type's own category, '' when it has none
  ownCategoryId: string;
  // The family's category, used when the type has none of its own
  inherited: I_CategoryResponse | null;
}

export interface I_FamilyMappingRow {
  family: I_TaxonomyFamilyResponse;
  categoryId: string;
  types: I_TypeMappingRow[];
  // Types that would leave rows uncategorized: no category of their own or from the family
  unmappedCount: number;
}

/** Families with the category each type ends up in. "Not spending" families take none. */
export const buildFamilyRows = (
  families: I_TaxonomyFamilyResponse[],
  mappings: I_TypeMappingResponse[],
  categories: I_CategoryResponse[]
): I_FamilyMappingRow[] => {
  const byKey = new Map(mappings.map(mapping => [mapping.taxonomy_key, mapping.category_id]));
  const categoriesById = new Map(categories.map(category => [category.id, category]));

  return families
    .filter(family => family.kind !== 'none')
    .map(family => {
      const categoryId = byKey.get(family.key) ?? '';
      const inherited = categoriesById.get(categoryId) ?? null;
      const types = family.types.map(type => ({
        type,
        ownCategoryId: byKey.get(type.key) ?? '',
        inherited,
      }));
      const unmappedCount = types.filter(
        row => !row.type.ambiguous && !row.ownCategoryId && !row.inherited
      ).length;
      return { family, categoryId, types, unmappedCount };
    });
};
