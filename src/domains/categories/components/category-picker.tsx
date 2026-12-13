import { useMemo } from 'react';
import type { T_TransactionType } from '@/domains/transactions/types/types-and-interfaces';
import { useClassification, useCreateCategory } from '../hooks';
import type { T_CategoryKind } from '../types/types-and-interfaces';
import { categoryFits, groupPath } from '../utils/tree';
import { OptionPicker, type I_PickerSection } from './option-picker';

interface CategoryPickerProps {
  // '' means uncategorized
  value: string;
  onChange: (categoryId: string) => void;
  // Limits the list to categories that fit this transaction type
  movementType?: T_TransactionType;
  // Without a movement type: only this kind
  kind?: T_CategoryKind;
  // Label of the empty choice; '' still means no category of its own
  emptyLabel?: string;
  size?: 'default' | 'sm';
  className?: string;
  disabled?: boolean;
}

export const CategoryPicker = ({
  value,
  onChange,
  movementType,
  kind,
  emptyLabel = 'Uncategorized',
  size,
  className,
  disabled,
}: CategoryPickerProps) => {
  const { data } = useClassification();
  const { mutateAsync: createCategory } = useCreateCategory();

  const sections = useMemo<I_PickerSection[]>(() => {
    const categories = data?.categories ?? [];
    const groups = data?.groups ?? [];
    const fits = categories.filter(category =>
      movementType ? categoryFits(category.kind, movementType) : !kind || category.kind === kind
    );
    const toSection = (sectionKind: T_CategoryKind, heading?: string): I_PickerSection => ({
      heading,
      options: fits
        .filter(category => category.kind === sectionKind)
        .map(category => ({
          id: category.id,
          label: category.name,
          hint: groupPath(category.group_id, groups) || undefined,
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    });
    // Income can also take an expense category: that's a refund
    if (movementType === 'income') {
      return [toSection('income', 'Income'), toSection('expense', 'Refund of an expense')];
    }
    if (movementType === 'expense') return [toSection('expense')];
    if (kind) return [toSection(kind)];
    return [toSection('expense', 'Expense'), toSection('income', 'Income')];
  }, [data, movementType, kind]);

  const createKind: T_CategoryKind = movementType === 'income' ? 'income' : (kind ?? 'expense');

  return (
    <OptionPicker
      value={value}
      onChange={onChange}
      sections={sections}
      emptyLabel={emptyLabel}
      searchPlaceholder="Search or create a category"
      ariaLabel="Category"
      onCreate={async name => (await createCategory({ name, kind: createKind })).id}
      size={size}
      className={className}
      disabled={disabled}
    />
  );
};
