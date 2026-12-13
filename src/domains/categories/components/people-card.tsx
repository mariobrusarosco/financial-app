import { MoreHorizontal, Plus, User } from 'lucide-react';
import { Button } from '@/domains/ui-system/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/domains/ui-system/components/dropdown-menu';
import { useCreatePerson, useDeletePerson, useUpdatePerson } from '../hooks';
import type { I_PersonResponse } from '../types/types-and-interfaces';
import type { T_ClassificationDialog } from './classification-dialog';

interface PeopleCardProps {
  people: I_PersonResponse[];
  openDialog: (dialog: T_ClassificationDialog) => void;
}

/** Who transactions are for. Me always exists; a transaction with no person is Me's. */
export const PeopleCard = ({ people, openDialog }: PeopleCardProps) => {
  const createPerson = useCreatePerson();
  const updatePerson = useUpdatePerson();
  const deletePerson = useDeletePerson();
  const me = people.find(person => person.is_me);

  const rename = (person: I_PersonResponse) =>
    openDialog({
      type: 'name',
      title: 'Rename person',
      initialName: person.name,
      confirmLabel: 'Save',
      onSubmit: name => updatePerson.mutateAsync({ id: person.id, data: { name } }),
    });

  const remove = (person: I_PersonResponse) =>
    openDialog({
      type: 'choice',
      title: `Remove ${person.name}?`,
      description:
        person.transaction_count > 0
          ? `Their ${person.transaction_count} transactions move to:`
          : 'No transactions use them.',
      options: people
        .filter(other => other.id !== person.id)
        .map(other => ({ value: other.id, label: other.name })),
      initialValue: me?.id ?? '',
      confirmLabel: 'Remove',
      destructive: true,
      onSubmit: value => deletePerson.mutateAsync({ id: person.id, moveTo: value }),
    });

  return (
    <section
      data-ui="people-card"
      className="rounded-2xl border border-border/80 bg-card p-5 shadow-[var(--shadow-panel)]"
    >
      <header className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-foreground">People</h2>
        <Button
          size="sm"
          onClick={() =>
            openDialog({
              type: 'name',
              title: 'New person',
              confirmLabel: 'Add',
              onSubmit: name => createPerson.mutateAsync({ name }),
            })
          }
        >
          <Plus className="h-4 w-4" />
          Person
        </Button>
      </header>
      <ul className="space-y-0.5">
        {people.map(person => (
          <li
            key={person.id}
            className="flex items-center gap-2 rounded-lg py-1.5 pr-1 pl-2 text-sm hover:bg-muted/60"
          >
            <User className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate">
              {person.name}
              {person.is_me && <span className="ml-2 text-xs text-muted-foreground">default</span>}
            </span>
            <span className="text-xs tabular-nums text-muted-foreground" title="Transactions">
              {person.transaction_count}
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Actions">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => rename(person)}>Rename</DropdownMenuItem>
                {!person.is_me && (
                  <DropdownMenuItem
                    onSelect={() => remove(person)}
                    className="text-destructive focus:text-destructive"
                  >
                    Remove
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        ))}
      </ul>
    </section>
  );
};
