import type { ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  IndentDecrease,
  IndentIncrease,
  ListPlus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/domains/ui-system/components/button';
import { Input } from '@/domains/ui-system/components/input';
import { Label } from '@/domains/ui-system/components/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/domains/ui-system/components/popover';
import { cn } from '@/domains/ui-system/utils';
import { TagChip } from '@/domains/tags/components/tag-chip';
import { TagPicker } from '@/domains/tags/components/tag-picker';
import type { I_Tag } from '@/domains/tags/types/types-and-interfaces';
import type { T_CashflowViewGroupMatch } from '@/domains/cashflow/types/index';
import {
  NEEDS_TAGS_OR_GROUPS,
  listDraftGroups,
  toGroupInputId,
} from '@/domains/cashflow/utils/cashflow-view-drafts';
import type { I_DraftGroup, T_DropPosition } from '@/domains/cashflow/utils/cashflow-view-drafts';
import { MAX_GROUP_DEPTH, describeChainTags } from '@/domains/cashflow/utils/cashflow-views';

interface CashflowViewGroupDetailsProps {
  group: I_DraftGroup;
  // Its parents, from its top-level group down
  ancestors: I_DraftGroup[];
  // The list it's in (its parent's groups, or the view's)
  siblings: I_DraftGroup[];
  // Every known tag, inactive ones included
  tags: I_Tag[];
  hasTriedSaving: boolean;
  // Inactive tags only block saving when the groups will be sent
  willSendGroups: boolean;
  onChange: (changes: Partial<I_DraftGroup>) => void;
  onAddGroupInside: () => void;
  canMove: (targetKey: string, position: T_DropPosition) => boolean;
  onMove: (targetKey: string, position: T_DropPosition) => void;
  onDelete: () => void;
  onSelect: (key: string) => void;
  // Back to the tree, on small screens
  onBack: () => void;
}

/** Everything about the group selected in the tree: name, tags, what it shows, and moves. */
export const CashflowViewGroupDetails = ({
  group,
  ancestors,
  siblings,
  tags,
  hasTriedSaving,
  willSendGroups,
  onChange,
  onAddGroupInside,
  canMove,
  onMove,
  onDelete,
  onSelect,
  onBack,
}: CashflowViewGroupDetailsProps) => {
  const inputId = toGroupInputId(group.key);
  const level = ancestors.length + 1;
  const parent = ancestors[ancestors.length - 1];
  const index = siblings.findIndex(sibling => sibling.key === group.key);
  const previous = siblings[index - 1];
  const next = siblings[index + 1];

  const groupTags = group.tag_ids
    .map(tagId => tags.find(tag => tag.id === tagId))
    .filter((tag): tag is I_Tag => Boolean(tag));
  const inactiveTags = willSendGroups ? groupTags.filter(tag => !tag.is_active) : [];
  const tagNameOf = (tagId: string) => tags.find(tag => tag.id === tagId)?.name ?? 'unknown tag';

  const isNameMissing = hasTriedSaving && group.name.trim().length === 0;
  const isEmpty = group.tag_ids.length === 0 && group.groups.length === 0;
  const hasTaggedParent = ancestors.some(ancestor => ancestor.tag_ids.length > 0);
  const groupsInsideCount = listDraftGroups(group.groups).length;

  const removeTag = (tagId: string) =>
    onChange({ tag_ids: group.tag_ids.filter(current => current !== tagId) });

  return (
    <div className="space-y-5">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onBack}
        className="-ml-2 text-muted-foreground md:hidden"
      >
        <ChevronLeft className="h-4 w-4" />
        All groups
      </Button>

      <div className="space-y-1.5">
        {ancestors.length > 0 && (
          <p className="truncate text-xs text-muted-foreground">
            {ancestors.map(ancestor => ancestor.name.trim() || 'Untitled group').join(' › ')} ›
          </p>
        )}
        <Label htmlFor={inputId}>Group name</Label>
        <Input
          id={inputId}
          value={group.name}
          onChange={event => onChange({ name: event.target.value })}
          placeholder={level === 1 ? 'Health' : 'Pharmacy'}
          aria-invalid={isNameMissing ? true : undefined}
          aria-describedby={isNameMissing ? `${inputId}-error` : undefined}
        />
        {isNameMissing && (
          <p id={`${inputId}-error`} className="text-xs text-destructive">
            Name this group
          </p>
        )}
      </div>

      <Section title="Tags">
        <div className="flex flex-wrap items-center gap-1.5">
          {groupTags.map(tag => (
            <TagChip key={tag.id} tag={tag} className="pr-1">
              {!tag.is_active && '(inactive)'}
              <button
                type="button"
                onClick={() => removeTag(tag.id)}
                aria-label={`Remove ${tag.name}`}
                className="rounded-full p-0.5 hover:bg-foreground/10"
              >
                <X className="h-3 w-3" />
              </button>
            </TagChip>
          ))}
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" size="sm" className="h-7 border-dashed">
                <Plus className="h-3.5 w-3.5" />
                {groupTags.length > 0 ? 'Add tag' : 'Add tags'}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[min(92vw,22rem)] p-0" align="start">
              <TagPicker
                value={group.tag_ids}
                onValueChange={tagIds => onChange({ tag_ids: tagIds })}
                historicalTags={groupTags}
              />
            </PopoverContent>
          </Popover>
        </div>

        {/* With one tag, "any" and "all" match the same expenses */}
        {group.tag_ids.length > 1 && (
          <MatchSwitch value={group.match} onChange={match => onChange({ match })} />
        )}

        {group.tag_ids.length === 0 && (
          <p
            className={cn(
              'text-xs',
              hasTriedSaving && isEmpty ? 'text-destructive' : 'text-muted-foreground'
            )}
          >
            {isEmpty ? `${NEEDS_TAGS_OR_GROUPS}.` : 'No tags: it holds the groups inside it.'}
          </p>
        )}

        <InactiveTagsWarning
          tagNames={inactiveTags.map(tag => tag.name)}
          onRemove={() =>
            onChange({
              tag_ids: group.tag_ids.filter(tagId => !inactiveTags.some(tag => tag.id === tagId)),
            })
          }
        />
      </Section>

      {!isEmpty && (
        <Section title="Shows">
          <p className="text-sm">
            {group.tag_ids.length > 0
              ? `Expenses tagged ${describeChainTags([...ancestors, group], tagNameOf)}`
              : 'The expenses of the groups inside it, each counted once'}
          </p>
          {group.tag_ids.length > 0 && hasTaggedParent && (
            <p className="text-xs text-muted-foreground">
              Includes the tags of the groups above it.
            </p>
          )}
          {group.tag_ids.length > 0 && group.groups.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Expenses that fit none of the groups inside it show as &ldquo;Other&rdquo;.
            </p>
          )}
        </Section>
      )}

      <Section title="Groups inside">
        {group.groups.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {group.groups.map(child => (
              <Button
                key={child.key}
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onSelect(child.key)}
                className="h-7"
              >
                {child.name.trim() || 'Untitled group'}
              </Button>
            ))}
          </div>
        )}
        {level < MAX_GROUP_DEPTH ? (
          <Button type="button" variant="outline" size="sm" onClick={onAddGroupInside}>
            <ListPlus className="h-4 w-4" />
            Add group inside
          </Button>
        ) : (
          <p className="text-xs text-muted-foreground">
            Groups go {MAX_GROUP_DEPTH} levels deep at most.
          </p>
        )}
      </Section>

      <Section title="Position">
        <div className="flex flex-wrap gap-1.5">
          {previous && (
            <MoveButton icon={<ArrowUp />} onClick={() => onMove(previous.key, 'before')}>
              Move up
            </MoveButton>
          )}
          {next && (
            <MoveButton icon={<ArrowDown />} onClick={() => onMove(next.key, 'after')}>
              Move down
            </MoveButton>
          )}
          {previous && canMove(previous.key, 'inside') && (
            <MoveButton icon={<IndentIncrease />} onClick={() => onMove(previous.key, 'inside')}>
              Move into {previous.name.trim() || 'the group above'}
            </MoveButton>
          )}
          {parent && (
            <MoveButton icon={<IndentDecrease />} onClick={() => onMove(parent.key, 'after')}>
              Move out of {parent.name.trim() || 'its group'}
            </MoveButton>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onDelete}
          className="-ml-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
          {groupsInsideCount > 0
            ? `Delete it and the ${groupsInsideCount} inside it`
            : 'Delete group'}
        </Button>
      </Section>
    </div>
  );
};

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-2">
    <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
    {children}
  </section>
);

const MoveButton = ({
  icon,
  onClick,
  children,
}: {
  icon: ReactNode;
  onClick: () => void;
  children: ReactNode;
}) => (
  <Button type="button" variant="outline" size="sm" onClick={onClick} className="h-7 max-w-full">
    {icon}
    <span className="truncate">{children}</span>
  </Button>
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

const InactiveTagsWarning = ({
  tagNames,
  onRemove,
}: {
  tagNames: string[];
  onRemove: () => void;
}) => {
  if (tagNames.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-warning/10 px-3 py-2 text-xs text-warning">
      <span className="flex items-center gap-1.5">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        {tagNames.join(', ')} {tagNames.length === 1 ? 'is' : 'are'} inactive and can&apos;t be
        saved in a group.
      </span>
      <button
        type="button"
        onClick={onRemove}
        className="font-semibold underline-offset-2 hover:underline"
      >
        Remove inactive tags
      </button>
    </div>
  );
};
