import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Loader2, Zap } from 'lucide-react';
import { useClassification } from '@/domains/categories/hooks';
import type { useImportClassification } from '@/domains/classification/hooks/use-import-classification';
import { useTaxonomyLabels } from '@/domains/classification/hooks/use-taxonomy-labels';
import type { T_ReviewSection } from '@/domains/classification/types/types-and-interfaces';
import type { I_ReviewGroup } from '@/domains/classification/utils/import-review';
import { TransactionRow } from '@/domains/transactions/components/transaction/transaction-row';
import type { useImportReview } from '@/domains/transactions/hooks/use-import-review';
import type { I_TransactionResponse } from '@/domains/transactions/types/types-and-interfaces';
import { Button } from '@/domains/ui-system/components/button';
import { Switch } from '@/domains/ui-system/components/switch';
import { ImportReviewRow } from './import-review-row';

const SECTION_COPY: Record<T_ReviewSection, { title: string; hint: string }> = {
  needs_you: {
    title: 'Needs you',
    hint: 'No category we trust: pick one, or use the hint.',
  },
  suggested: { title: 'Suggested', hint: 'Filled from your vendors and types. Check and accept.' },
  auto_filled: { title: 'Auto-filled', hint: 'Vendors on autopilot.' },
  not_spending: {
    title: 'Not spending',
    hint: 'Transfers, investments and bill payments. Saved without a category.',
  },
};

interface ImportReviewSectionsProps {
  classification: ReturnType<typeof useImportClassification>;
  selection: ReturnType<typeof useImportReview>;
  editing: {
    transactionInEditMode: I_TransactionResponse | null;
    triggerEditMode: (transaction: I_TransactionResponse) => void;
    updateTransactionInEditionMode: (
      updates: Partial<I_TransactionResponse> & { id: string }
    ) => void;
    setTransactionInEditMode: (transaction: I_TransactionResponse | null) => void;
  };
}

/** The import's pending rows in review sections, grouped by vendor. */
export const ImportReviewSections = ({
  classification,
  selection,
  editing,
}: ImportReviewSectionsProps) => {
  const { suggestions, review } = classification;
  const { data: categoriesData } = useClassification();
  const { taxonomy } = useTaxonomyLabels();
  const [collapsed, setCollapsed] = useState<Set<T_ReviewSection>>(new Set(['not_spending']));
  const categoryNames = useMemo(
    () => new Map((categoriesData?.categories ?? []).map(c => [c.id, c.name])),
    [categoriesData]
  );

  const toggleSection = (section: T_ReviewSection) =>
    setCollapsed(prev => {
      const next = new Set(prev);
      if (next.has(section)) next.delete(section);
      else next.add(section);
      return next;
    });

  const renderRow = (transaction: I_TransactionResponse) => {
    const id = transaction.id;
    if (editing.transactionInEditMode?.id === id) {
      return (
        <TransactionRow
          key={id}
          transaction={transaction}
          variant="draft"
          draft={{
            isEditing: true,
            onEdit: () => undefined,
            onSave: editing.updateTransactionInEditionMode,
            onCancelEdit: () => editing.setTransactionInEditMode(null),
          }}
        />
      );
    }
    const suggestion = suggestions.byId.get(id);
    const rowReview = review.byId.get(id)!;
    const hintId = suggestion?.category.source === 'ai' ? suggestion.category.id : null;
    const typeKey = suggestion?.understanding.type_key;
    return (
      <ImportReviewRow
        key={id}
        transaction={transaction}
        suggestion={suggestion}
        review={rowReview}
        askToTeach={review.shouldAskToTeach(id)}
        hintName={hintId ? (categoryNames.get(hintId) ?? null) : null}
        typeLabel={typeKey ? (taxonomy.labels.get(typeKey) ?? null) : null}
        isSelected={selection.selectedIds.has(id)}
        onSelectionChange={selected => selection.setSelected(id, selected)}
        onEdit={() => editing.triggerEditMode(transaction)}
        onCategoryChange={categoryId => review.actions.setCategory(id, categoryId)}
        onAccept={() => review.actions.accept([id])}
        onDismiss={() => review.actions.dismiss(id)}
        onApplyHint={() => review.actions.applyHint(id)}
        onTeach={teach => review.actions.setTeach(id, teach)}
        onVendorChange={vendor => review.actions.setVendor(id, vendor)}
      />
    );
  };

  if (suggestions.query.isLoading) {
    return (
      <p className="flex items-center gap-2 rounded-xl border border-border/70 px-4 py-6 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Reading the transactions…
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {suggestions.query.isError && (
        <p className="rounded-xl border border-warning/40 bg-warning/5 px-4 py-3 text-sm text-warning">
          Couldn&apos;t suggest categories this time. You can still pick them and save.
        </p>
      )}
      {review.sections.map(({ section, count, groups }) => {
        const isCollapsed = collapsed.has(section);
        const sectionIds = groups.flatMap(group => group.rows.map(row => row.id));
        return (
          <section key={section} data-ui="import-review-section" data-section={section}>
            <div className="mb-2 flex items-center justify-between gap-3">
              <button
                type="button"
                className="flex items-center gap-1.5 text-left"
                onClick={() => toggleSection(section)}
                aria-expanded={!isCollapsed}
              >
                {isCollapsed ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
                <span className="text-sm font-semibold">{SECTION_COPY[section].title}</span>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  {count}
                </span>
              </button>
              {section === 'suggested' && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => {
                    review.actions.accept(sectionIds);
                    sectionIds.forEach(id => selection.setSelected(id, true));
                  }}
                >
                  Accept all {count}
                </Button>
              )}
            </div>
            {!isCollapsed && (
              <>
                <p className="mb-3 text-xs text-muted-foreground">{SECTION_COPY[section].hint}</p>
                <div className="space-y-4">
                  {groups.map(group => (
                    <VendorGroup
                      key={group.label || '—'}
                      group={group}
                      selection={selection}
                      autopilotOn={
                        group.vendorId ? review.autopilotVendorIds.has(group.vendorId) : false
                      }
                      onToggleAutopilot={() =>
                        group.vendorId && review.actions.toggleAutopilot(group.vendorId)
                      }
                    >
                      {group.rows.map(renderRow)}
                    </VendorGroup>
                  ))}
                </div>
              </>
            )}
          </section>
        );
      })}
    </div>
  );
};

interface VendorGroupProps {
  group: I_ReviewGroup;
  selection: ReturnType<typeof useImportReview>;
  autopilotOn: boolean;
  onToggleAutopilot: () => void;
  children: ReactNode;
}

const VendorGroup = ({
  group,
  selection,
  autopilotOn,
  onToggleAutopilot,
  children,
}: VendorGroupProps) => {
  const ids = group.rows.map(row => row.id);
  const allSelected = ids.every(id => selection.selectedIds.has(id));
  // One row needs no group header
  const showHeader = group.rows.length > 1 || group.offerAutopilot;

  return (
    <div data-ui="import-review-group">
      {showHeader && (
        <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={event => ids.forEach(id => selection.setSelected(id, event.target.checked))}
              aria-label={`Select all ${group.label || 'rows without a vendor'}`}
              className="h-3.5 w-3.5 rounded border-input accent-brand"
            />
            {group.label || 'No vendor'} · {group.rows.length}
          </label>
          {group.offerAutopilot && group.vendorId && (
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <Zap className="h-3 w-3" />
              Fill {group.label} automatically from now on?
              <Switch checked={autopilotOn} onCheckedChange={onToggleAutopilot} />
            </label>
          )}
        </div>
      )}
      <ul className="space-y-2">{children}</ul>
    </div>
  );
};
