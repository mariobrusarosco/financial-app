import { useState } from 'react';
import { ChevronDown, ChevronRight, Loader2 } from 'lucide-react';
import { CategoryPicker } from '@/domains/categories/components/category-picker';
import { cn } from '@/domains/ui-system/utils';
import { useTypeMappings } from '../hooks/use-type-mappings';
import type { I_FamilyMappingRow } from '../utils/type-mappings';

/**
 * Which category each kind of purchase goes to. Imports use this to suggest a category for rows
 * from vendors the user hasn't taught yet.
 */
export const TypeMappingSection = () => {
  const {
    typeMappings: { isLoading, isError, families, unmappedCount, actions },
  } = useTypeMappings();

  if (isLoading) {
    return (
      <div className="grid place-items-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (isError) {
    return <p className="py-10 text-center text-sm text-destructive">Could not load the types.</p>;
  }

  return (
    <section
      data-ui="type-mapping-section"
      className="rounded-2xl border border-border/80 bg-card p-5 shadow-[var(--shadow-panel)]"
    >
      <header className="mb-4 space-y-1">
        <h2 className="text-base font-semibold text-foreground">What goes where</h2>
        <p className="text-sm text-muted-foreground">
          Pick a category for a whole family, then change single types if you want.{' '}
          {unmappedCount > 0
            ? `${unmappedCount} types have no category yet: their rows will need you on import.`
            : 'Every type has a category.'}
        </p>
      </header>
      <ul className="divide-y divide-border/60">
        {families.map(row => (
          <FamilyRow key={row.family.key} row={row} setMapping={actions.setMapping} />
        ))}
      </ul>
    </section>
  );
};

interface FamilyRowProps {
  row: I_FamilyMappingRow;
  setMapping: (key: string, categoryId: string) => void;
}

const FamilyRow = ({ row, setMapping }: FamilyRowProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const { family } = row;
  const Chevron = isOpen ? ChevronDown : ChevronRight;

  return (
    <li className="py-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setIsOpen(open => !open)}
          aria-expanded={isOpen}
          className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-medium text-foreground"
        >
          <Chevron className="h-4 w-4 text-muted-foreground" />
          {family.label_en}
          {row.unmappedCount > 0 && (
            <span className="text-xs font-normal text-muted-foreground">
              {row.unmappedCount} without a category
            </span>
          )}
        </button>
        <CategoryPicker
          value={row.categoryId}
          onChange={categoryId => setMapping(family.key, categoryId)}
          kind={family.kind === 'income' ? 'income' : 'expense'}
          size="sm"
          className="w-56"
        />
      </div>
      {isOpen && (
        <ul className="mt-2 space-y-1 pl-6">
          {row.types.map(({ type, ownCategoryId, inherited }) => (
            <li key={type.key} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="min-w-0 flex-1">{type.label_en}</span>
              {type.ambiguous ? (
                <span className="w-56 text-xs text-muted-foreground">Decided for each row</span>
              ) : (
                <CategoryPicker
                  value={ownCategoryId}
                  onChange={categoryId => setMapping(type.key, categoryId)}
                  kind={family.kind === 'income' ? 'income' : 'expense'}
                  emptyLabel={
                    inherited ? `Same as ${family.label_en}: ${inherited.name}` : undefined
                  }
                  size="sm"
                  className={cn('w-56', !ownCategoryId && 'text-muted-foreground')}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};
