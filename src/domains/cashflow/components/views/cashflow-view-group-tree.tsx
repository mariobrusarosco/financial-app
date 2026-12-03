import { useState } from 'react';
import type { DragEvent } from 'react';
import { AlertCircle, GripVertical, Plus } from 'lucide-react';
import { Button } from '@/domains/ui-system/components/button';
import { cn } from '@/domains/ui-system/utils';
import type { I_DraftGroup, T_DropPosition } from '@/domains/cashflow/utils/cashflow-view-drafts';

interface CashflowViewGroupTreeProps {
  groups: I_DraftGroup[];
  selectedKey: string | null;
  // Groups pointed out after Save was tried
  keysNeedingAttention: Set<string>;
  onSelect: (key: string) => void;
  canMove: (key: string, targetKey: string, position: T_DropPosition) => boolean;
  onMove: (key: string, targetKey: string, position: T_DropPosition) => void;
  onAddGroup: () => void;
}

interface I_DropTarget {
  key: string;
  position: T_DropPosition;
}

/**
 * The view's groups by name, as a tree. Selecting one edits it in the details panel. With a
 * mouse, groups can be dragged above, below, or into another group (the details panel has
 * buttons for the same moves, which is how touch screens move them).
 */
export const CashflowViewGroupTree = ({
  groups,
  selectedKey,
  keysNeedingAttention,
  onSelect,
  canMove,
  onMove,
  onAddGroup,
}: CashflowViewGroupTreeProps) => {
  const [draggedKey, setDraggedKey] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<I_DropTarget | null>(null);

  const endDrag = () => {
    setDraggedKey(null);
    setDropTarget(null);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>, targetKey: string) => {
    if (!draggedKey) return;
    const position = toDropPosition(event);
    if (!canMove(draggedKey, targetKey, position)) {
      setDropTarget(null);
      return;
    }
    // Allows the drop here
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    setDropTarget(current =>
      current?.key === targetKey && current.position === position
        ? current
        : { key: targetKey, position }
    );
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (draggedKey && dropTarget) onMove(draggedKey, dropTarget.key, dropTarget.position);
    endDrag();
  };

  const renderGroup = (group: I_DraftGroup) => {
    const isSelected = group.key === selectedKey;
    const needsAttention = keysNeedingAttention.has(group.key);
    const drop = dropTarget?.key === group.key ? dropTarget.position : null;
    const trimmedName = group.name.trim();

    return (
      <li key={group.key}>
        {/* Firefox doesn't drag buttons, so the row around the button is what's dragged */}
        <div
          draggable
          onDragStart={event => {
            event.dataTransfer.effectAllowed = 'move';
            // Firefox only starts a drag that carries data
            event.dataTransfer.setData('text/plain', group.key);
            setDraggedKey(group.key);
          }}
          onDragOver={event => handleDragOver(event, group.key)}
          onDrop={handleDrop}
          onDragEnd={endDrag}
          className={cn(
            'group/row relative flex items-center rounded-md transition-colors',
            isSelected ? 'bg-brand/10' : 'hover:bg-muted/60',
            draggedKey === group.key && 'opacity-40',
            drop === 'inside' && 'ring-2 ring-inset ring-brand/50'
          )}
        >
          <GripVertical
            aria-hidden
            className="ml-1 hidden h-3.5 w-3.5 shrink-0 cursor-grab text-muted-foreground/50 group-hover/row:text-muted-foreground md:block"
          />
          <button
            type="button"
            onClick={() => onSelect(group.key)}
            aria-current={isSelected ? 'true' : undefined}
            className={cn(
              'flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-sm',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isSelected && 'font-semibold text-brand',
              needsAttention && !isSelected && 'text-destructive'
            )}
          >
            <span className={cn('truncate', !trimmedName && 'italic text-muted-foreground')}>
              {trimmedName || 'Untitled group'}
            </span>
            {needsAttention && (
              <>
                <AlertCircle
                  aria-hidden
                  className="ml-auto h-3.5 w-3.5 shrink-0 text-destructive"
                />
                <span className="sr-only">(needs attention)</span>
              </>
            )}
          </button>
          {drop === 'before' && <DropLine className="-top-px" />}
          {drop === 'after' && <DropLine className="-bottom-px" />}
        </div>

        {group.groups.length > 0 && (
          <ul className="ml-3 border-l border-border/70 pl-2">{group.groups.map(renderGroup)}</ul>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-2">
      {groups.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
          No groups yet. Add one to start.
        </p>
      ) : (
        <ul aria-label="Groups" className="space-y-0.5">
          {groups.map(renderGroup)}
        </ul>
      )}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onAddGroup}
        className="text-muted-foreground"
      >
        <Plus className="h-4 w-4" />
        Add group
      </Button>
    </div>
  );
};

const DropLine = ({ className }: { className: string }) => (
  <span aria-hidden className={cn('absolute inset-x-1 h-0.5 rounded-full bg-brand', className)} />
);

// Top third: above the group. Bottom third: below it. Middle: inside it
const toDropPosition = (event: DragEvent<HTMLElement>): T_DropPosition => {
  const rect = event.currentTarget.getBoundingClientRect();
  const offset = (event.clientY - rect.top) / rect.height;
  if (offset < 1 / 3) return 'before';
  if (offset > 2 / 3) return 'after';
  return 'inside';
};
