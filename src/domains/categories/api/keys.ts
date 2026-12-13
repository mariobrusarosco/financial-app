export const CATEGORIES_QUERY_KEYS = {
  all: ['categories'] as const,
  classification: () => [...CATEGORIES_QUERY_KEYS.all, 'classification'] as const,
  mapping: () => [...CATEGORIES_QUERY_KEYS.all, 'mapping'] as const,
};
