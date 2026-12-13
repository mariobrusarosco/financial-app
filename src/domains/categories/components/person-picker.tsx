import { useMemo } from 'react';
import { useClassification, useCreatePerson } from '../hooks';
import { OptionPicker } from './option-picker';

interface PersonPickerProps {
  // '' means Me: a transaction with no person is Me's
  value: string;
  onChange: (personId: string) => void;
  size?: 'default' | 'sm';
  className?: string;
  disabled?: boolean;
}

export const PersonPicker = ({ value, onChange, size, className, disabled }: PersonPickerProps) => {
  const { data } = useClassification();
  const { mutateAsync: createPerson } = useCreatePerson();
  const people = useMemo(() => data?.people ?? [], [data]);
  const me = people.find(person => person.is_me);
  const others = people.filter(person => !person.is_me);

  return (
    <OptionPicker
      // Me's own id shows as Me too
      value={value === me?.id ? '' : value}
      onChange={id => onChange(id === me?.id ? '' : id)}
      sections={[{ options: others.map(person => ({ id: person.id, label: person.name })) }]}
      emptyLabel={me?.name ?? 'Me'}
      searchPlaceholder="Search or add a person"
      ariaLabel="Person"
      onCreate={async name => (await createPerson({ name })).id}
      size={size}
      className={className}
      disabled={disabled}
    />
  );
};
