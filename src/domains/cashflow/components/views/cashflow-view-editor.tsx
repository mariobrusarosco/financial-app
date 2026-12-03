import { useEffect, useRef, useState } from 'react';
import type { DragEvent, FormEvent, ReactNode } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  GripVertical,
  IndentDecrease,
  IndentIncrease,
  ListPlus,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import { Button } from '@/domains/ui-system/components/button';
import { Input } from '@/domains/ui-system/components/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/domains/ui-system/components/popover';
import { cn } from '@/domains/ui-system/utils';
import { TagChip } from '@/domains/tags/components/tag-chip';
import { TagPicker } from '@/domains/tags/components/tag-picker';
import { useTags } from '@/domains/tags/hooks/use-tags';
import type { I_Tag } from '@/domains/tags/types/types-and-interfaces';
import { useCashflowViews } from '@/domains/cashflow/hooks/use-cashflow-views';
import type {
  I_CashflowViewResponse,
  I_CashflowViewUpdatePayload,
  T_CashflowViewGroupMatch,
} from '@/domains/cashflow/types/index';
import {
  canMoveGroupTo,
  createDraftGroup,
  getGroupProblem,
  haveSameGroups,
  listDraftGroups,
  moveGroupTo,
  replaceDraftGroup,
  toGroupInputId,
  toGroupsPayload,
} from '@/domains/cashflow/utils/cashflow-view-drafts';
import type { I_DraftGroup, T_DropPosition } from '@/domains/cashflow/utils/cashflow-view-drafts';
import { MAX_GROUP_DEPTH, describeChainTags } from '@/domains/cashflow/utils/cashflow-views';

const VIEW_NAME_INPUT_ID = 'cashflow-view-editor-name';
// Same indentation as the view itself, so editing keeps the shape the user just looked at
const FULLY_INDENTED_LEVELS = 4;
// Chips shown in a row; the rest are counted ("+2"), and all of them show in the tags popover
const TAGS_SHOWN_IN_ROW = 2;

interface CashflowViewEditorProps {
  view: I_CashflowViewResponse;
  // Closes the editor, after saving or without changes
  onDone: () => void;
}

interface I_DropTarget {
  key: string;
  position: T_DropPosition;
}

/**
 * The Cashflow panel's edit mode: the view's groups in the same tree, one line each. A line
 * renames its group in place, opens its tags in a popover, and moves it (drag it by its handle,
 * or use its menu). Nothing is saved until Save, which takes the user to what's missing.
 */
