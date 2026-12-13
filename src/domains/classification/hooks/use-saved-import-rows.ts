import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { classificationApi } from '../api/classification.api';
import { CLASSIFICATION_QUERY_KEYS } from '../api/keys';
import type { T_ImportKind } from '../types/types-and-interfaces';

/**
 * Rows of an invoice or statement saved before its review opened: a reopened review
 * leaves them out. Kept as they were at opening; rows saved during the review are
 * tracked by the review itself, so the rows on screen (and their suggestions) stay put.
 */
export const useSavedImportRows = (kind: T_ImportKind, id: string | undefined) => {
  const query = useQuery({
    queryKey: CLASSIFICATION_QUERY_KEYS.savedRows(kind, id),
    queryFn: () => classificationApi.getSavedRows(kind, id!),
    enabled: Boolean(id),
  });
  const [rowsAtOpen, setRowsAtOpen] = useState<number[]>();
  if (rowsAtOpen === undefined && query.data) {
    setRowsAtOpen(query.data.rows);
  }
  return { savedRows: { query, rows: rowsAtOpen } };
};
