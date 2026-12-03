import { useEffect, useMemo, useState } from 'react';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/domains/ui-system/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/domains/ui-system/components/dialog';
import { cn } from '@/domains/ui-system/utils';
import { CashflowViewBreakdown } from '@/domains/cashflow/components/views/cashflow-view-breakdown';
import { CashflowViewDialog } from '@/domains/cashflow/components/views/cashflow-view-dialog';
import { CashflowViewEditor } from '@/domains/cashflow/components/views/cashflow-view-editor';
import { useCashflowViews } from '@/domains/cashflow/hooks/use-cashflow-views';
import type { I_CashflowViewResponse } from '@/domains/cashflow/types/index';
import {
  readLastViewId,
  resolveSelectedViewId,
  saveLastViewId,
} from '@/domains/cashflow/utils/cashflow-views';

type T_EditorState = { mode: 'create' } | { mode: 'edit'; view: I_CashflowViewResponse } | null;

interface CashflowViewsPanelProps {
  from?: string;
  to?: string;
}

export const CashflowViewsPanel = ({ from, to }: CashflowViewsPanelProps) => {
  const [preferredViewId, setPreferredViewId] = useState<string | null>(() => readLastViewId());
  const [editorState, setEditorState] = useState<T_EditorState>(null);
  // Edit mode: the selected view's groups become editable in place
  const [isEditingView, setIsEditingView] = useState(false);
  const [viewToDelete, setViewToDelete] = useState<I_CashflowViewResponse | null>(null);

  const { query: viewsQuery, mutations } = useCashflowViews();
  const views = useMemo(() => viewsQuery.data ?? [], [viewsQuery.data]);
  const selectedViewId = resolveSelectedViewId(views, preferredViewId);
  const selectedView = views.find(view => view.id === selectedViewId);

  useEffect(
    function RememberSelectedView() {
      if (selectedViewId) saveLastViewId(selectedViewId);
    },
    [selectedViewId]
  );

  const confirmDelete = () => {
    if (!viewToDelete) return;
    mutations.delete.mutate(viewToDelete.id, { onSuccess: () => setViewToDelete(null) });
  };

  return (
    <section
      data-ui="cashflow-views-panel"
      className="space-y-5 rounded-2xl border border-border/80 bg-card p-5 shadow-[var(--shadow-panel)]"
    >
      <div>
        <h3 className="text-lg font-semibold text-primary">Views</h3>
        <p className="text-sm text-muted-foreground">
          Look at your expenses from different angles. An expense can be in more than one group, so
          group totals aren&apos;t added up.
        </p>
      </div>

      {viewsQuery.isLoading ? (
        <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading views…
        </div>
      ) : viewsQuery.isError ? (
        <div className="rounded-xl border border-dashed p-6 text-center">
          <p className="text-sm font-medium">Views aren&apos;t available right now</p>
          <p className="mt-1 text-sm text-muted-foreground">
            We couldn&apos;t load your views. Try again in a moment.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => void viewsQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : views.length === 0 ? (
        <div className="rounded-xl border border-dashed p-6 text-center">
          <p className="text-sm font-medium">No views yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            For example, a &ldquo;By person&rdquo; view with a Family group (rent, food) and a
            Personal group.
          </p>
          <Button type="button" className="mt-4" onClick={() => setEditorState({ mode: 'create' })}>
            <Plus className="h-4 w-4" />
            Create your first view
          </Button>
        </div>
      ) : (
        <>
          {/* Hidden while editing, so switching views can't drop unsaved changes */}
          {!isEditingView && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="tablist"
                aria-label="Views"
              >
                {views.map(view => (
                  <button
                    key={view.id}
                    type="button"
                    role="tab"
                    aria-selected={view.id === selectedViewId}
                    onClick={() => setPreferredViewId(view.id)}
                    className={cn(
                      'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                      view.id === selectedViewId
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'bg-muted text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {view.name}
                  </button>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditorState({ mode: 'create' })}
                >
                  <Plus className="h-4 w-4" />
                  New view
                </Button>
              </div>

              {selectedView && (
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setIsEditingView(true)}
                    aria-label={`Edit ${selectedView.name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setViewToDelete(selectedView)}
                    aria-label={`Delete ${selectedView.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          )}

          {selectedView &&
            (isEditingView ? (
              <CashflowViewEditor
                key={selectedView.id}
                view={selectedView}
                onDone={() => setIsEditingView(false)}
              />
            ) : (
              <CashflowViewBreakdown
                // Starts at the view's top level when another view is picked
                key={selectedView.id}
                view={selectedView}
                from={from}
                to={to}
                onEdit={() => setIsEditingView(true)}
              />
            ))}
        </>
      )}

      <CashflowViewDialog
        open={editorState !== null}
        onOpenChange={open => !open && setEditorState(null)}
        view={editorState?.mode === 'edit' ? editorState.view : undefined}
        onSaved={savedView => setPreferredViewId(savedView.id)}
      />

      <Dialog open={viewToDelete !== null} onOpenChange={open => !open && setViewToDelete(null)}>
        <DialogContent showCloseButton={false} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete &ldquo;{viewToDelete?.name}&rdquo;?</DialogTitle>
            <DialogDescription>
              Only the view is removed. Your tags and transactions stay as they are.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setViewToDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={mutations.delete.isPending}
            >
              {mutations.delete.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Delete view
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
};
