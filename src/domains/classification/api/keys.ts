export const CLASSIFICATION_QUERY_KEYS = {
  all: ['classification'] as const,
  types: () => [...CLASSIFICATION_QUERY_KEYS.all, 'types'] as const,
  mappings: () => [...CLASSIFICATION_QUERY_KEYS.all, 'mappings'] as const,
  starterSet: () => [...CLASSIFICATION_QUERY_KEYS.all, 'starter-set'] as const,
  stats: () => [...CLASSIFICATION_QUERY_KEYS.all, 'stats'] as const,
  savedRows: (kind: string, id: string | null | undefined) =>
    [...CLASSIFICATION_QUERY_KEYS.all, 'saved-rows', kind, id ?? null] as const,
  suggestions: (kind: string, id: string | null | undefined, keys: string[]) =>
    [...CLASSIFICATION_QUERY_KEYS.all, 'suggestions', kind, id ?? null, keys] as const,
};
