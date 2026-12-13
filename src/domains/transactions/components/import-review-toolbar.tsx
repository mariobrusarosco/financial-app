import { useEffect, useRef } from 'react';
import { Button } from '@/domains/ui-system/components/button';

interface ImportReviewToolbarProps {
  pendingCount: number;
  selectedCount: number;
  savedCount: number;
  allSelected: boolean;
  someSelected: boolean;
  isSaving: boolean;
  // Extra reasons to block saving (e.g. a required field above the list)
  isSaveBlocked?: boolean;
  onToggleAll: () => void;
  onSaveSelected: () => void;
  onSaveAll: () => void;
}

// Header of an import review: pick rows to save, or save every row still pending
export const ImportReviewToolbar = ({
  pendingCount,
  selectedCount,
  savedCount,
  allSelected,
  someSelected,
  isSaving,
  isSaveBlocked = false,
  onToggleAll,
  onSaveSelected,
  onSaveAll,
}: ImportReviewToolbarProps) => {
  const selectAllRef = useRef<HTMLInputElement>(null);

  // `indeterminate` exists only as a DOM property, not as an attribute
  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = someSelected;
  }, [someSelected]);

  const isDisabled = isSaving || isSaveBlocked;

  return (
    <div
      data-ui="import-review-toolbar"
      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-center gap-3 px-3 sm:px-4">
        <input
          ref={selectAllRef}
          id="import-review-select-all"
          type="checkbox"
          checked={allSelected}
          onChange={onToggleAll}
          disabled={pendingCount === 0}
          aria-label={allSelected ? 'Clear selection' : 'Select all transactions'}
          className="h-4 w-4 shrink-0 rounded border-input accent-brand"
        />
        <label htmlFor="import-review-select-all" className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">
            {selectedCount} of {pendingCount}
          </span>{' '}
          selected
          {savedCount > 0 && ` · ${savedCount} saved`}
        </label>
      </div>

      <div className="flex items-center gap-2">
        <Button
          onClick={onSaveSelected}
          disabled={isDisabled || selectedCount === 0}
          size="sm"
          className="bg-positive text-white hover:bg-positive/90"
        >
          {isSaving ? 'Saving...' : `Save selected (${selectedCount})`}
        </Button>
        <Button
          onClick={onSaveAll}
          disabled={isDisabled || pendingCount === 0}
          size="sm"
          variant="outline"
        >
          Save all ({pendingCount})
        </Button>
      </div>
    </div>
  );
};
