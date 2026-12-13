import type { ReactNode } from 'react';
import { Folder, FolderPlus, MoreHorizontal, Plus, Tag } from 'lucide-react';
import { Button } from '@/domains/ui-system/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/domains/ui-system/components/dropdown-menu';
import {
  useCreateCategory,
  useCreateGroup,
  useDeleteCategory,
  useDeleteGroup,
  useUpdateCategory,
  useUpdateGroup,
} from '../hooks';
import type {
  I_CategoryGroupResponse,
  I_CategoryResponse,
  T_CategoryKind,
} from '../types/types-and-interfaces';
import { buildKindTree, descendantGroupIds, groupPath, type I_GroupNode } from '../utils/tree';
import type { T_ClassificationDialog } from './classification-dialog';

const NO_GROUP = 'none';
const INDENT_REM = 1.25;

interface KindTreeCardProps {
  kind: T_CategoryKind;
  categories: I_CategoryResponse[];
  groups: I_CategoryGroupResponse[];
  openDialog: (dialog: T_ClassificationDialog) => void;
}

/** The categories of one kind, inside the groups the user built. */
export const KindTreeCard = ({ kind, categories, groups, openDialog }: KindTreeCardProps) => {
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();
  const createGroup = useCreateGroup();
  const updateGroup = useUpdateGroup();
  const deleteGroup = useDeleteGroup();

  const tree = buildKindTree(kind, groups, categories);
  const kindGroups = groups.filter(group => group.kind === kind);
  const title = kind === 'expense' ? 'Expense categories' : 'Income categories';

  const groupOptions = (exclude: Set<string> = new Set()) =>
    kindGroups
      .filter(group => !exclude.has(group.id))
      .map(group => ({ value: group.id, label: groupPath(group.id, groups) }))
      .sort((a, b) => a.label.localeCompare(b.label));

  const addCategory = (groupId: string | null = null) =>
    openDialog({
      type: 'name',
      title: groupId ? `New category in ${groupPath(groupId, groups)}` : 'New category',
      confirmLabel: 'Create',
      onSubmit: name => createCategory.mutateAsync({ name, kind, group_id: groupId }),
    });

  const addGroup = (parentId: string | null = null) =>
    openDialog({
      type: 'name',
      title: parentId ? `New group in ${groupPath(parentId, groups)}` : 'New group',
      confirmLabel: 'Create',
      onSubmit: name => createGroup.mutateAsync({ name, kind, parent_id: parentId }),
    });

  const groupActions = (group: I_CategoryGroupResponse): RowAction[] => [
    { label: 'Add category here', onSelect: () => addCategory(group.id) },
    { label: 'Add group inside', onSelect: () => addGroup(group.id) },
    {
      label: 'Rename',
      onSelect: () =>
        openDialog({
          type: 'name',
          title: 'Rename group',
          initialName: group.name,
          confirmLabel: 'Save',
          onSubmit: name => updateGroup.mutateAsync({ id: group.id, data: { name } }),
        }),
    },
    {
      label: 'Move…',
      onSelect: () =>
        openDialog({
          type: 'choice',
          title: `Move ${group.name} into`,
          options: [
            { value: NO_GROUP, label: 'Top level' },
            ...groupOptions(descendantGroupIds(group.id, groups)),
          ],
          initialValue: group.parent_id ?? NO_GROUP,
          confirmLabel: 'Move',
          onSubmit: value =>
            updateGroup.mutateAsync({
              id: group.id,
              data: { parent_id: value === NO_GROUP ? null : value },
            }),
        }),
    },
    {
      label: 'Delete',
      destructive: true,
      onSelect: () =>
        openDialog({
          type: 'confirm',
          title: `Delete ${group.name}?`,
          description:
            'Its categories stay, outside any group. Groups inside it move up one level. Transactions are not touched.',
          confirmLabel: 'Delete group',
          onSubmit: () => deleteGroup.mutateAsync(group.id),
        }),
    },
  ];

  const categoryActions = (category: I_CategoryResponse): RowAction[] => [
    {
      label: 'Rename',
      onSelect: () =>
        openDialog({
          type: 'name',
          title: 'Rename category',
          initialName: category.name,
          confirmLabel: 'Save',
          onSubmit: name => updateCategory.mutateAsync({ id: category.id, data: { name } }),
        }),
    },
    {
      label: 'Move to group…',
      onSelect: () =>
        openDialog({
          type: 'choice',
          title: `Move ${category.name} to`,
          options: [{ value: NO_GROUP, label: 'Not in any group' }, ...groupOptions()],
          initialValue: category.group_id ?? NO_GROUP,
          confirmLabel: 'Move',
          onSubmit: value =>
            updateCategory.mutateAsync({
              id: category.id,
              data: { group_id: value === NO_GROUP ? null : value },
            }),
        }),
    },
    {
      label: 'Delete',
      destructive: true,
      onSelect: () =>
        openDialog({
          type: 'choice',
          title: `Delete ${category.name}?`,
          description:
            category.transaction_count > 0
              ? `Its ${category.transaction_count} transactions move to:`
              : 'No transactions use it.',
          options: [
            { value: NO_GROUP, label: 'Uncategorized' },
            ...categories
              .filter(other => other.kind === kind && other.id !== category.id)
              .map(other => ({ value: other.id, label: other.name }))
              .sort((a, b) => a.label.localeCompare(b.label)),
          ],
          initialValue: NO_GROUP,
          confirmLabel: 'Delete category',
          destructive: true,
          onSubmit: value =>
            deleteCategory.mutateAsync({
              id: category.id,
              moveTo: value === NO_GROUP ? null : value,
            }),
        }),
    },
  ];

  const isEmpty = tree.roots.length === 0 && tree.ungrouped.length === 0;

  return (
    <section
      data-ui={`kind-tree-${kind}`}
      className="rounded-2xl border border-border/80 bg-card p-5 shadow-[var(--shadow-panel)]"
    >
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => addGroup()}>
            <FolderPlus className="h-4 w-4" />
            Group
          </Button>
          <Button size="sm" onClick={() => addCategory()}>
            <Plus className="h-4 w-4" />
            Category
          </Button>
        </div>
      </header>

      {isEmpty ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          No {kind} categories yet.
        </p>
      ) : (
        <ul className="space-y-0.5">
          {tree.roots.map(node => (
            <GroupBranch
              key={node.group.id}
              node={node}
              groupActions={groupActions}
              categoryActions={categoryActions}
            />
          ))}
          {tree.ungrouped.length > 0 && (
            <>
              <li className="px-2 pt-3 pb-1 text-xs font-semibold tracking-wider text-muted-foreground/80 uppercase">
                Not in any group
              </li>
              {tree.ungrouped.map(category => (
                <CategoryRow
                  key={category.id}
                  category={category}
                  depth={0}
                  actions={categoryActions(category)}
                />
              ))}
            </>
          )}
        </ul>
      )}
    </section>
  );
};

