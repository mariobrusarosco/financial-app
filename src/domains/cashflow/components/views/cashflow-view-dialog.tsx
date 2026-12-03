import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/domains/ui-system/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/domains/ui-system/components/dialog';
import { Input } from '@/domains/ui-system/components/input';
import { Label } from '@/domains/ui-system/components/label';
import { cn } from '@/domains/ui-system/utils';
import { useTags } from '@/domains/tags/hooks/use-tags';
import { useCashflowViews } from '@/domains/cashflow/hooks/use-cashflow-views';
import type {
  I_CashflowViewResponse,
  I_CashflowViewUpdatePayload,
} from '@/domains/cashflow/types/index';
import {
  canMoveGroupTo,
  createDraftGroup,
  findDraftGroupChain,
  getGroupProblem,
  haveSameGroups,
  listDraftGroups,
  moveGroupTo,
  replaceDraftGroup,
  toGroupInputId,
  toGroupsPayload,
} from '@/domains/cashflow/utils/cashflow-view-drafts';
import type { I_DraftGroup, T_DropPosition } from '@/domains/cashflow/utils/cashflow-view-drafts';
import { CashflowViewGroupDetails } from './cashflow-view-group-details';
import { CashflowViewGroupTree } from './cashflow-view-group-tree';

const VIEW_NAME_INPUT_ID = 'cashflow-view-name';

// Small screens show one pane at a time: the tree, or the selected group's details
type T_SmallScreenPane = 'tree' | 'details';

interface CashflowViewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Omit to create a new view
  view?: I_CashflowViewResponse;
  onSaved?: (view: I_CashflowViewResponse) => void;
}

/**
 * Creates or edits a view: its groups as a tree of names on the left, and everything about the
 * selected group on the right (name, tags, what it shows, where it sits). Save stays available
 * and takes the user to what's missing instead of turning grey.
 */
