import { useState } from 'react';
import { Check, ChevronsUpDown, Loader2, Plus } from 'lucide-react';
import { Button } from '@/domains/ui-system/components/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/domains/ui-system/components/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/domains/ui-system/components/popover';
import { cn } from '@/domains/ui-system/utils';

export interface I_PickerOption {
  id: string;
  label: string;
  // Shown after the label, e.g. the category's group path
  hint?: string;
}

export interface I_PickerSection {
  heading?: string;
  options: I_PickerOption[];
}

interface OptionPickerProps {
  // '' when nothing is picked
  value: string;
  onChange: (id: string) => void;
  sections: I_PickerSection[];
  // Label of the empty choice ("Uncategorized", "Me"); picking it calls onChange('')
  emptyLabel: string;
  searchPlaceholder: string;
  onCreate?: (name: string) => Promise<string | undefined>;
  ariaLabel: string;
  size?: 'default' | 'sm';
  className?: string;
  disabled?: boolean;
}

const normalize = (text: string) => text.trim().toLocaleLowerCase();

/** Searchable single choice with an empty option and inline create. */
export const OptionPicker = ({
  value,
  onChange,
  sections,
  emptyLabel,
  searchPlaceholder,
  onCreate,
  ariaLabel,
  size = 'default',
  className,
  disabled = false,
}: OptionPickerProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const query = normalize(search);
  const allOptions = sections.flatMap(section => section.options);
  const selected = allOptions.find(option => option.id === value);
  const visibleSections = sections
    .map(section => ({
      ...section,
      options: section.options.filter(
        option =>
          !query ||
          normalize(option.label).includes(query) ||
          normalize(option.hint ?? '').includes(query)
      ),
    }))
    .filter(section => section.options.length > 0);
  const canCreate =
    Boolean(onCreate) &&
    query.length > 0 &&
    !allOptions.some(option => normalize(option.label) === query);

  const close = () => {
    setIsOpen(false);
    setSearch('');
  };

  const pick = (id: string) => {
    onChange(id);
    close();
  };

  const create = async () => {
    if (!onCreate || isCreating) return;
    setIsCreating(true);
    try {
      const id = await onCreate(search.trim());
      if (id) pick(id);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={open => (open ? setIsOpen(true) : close())}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={isOpen}
          aria-label={ariaLabel}
          disabled={disabled}
          className={cn(
            'w-full justify-between rounded-xl px-3.5 font-normal',
            size === 'sm' ? 'h-8' : 'h-10',
            className
          )}
        >
          <span className={cn('truncate', !selected && 'text-muted-foreground')}>
            {selected ? selected.label : emptyLabel}
            {selected?.hint && (
              <span className="ml-1.5 text-xs text-muted-foreground">{selected.hint}</span>
            )}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(92vw,22rem)] p-0" align="start">
        <Command shouldFilter={false} loop>
          <CommandInput value={search} onValueChange={setSearch} placeholder={searchPlaceholder} />
          <CommandList className="max-h-72 p-1">
            <CommandEmpty>Nothing found.</CommandEmpty>
            {!query && (
              <CommandGroup>
                <CommandItem value="option-empty" onSelect={() => pick('')}>
                  <Check className={cn('h-4 w-4 text-brand', value !== '' && 'invisible')} />
                  <span className="truncate text-muted-foreground">{emptyLabel}</span>
                </CommandItem>
              </CommandGroup>
            )}
            {visibleSections.map((section, index) => (
              <CommandGroup key={section.heading ?? index} heading={section.heading}>
                {section.options.map(option => (
                  <CommandItem
                    key={option.id}
                    value={`option-${option.id}`}
                    onSelect={() => pick(option.id)}
                  >
                    <Check
                      className={cn('h-4 w-4 text-brand', option.id !== value && 'invisible')}
                    />
                    <span className="truncate">{option.label}</span>
                    {option.hint && (
                      <span className="ml-auto truncate pl-2 text-xs text-muted-foreground">
                        {option.hint}
                      </span>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
            {canCreate && (
              <CommandGroup>
                <CommandItem
                  value="option-create"
                  onSelect={() => void create()}
                  disabled={isCreating}
                >
                  {isCreating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  <span className="truncate">Create “{search.trim()}”</span>
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};