export const CashflowViewEditor = ({ view, onDone }: CashflowViewEditorProps) => {
  const [name, setName] = useState(view.name);
  const [groups, setGroups] = useState<I_DraftGroup[]>(() =>
    view.groups.length > 0 ? view.groups.map(createDraftGroup) : [createDraftGroup()]
  );
  // Problems are pointed out only once Save was tried
  const [hasTriedSaving, setHasTriedSaving] = useState(false);
  const [draggedKey, setDraggedKey] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<I_DropTarget | null>(null);
  // A group whose name field takes the focus once it's rendered
  const groupToFocusRef = useRef<string | null>(null);
  const { mutations } = useCashflowViews();
  // Includes inactive tags, so groups that still use one can show its name
  const {
    tags: { query: tagsQuery },
  } = useTags({ includeInactive: true });
  const tags = tagsQuery.data ?? [];
  const isSaving = mutations.update.isPending;

  useEffect(function FocusRequestedGroup() {
    const key = groupToFocusRef.current;
    if (!key) return;
    const input = document.getElementById(toGroupInputId(key));
    if (!input) return;
    groupToFocusRef.current = null;
    input.focus();
  });

  const updateGroup = (key: string, changes: Partial<I_DraftGroup>) =>
    setGroups(current => replaceDraftGroup(current, key, group => ({ ...group, ...changes })));
  const addGroup = () => {
    const group = createDraftGroup();
    setGroups(current => [...current, group]);
    groupToFocusRef.current = group.key;
  };
  // The parent keeps its tags: the new group narrows them down
  const addGroupInside = (parentKey: string) => {
    const group = createDraftGroup();
    setGroups(current =>
      replaceDraftGroup(current, parentKey, parent => ({
        ...parent,
        groups: [...parent.groups, group],
      }))
    );
    groupToFocusRef.current = group.key;
  };
  const moveGroup = (key: string, targetKey: string, position: T_DropPosition) =>
    setGroups(current => moveGroupTo(current, key, targetKey, position));
  const deleteGroup = (key: string) =>
    setGroups(current => replaceDraftGroup(current, key, () => null));

  const trimmedName = name.trim();
  const isViewNameMissing = hasTriedSaving && trimmedName.length === 0;
  const isInactiveTag = (tagId: string) => tags.find(tag => tag.id === tagId)?.is_active === false;
  const willSendGroups = !haveSameGroups(toGroupsPayload(groups), view.groups);
  // Deactivated tags still count in existing views, but the API rejects saving groups with them
  const groupsNeedingAttention = listDraftGroups(groups).filter(
    group =>
      getGroupProblem(group) !== null || (willSendGroups && group.tag_ids.some(isInactiveTag))
  );

  const endDrag = () => {
    setDraggedKey(null);
    setDropTarget(null);
  };
  const handleDragOver = (event: DragEvent<HTMLDivElement>, targetKey: string) => {
    if (!draggedKey) return;
    const position = toDropPosition(event);
    if (!canMoveGroupTo(groups, draggedKey, targetKey, position)) {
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
    if (draggedKey && dropTarget) moveGroup(draggedKey, dropTarget.key, dropTarget.position);
    endDrag();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSaving) return;
    setHasTriedSaving(true);

    // Takes the user to the first thing to fix, which now says what's missing
    if (trimmedName.length === 0) {
      document.getElementById(VIEW_NAME_INPUT_ID)?.focus();
      return;
    }
    const firstGroupToFix = groupsNeedingAttention[0];
    if (firstGroupToFix) {
      document.getElementById(toGroupInputId(firstGroupToFix.key))?.focus();
      return;
    }

    // Only send what changed: `groups` replaces the whole tree on the API
    const groupsPayload = toGroupsPayload(groups);
    const payload: I_CashflowViewUpdatePayload = {};
    if (trimmedName !== view.name) payload.name = trimmedName;
    if (!haveSameGroups(groupsPayload, view.groups)) payload.groups = groupsPayload;

    if (Object.keys(payload).length === 0) {
      onDone();
      return;
    }
    mutations.update.mutate({ viewId: view.id, payload }, { onSuccess: onDone });
  };

  const renderGroup = (
    group: I_DraftGroup,
    ancestors: I_DraftGroup[],
    siblings: I_DraftGroup[]
  ) => {
    const chain = [...ancestors, group];
    const level = chain.length;
    const parent = ancestors[ancestors.length - 1];
    const index = siblings.findIndex(sibling => sibling.key === group.key);
    const previous = siblings[index - 1];
    const next = siblings[index + 1];
    const inputId = toGroupInputId(group.key);
    const groupTags = group.tag_ids
      .map(tagId => tags.find(tag => tag.id === tagId))
      .filter((tag): tag is I_Tag => Boolean(tag));
    const inactiveTags = willSendGroups ? groupTags.filter(tag => !tag.is_active) : [];
    const problem = hasTriedSaving
      ? (getGroupProblem(group) ?? (inactiveTags.length > 0 ? 'Remove its inactive tags' : null))
      : null;
    const drop = dropTarget?.key === group.key ? dropTarget.position : null;
    const groupsInsideCount = listDraftGroups(group.groups).length;
    const displayName = group.name.trim() || 'this group';

    return (
      <li key={group.key}>
        <div
          data-group-row
          onDragOver={event => handleDragOver(event, group.key)}
          onDrop={handleDrop}
          className={cn(
            'group/row relative flex h-10 items-center gap-1 rounded-lg pr-1 transition-colors',
            'hover:bg-muted/50 focus-within:bg-muted/50',
            draggedKey === group.key && 'opacity-40',
            drop === 'inside' && 'bg-muted ring-2 ring-inset ring-foreground/20'
          )}
        >
          {/* Only the handle starts a drag, so selecting text in the name still works */}
          <div
            draggable
            onDragStart={event => {
              event.dataTransfer.effectAllowed = 'move';
              // Firefox only starts a drag that carries data
              event.dataTransfer.setData('text/plain', group.key);
              const row = event.currentTarget.closest<HTMLElement>('[data-group-row]');
              if (row) event.dataTransfer.setDragImage(row, 16, row.offsetHeight / 2);
              setDraggedKey(group.key);
            }}
            onDragEnd={endDrag}
            aria-hidden
            title="Drag to move"
            className="hidden h-8 w-5 shrink-0 cursor-grab items-center justify-center text-muted-foreground/40 group-hover/row:text-muted-foreground active:cursor-grabbing md:flex"
          >
            <GripVertical className="h-4 w-4" />
          </div>

          <input
            id={inputId}
            value={group.name}
            onChange={event => updateGroup(group.key, { name: event.target.value })}
            placeholder="Group name"
            aria-label="Group name"
            aria-invalid={problem ? true : undefined}
            aria-describedby={problem ? `${inputId}-problem` : undefined}
            className={cn(
              'h-8 min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 text-sm font-semibold text-primary outline-none transition-colors',
              'placeholder:font-normal placeholder:text-muted-foreground',
              'hover:border-border focus-visible:border-input focus-visible:bg-card focus-visible:ring-2 focus-visible:ring-foreground/10',
              problem && 'border-destructive/60 hover:border-destructive/60'
            )}
          />

          <GroupTagsButton
            group={group}
            ancestors={ancestors}
            groupTags={groupTags}
            inactiveTagNames={inactiveTags.map(tag => tag.name)}
            tagNameOf={tagId => tags.find(tag => tag.id === tagId)?.name ?? 'unknown tag'}
            onChange={changes => updateGroup(group.key, changes)}
          />

          {/* Only the actions the group can take, in the same order on every line */}
          <div className="flex shrink-0 items-center">
            <ActionButton
              icon={<ListPlus />}
              label={`Add group inside ${displayName}`}
              onClick={level < MAX_GROUP_DEPTH ? () => addGroupInside(group.key) : undefined}
            />
            <ActionButton
              icon={<ArrowUp />}
              label={`Move ${displayName} up`}
              onClick={previous ? () => moveGroup(group.key, previous.key, 'before') : undefined}
            />
            <ActionButton
              icon={<ArrowDown />}
              label={`Move ${displayName} down`}
              onClick={next ? () => moveGroup(group.key, next.key, 'after') : undefined}
            />
            <ActionButton
              icon={<IndentIncrease />}
              label={`Move ${displayName} into ${previous?.name.trim() || 'the group above'}`}
              onClick={
                previous && canMoveGroupTo(groups, group.key, previous.key, 'inside')
                  ? () => moveGroup(group.key, previous.key, 'inside')
                  : undefined
              }
            />
            <ActionButton
              icon={<IndentDecrease />}
              label={`Move ${displayName} out of ${parent?.name.trim() || 'its group'}`}
              onClick={parent ? () => moveGroup(group.key, parent.key, 'after') : undefined}
            />
            <ActionButton
              icon={<Trash2 />}
              label={
                groupsInsideCount > 0
                  ? `Delete ${displayName} with the ${groupsInsideCount} inside`
                  : `Delete ${displayName}`
              }
              onClick={() => deleteGroup(group.key)}
              className="hover:bg-destructive/10 hover:text-destructive"
            />
          </div>

          {drop === 'before' && <DropLine className="-top-px" />}
          {drop === 'after' && <DropLine className="-bottom-px" />}
        </div>

        {problem && (
          <p
            id={`${inputId}-problem`}
            className="flex items-center gap-1 pb-1 pl-8 text-xs text-destructive"
          >
            <AlertCircle className="h-3 w-3 shrink-0" />
            {problem}
          </p>
        )}

        {group.groups.length > 0 && (
          <ul
            className={cn(
              'border-l border-border/70',
              level < FULLY_INDENTED_LEVELS ? 'ml-4 pl-2' : 'pl-1'
            )}
          >
            {group.groups.map(child => renderGroup(child, chain, group.groups))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 sm:w-72">
          <Input
            id={VIEW_NAME_INPUT_ID}
            value={name}
            onChange={event => setName(event.target.value)}
            aria-label="View name"
            aria-invalid={isViewNameMissing ? true : undefined}
            aria-describedby={isViewNameMissing ? `${VIEW_NAME_INPUT_ID}-error` : undefined}
            className="h-9 font-semibold"
          />
          {isViewNameMissing && (
            <p id={`${VIEW_NAME_INPUT_ID}-error`} className="mt-1 text-xs text-destructive">
              Name this view
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onDone}>
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={isSaving}
            className="bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save view
          </Button>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        A group shows the expenses with its tags; a group inside it narrows them down. Drag a group
        by its handle, or use the arrows on its line to move it.
      </p>

      <ul aria-label="Groups" className="space-y-0.5">
        {groups.map(group => renderGroup(group, [], groups))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={addGroup}
          className="text-muted-foreground"
        >
          <Plus className="h-4 w-4" />
          Add group
        </Button>
        {hasTriedSaving && groupsNeedingAttention.length > 0 && (
          <p role="alert" className="text-sm text-destructive">
            {groupsNeedingAttention.length === 1
              ? '1 group needs attention'
              : `${groupsNeedingAttention.length} groups need attention`}
          </p>
        )}
      </div>
    </form>
  );
};

/**
 * A group's tags in its line: the first chips and a count of the rest. It opens everything about
 * them in a popover: pick tags, any or all, and what the group shows with its parents' tags.
 */
const GroupTagsButton = ({
  group,
  ancestors,
  groupTags,
  inactiveTagNames,
  tagNameOf,
  onChange,
}: {
  group: I_DraftGroup;
  ancestors: I_DraftGroup[];
  groupTags: I_Tag[];
  inactiveTagNames: string[];
  tagNameOf: (tagId: string) => string;
  onChange: (changes: Partial<I_DraftGroup>) => void;
}) => {
  const shownTags = groupTags.slice(0, TAGS_SHOWN_IN_ROW);
  const hiddenCount = groupTags.length - shownTags.length;
  const hasTags = group.tag_ids.length > 0;
  const hasTaggedParent = ancestors.some(ancestor => ancestor.tag_ids.length > 0);
  const groupName = group.name.trim() || 'this group';

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={
            hasTags
              ? `Tags of ${groupName}: ${groupTags.map(tag => tag.name).join(', ')}`
              : `Add tags to ${groupName}`
          }
          className={cn(
            'flex h-8 min-w-0 max-w-[45%] shrink-0 items-center gap-1 rounded-md px-1.5 text-xs transition-colors',
            'hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            'data-[state=open]:bg-muted'
          )}
        >
          {hasTags ? (
            <>
              {shownTags.map(tag => (
                <TagChip key={tag.id} tag={tag} className="max-w-[7rem]" />
              ))}
              {hiddenCount > 0 && (
                <span className="shrink-0 font-medium text-muted-foreground">+{hiddenCount}</span>
              )}
            </>
          ) : (
            <span className="flex items-center gap-1 text-muted-foreground">
              <Plus className="h-3 w-3" />
              <span className="hidden sm:inline">Add tags</span>
              <span className="sm:hidden">Tags</span>
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(92vw,24rem)] p-0" align="end">
        <TagPicker
          value={group.tag_ids}
          onValueChange={tagIds => onChange({ tag_ids: tagIds })}
          historicalTags={groupTags}
        />
        <div className="space-y-3 border-t p-3">
          {/* With one tag, "any" and "all" match the same expenses */}
          {group.tag_ids.length > 1 && (
            <MatchSwitch value={group.match} onChange={match => onChange({ match })} />
          )}
          <PopoverNote title="Shows">
            {hasTags
              ? `Expenses tagged ${describeChainTags([...ancestors, group], tagNameOf)}`
              : group.groups.length > 0
                ? 'No tags: the expenses of the groups inside it, each counted once'
                : 'Add tags, or add a group inside it from its menu'}
          </PopoverNote>
          {hasTags && hasTaggedParent && (
            <p className="text-xs text-muted-foreground">
              Includes the tags of the groups above it.
            </p>
          )}
          {hasTags && group.groups.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Expenses that fit none of the groups inside it show as &ldquo;Other&rdquo;.
            </p>
          )}
          {inactiveTagNames.length > 0 && (
            <p className="flex items-start gap-1.5 rounded-lg bg-warning/10 px-2.5 py-2 text-xs text-warning">
              <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
              {inactiveTagNames.join(', ')} {inactiveTagNames.length === 1 ? 'is' : 'are'} inactive
              and can&apos;t be saved in a group. Remove{' '}
              {inactiveTagNames.length === 1 ? 'it' : 'them'} above.
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};

/**
 * One of a line's actions, as an icon (its label shows on hover and is read out). Left out when
 * the group can't take it.
 */
const ActionButton = ({
  icon,
  label,
  onClick,
  className,
}: {
  icon: ReactNode;
  label: string;
  onClick?: () => void;
  className?: string;
}) =>
  onClick && (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn('h-7 w-7 text-muted-foreground', className)}
    >
      {icon}
    </Button>
  );

const PopoverNote = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="space-y-0.5">
    <p className="text-xs font-medium text-muted-foreground">{title}</p>
    <p className="text-sm">{children}</p>
  </div>
);

const MATCH_OPTIONS: { value: T_CashflowViewGroupMatch; label: string }[] = [
  { value: 'any', label: 'Any of these tags' },
  { value: 'all', label: 'All of these tags' },
];

const MatchSwitch = ({
  value,
  onChange,
}: {
  value: T_CashflowViewGroupMatch;
  onChange: (match: T_CashflowViewGroupMatch) => void;
}) => (
  <div
    role="group"
    aria-label="Expenses with any or all of its tags"
    className="inline-flex rounded-lg bg-muted p-0.5 text-xs text-muted-foreground"
  >
    {MATCH_OPTIONS.map(option => (
      <button
        key={option.value}
        type="button"
        aria-pressed={value === option.value}
        onClick={() => onChange(option.value)}
        className={cn(
          'rounded-md px-2.5 py-1 font-medium transition-colors',
          value === option.value
            ? 'bg-background text-foreground shadow-sm'
            : 'hover:text-foreground'
        )}
      >
        {option.label}
      </button>
    ))}
  </div>
);

const DropLine = ({ className }: { className: string }) => (
  <span
    aria-hidden
    className={cn('absolute inset-x-1 h-0.5 rounded-full bg-foreground/60', className)}
  />
);

// Top third: above the group. Bottom third: below it. Middle: inside it
const toDropPosition = (event: DragEvent<HTMLElement>): T_DropPosition => {
  const rect = event.currentTarget.getBoundingClientRect();
  const offset = (event.clientY - rect.top) / rect.height;
  if (offset < 1 / 3) return 'before';
  if (offset > 2 / 3) return 'after';
  return 'inside';
};
