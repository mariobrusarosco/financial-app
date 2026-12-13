import { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/domains/ui-system/components/button';
import { useApplyTagMapping, useTagMapping } from '../hooks';
import type { I_TagCombinationResponse } from '../types/types-and-interfaces';
import { CategoryPicker } from './category-picker';
import { PersonPicker } from './person-picker';

/**
 * One-time move from old tags: each set of tags gets a category and/or a person.
 * Nothing is pre-filled: every choice is the user's.
 */
export const TagMapping = () => {
  const { data, isLoading, isError } = useTagMapping();
  const combinations = data?.combinations ?? [];
  const remaining = combinations.reduce((sum, combo) => sum + combo.transaction_count, 0);

  if (isLoading) {
    return (
      <div className="grid place-items-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError) {
    return (
      <p className="py-10 text-center text-sm text-destructive">Could not load the old tags.</p>
    );
  }

  if (combinations.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center">
        <Check className="mx-auto mb-3 h-6 w-6 text-brand" />
        <p className="font-medium text-foreground">Every old tag is mapped.</p>
        <p className="mt-1 text-sm text-muted-foreground">There is nothing left to move.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {combinations.length} tag sets, {remaining} transactions left. Each row is one exact set of
        old tags. Pick a category, a person, or both, then apply. Applied rows disappear.
      </p>
      <ul className="space-y-3">
        {combinations.map(combo => (
          <CombinationRow key={combo.tag_names.join('\u0000')} combo={combo} />
        ))}
      </ul>
    </div>
  );
};

const CombinationRow = ({ combo }: { combo: I_TagCombinationResponse }) => {
  const [categoryId, setCategoryId] = useState('');
  const [personId, setPersonId] = useState('');
  const { mutate: apply, isPending } = useApplyTagMapping();

  // Only expenses: expense categories. Only income: income ones (or a refund). Mixed: all.
  const movementType =
    combo.expense_count > 0 && combo.income_count === 0
      ? 'expense'
      : combo.income_count > 0 && combo.expense_count === 0
        ? 'income'
        : undefined;
  const others = combo.transaction_count - combo.expense_count - combo.income_count;

  const handleApply = () =>
    apply(
      {
        tag_names: combo.tag_names,
        category_id: categoryId || undefined,
        person_id: personId || undefined,
      },
      {
        onSuccess: result => {
          if (result.skipped_count > 0) {
            toast.warning(`Updated ${result.updated_count}, skipped ${result.skipped_count}`, {
              description:
                "The skipped ones don't fit that category's kind. They stay in the list.",
            });
          } else {
            toast.success(`Updated ${result.updated_count} transactions`);
          }
        },
      }
    );

  return (
    <li className="rounded-2xl border border-border/80 bg-card p-4 shadow-[var(--shadow-panel)]">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {combo.tag_names.map(name => (
              <span
                key={name}
                className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground"
              >
                {name}
              </span>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {combo.transaction_count} transactions
            {combo.expense_count > 0 && ` · ${combo.expense_count} expenses`}
            {combo.income_count > 0 && ` · ${combo.income_count} income`}
            {others > 0 && ` · ${others} transfers or investments (no category)`}
          </p>
          {combo.sample_descriptions.length > 0 && (
            <p
              className="truncate text-xs text-muted-foreground/80"
              title={combo.sample_descriptions.join(' · ')}
            >
              e.g. {combo.sample_descriptions.join(' · ')}
            </p>
          )}
        </div>
        <div className="grid shrink-0 grid-cols-1 gap-2 sm:grid-cols-[14rem_10rem_auto] sm:items-center">
          <CategoryPicker
            value={categoryId}
            onChange={setCategoryId}
            movementType={movementType}
            size="sm"
          />
          <PersonPicker value={personId} onChange={setPersonId} size="sm" />
          <Button
            size="sm"
            onClick={handleApply}
            disabled={isPending || (!categoryId && !personId)}
          >
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Apply
          </Button>
        </div>
      </div>
    </li>
  );
};
