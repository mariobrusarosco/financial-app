import { useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/domains/ui-system/components/button';
import { useStarterSet } from '../hooks/use-starter-set';

interface StarterSetCardProps {
  onStartEmpty: () => void;
}

/** Shown to an account with no categories: start from a ready-made set or from nothing. */
export const StarterSetCard = ({ onStartEmpty }: StarterSetCardProps) => {
  const [isPreviewing, setIsPreviewing] = useState(false);
  const {
    starterSet: { query, isCreating, actions },
  } = useStarterSet({ enabled: isPreviewing });

  return (
    <section
      data-ui="starter-set-card"
      className="rounded-2xl border border-border/80 bg-card p-5 shadow-[var(--shadow-panel)]"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <Sparkles className="h-4 w-4 text-muted-foreground" />
            Start with a ready-made set
          </h2>
          <p className="max-w-xl text-sm text-muted-foreground">
            Common household categories, already set up so imports can suggest them from the first
            statement. Rename, move or delete any of them later.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onStartEmpty}>
            Start empty
          </Button>
          {isPreviewing ? (
            <Button size="sm" onClick={actions.create} disabled={isCreating || !query.data}>
              {isCreating && <Loader2 className="h-4 w-4 animate-spin" />}
              Create these categories
            </Button>
          ) : (
            <Button size="sm" onClick={() => setIsPreviewing(true)}>
              Preview
            </Button>
          )}
        </div>
      </header>

      {isPreviewing && (
        <div className="mt-4 min-h-24">
          {query.isLoading && (
            <div className="grid place-items-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}
          {query.isError && (
            <p className="py-6 text-center text-sm text-destructive">
              Could not load the ready-made set.
            </p>
          )}
          {query.data && (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {query.data.groups.map(group => (
                <li key={group.name}>
                  <p className="text-sm font-medium text-foreground">
                    {group.name}
                    {group.kind === 'income' && (
                      <span className="ml-2 text-xs text-muted-foreground">income</span>
                    )}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {group.categories.map(category => category.name).join(', ')}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
};