interface RowAction {
  label: string;
  onSelect: () => void;
  destructive?: boolean;
}

const GroupBranch = ({
  node,
  groupActions,
  categoryActions,
}: {
  node: I_GroupNode;
  groupActions: (group: I_CategoryGroupResponse) => RowAction[];
  categoryActions: (category: I_CategoryResponse) => RowAction[];
}) => (
  <>
    <TreeRow
      depth={node.depth}
      icon={<Folder className="h-4 w-4 text-brand" />}
      label={<span className="font-medium">{node.group.name}</span>}
      actions={groupActions(node.group)}
    />
    {node.children.map(child => (
      <GroupBranch
        key={child.group.id}
        node={child}
        groupActions={groupActions}
        categoryActions={categoryActions}
      />
    ))}
    {node.categories.map(category => (
      <CategoryRow
        key={category.id}
        category={category}
        depth={node.depth + 1}
        actions={categoryActions(category)}
      />
    ))}
  </>
);

const CategoryRow = ({
  category,
  depth,
  actions,
}: {
  category: I_CategoryResponse;
  depth: number;
  actions: RowAction[];
}) => (
  <TreeRow
    depth={depth}
    icon={<Tag className="h-3.5 w-3.5 text-muted-foreground" />}
    label={category.name}
    meta={`${category.transaction_count}`}
    actions={actions}
  />
);

const TreeRow = ({
  depth,
  icon,
  label,
  meta,
  actions,
}: {
  depth: number;
  icon: ReactNode;
  label: ReactNode;
  meta?: string;
  actions: RowAction[];
}) => (
  <li
    className="group flex items-center gap-2 rounded-lg py-1.5 pr-1 text-sm hover:bg-muted/60"
    style={{ paddingLeft: `${0.5 + depth * INDENT_REM}rem` }}
  >
    {icon}
    <span className="min-w-0 flex-1 truncate">{label}</span>
    {meta && (
      <span className="text-xs tabular-nums text-muted-foreground" title="Transactions">
        {meta}
      </span>
    )}
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Actions">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {actions.map((action, index) => (
          <div key={action.label}>
            {action.destructive && index > 0 && <DropdownMenuSeparator />}
            <DropdownMenuItem
              onSelect={action.onSelect}
              className={action.destructive ? 'text-destructive focus:text-destructive' : undefined}
            >
              {action.label}
            </DropdownMenuItem>
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  </li>
);