export const CashflowViewDialog = ({
  open,
  onOpenChange,
  view,
  onSaved,
}: CashflowViewDialogProps) => {
  const isEditing = Boolean(view);
  const [name, setName] = useState('');
  const [groups, setGroups] = useState<I_DraftGroup[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [smallScreenPane, setSmallScreenPane] = useState<T_SmallScreenPane>('tree');
  // Problems are pointed out only once Save was tried
  const [hasTriedSaving, setHasTriedSaving] = useState(false);
  // A group whose name field takes the focus once it's rendered in the details panel
  const groupToFocusRef = useRef<string | null>(null);
  const { mutations } = useCashflowViews();
  // Includes inactive tags, so groups that still use one can show its name
  const {
    tags: { query: tagsQuery },
  } = useTags({ includeInactive: true });
  const isSaving = mutations.create.isPending || mutations.update.isPending;

  useEffect(
    function ResetFormWhenOpened() {
      if (!open) return;
      const initialGroups = view ? view.groups.map(createDraftGroup) : [createDraftGroup()];
      setName(view?.name ?? '');
      setGroups(initialGroups);
      setSelectedKey(initialGroups[0]?.key ?? null);
      setSmallScreenPane('tree');
      setHasTriedSaving(false);
    },
    [open, view]
  );

  useEffect(function FocusRequestedGroup() {
    const key = groupToFocusRef.current;
    if (!key) return;
    const input = document.getElementById(toGroupInputId(key));
    if (!input) return;
    groupToFocusRef.current = null;
    input.focus();
  });

  const selectedChain = selectedKey ? findDraftGroupChain(groups, selectedKey) : null;
  const selectedGroup = selectedChain?.[selectedChain.length - 1];
  const selectedAncestors = selectedChain?.slice(0, -1) ?? [];
  const selectedParent = selectedAncestors[selectedAncestors.length - 1];

  const showGroup = (key: string, { focusName = false } = {}) => {
    setSelectedKey(key);
    setSmallScreenPane('details');
    if (focusName) groupToFocusRef.current = key;
  };
  const updateGroup = (key: string, changes: Partial<I_DraftGroup>) =>
    setGroups(current => replaceDraftGroup(current, key, group => ({ ...group, ...changes })));
  const addGroup = () => {
    const group = createDraftGroup();
    setGroups(current => [...current, group]);
    showGroup(group.key, { focusName: true });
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
    showGroup(group.key, { focusName: true });
  };
  const moveGroup = (key: string, targetKey: string, position: T_DropPosition) =>
    setGroups(current => moveGroupTo(current, key, targetKey, position));
  // The next group to edit is the one below it, else the one above, else its parent
  const deleteGroup = (key: string, siblings: I_DraftGroup[], parent?: I_DraftGroup) => {
    const index = siblings.findIndex(sibling => sibling.key === key);
    const nextSelected = siblings[index + 1] ?? siblings[index - 1] ?? parent ?? null;
    setGroups(current => replaceDraftGroup(current, key, () => null));
    setSelectedKey(nextSelected?.key ?? null);
    if (!nextSelected) setSmallScreenPane('tree');
  };

  const trimmedName = name.trim();
  const isViewNameMissing = hasTriedSaving && trimmedName.length === 0;
  const isInactiveTag = (tagId: string) =>
    tagsQuery.data?.find(tag => tag.id === tagId)?.is_active === false;
  const willSendGroups = !view || !haveSameGroups(toGroupsPayload(groups), view.groups);
  // Deactivated tags still count in existing views, but the API rejects saving groups with them
  const groupsNeedingAttention = listDraftGroups(groups).filter(
    group =>
      getGroupProblem(group) !== null || (willSendGroups && group.tag_ids.some(isInactiveTag))
  );
  const keysNeedingAttention = new Set(
    hasTriedSaving ? groupsNeedingAttention.map(group => group.key) : []
  );
  const close = () => onOpenChange(false);
  const handleSaved = (savedView: I_CashflowViewResponse) => {
    onSaved?.(savedView);
    close();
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
      showGroup(firstGroupToFix.key, { focusName: true });
      return;
    }

    const groupsPayload = toGroupsPayload(groups);

    if (!view) {
      mutations.create.mutate(
        { name: trimmedName, groups: groupsPayload },
        { onSuccess: handleSaved }
      );
      return;
    }

    // Only send what changed: `groups` replaces the whole tree on the API
    const payload: I_CashflowViewUpdatePayload = {};
    if (trimmedName !== view.name) payload.name = trimmedName;
    if (!haveSameGroups(groupsPayload, view.groups)) payload.groups = groupsPayload;

    if (Object.keys(payload).length === 0) {
      close();
      return;
    }
    mutations.update.mutate({ viewId: view.id, payload }, { onSuccess: handleSaved });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <form onSubmit={handleSubmit} noValidate className="grid min-w-0 gap-5">
          <DialogHeader>
            <DialogTitle>{isEditing ? 'Edit view' : 'New view'}</DialogTitle>
            <DialogDescription>
              Groups show the expenses with their tags, and groups inside a group narrow it down.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor={VIEW_NAME_INPUT_ID}>View name</Label>
            <Input
              id={VIEW_NAME_INPUT_ID}
              value={name}
              onChange={event => setName(event.target.value)}
              placeholder="By person"
              aria-invalid={isViewNameMissing ? true : undefined}
              aria-describedby={isViewNameMissing ? `${VIEW_NAME_INPUT_ID}-error` : undefined}
              // Only a new view starts here; an existing one is usually opened to edit its groups
              autoFocus={!isEditing}
            />
            {isViewNameMissing && (
              <p id={`${VIEW_NAME_INPUT_ID}-error`} className="text-xs text-destructive">
                Name this view
              </p>
            )}
          </div>

          <div className="grid gap-4 border-t pt-4 md:h-[26rem] md:grid-cols-[14rem_minmax(0,1fr)]">
            <div
              className={cn(
                'min-h-0 md:block md:overflow-y-auto md:border-r md:pr-3',
                smallScreenPane === 'details' && 'hidden'
              )}
            >
              <CashflowViewGroupTree
                groups={groups}
                selectedKey={selectedKey}
                keysNeedingAttention={keysNeedingAttention}
                onSelect={key => showGroup(key)}
                canMove={(key, targetKey, position) =>
                  canMoveGroupTo(groups, key, targetKey, position)
                }
                onMove={moveGroup}
                onAddGroup={addGroup}
              />
            </div>

            <div
              className={cn(
                'min-h-0 min-w-0 md:block md:overflow-y-auto md:px-1',
                smallScreenPane === 'tree' && 'hidden'
              )}
            >
              {selectedGroup ? (
                <CashflowViewGroupDetails
                  // A fresh panel per group, so popovers and focus don't carry over
                  key={selectedGroup.key}
                  group={selectedGroup}
                  ancestors={selectedAncestors}
                  siblings={selectedParent ? selectedParent.groups : groups}
                  tags={tagsQuery.data ?? []}
                  hasTriedSaving={hasTriedSaving}
                  willSendGroups={willSendGroups}
                  onChange={changes => updateGroup(selectedGroup.key, changes)}
                  onAddGroupInside={() => addGroupInside(selectedGroup.key)}
                  canMove={(targetKey, position) =>
                    canMoveGroupTo(groups, selectedGroup.key, targetKey, position)
                  }
                  onMove={(targetKey, position) =>
                    moveGroup(selectedGroup.key, targetKey, position)
                  }
                  onDelete={() =>
                    deleteGroup(
                      selectedGroup.key,
                      selectedParent ? selectedParent.groups : groups,
                      selectedParent
                    )
                  }
                  onSelect={key => showGroup(key)}
                  onBack={() => setSmallScreenPane('tree')}
                />
              ) : (
                <p className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
                  {groups.length > 0 ? 'Select a group to edit it.' : 'Add a group to start.'}
                </p>
              )}
            </div>
          </div>

          {hasTriedSaving && groupsNeedingAttention.length > 0 && (
            <p role="alert" className="text-right text-sm text-destructive">
              {groupsNeedingAttention.length === 1
                ? '1 group needs attention'
                : `${groupsNeedingAttention.length} groups need attention`}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEditing ? 'Save view' : 'Create view'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
