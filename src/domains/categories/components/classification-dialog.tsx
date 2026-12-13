import { useEffect, useState } from 'react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/domains/ui-system/components/select';

export interface I_ChoiceOption {
  value: string;
  label: string;
}

// What the dialog asks for: a name, one choice from a list, or a plain confirmation
export type T_ClassificationDialog =
  | {
      type: 'name';
      title: string;
      initialName?: string;
      confirmLabel: string;
      onSubmit: (name: string) => Promise<unknown>;
    }
  | {
      type: 'choice';
      title: string;
      description?: string;
      options: I_ChoiceOption[];
      initialValue: string;
      confirmLabel: string;
      destructive?: boolean;
      onSubmit: (value: string) => Promise<unknown>;
    }
  | {
      type: 'confirm';
      title: string;
      description: string;
      confirmLabel: string;
      onSubmit: () => Promise<unknown>;
    };

interface ClassificationDialogProps {
  dialog: T_ClassificationDialog | null;
  onClose: () => void;
}

export const ClassificationDialog = ({ dialog, onClose }: ClassificationDialogProps) => {
  const [text, setText] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!dialog) return;
    setText(
      dialog.type === 'name'
        ? (dialog.initialName ?? '')
        : dialog.type === 'choice'
          ? dialog.initialValue
          : ''
    );
  }, [dialog]);

  if (!dialog) return null;

  const canSubmit = dialog.type !== 'name' || text.trim().length > 0;
  const destructive = dialog.type === 'confirm' || (dialog.type === 'choice' && dialog.destructive);

  const submit = async () => {
    if (!canSubmit || isSaving) return;
    setIsSaving(true);
    try {
      if (dialog.type === 'name') await dialog.onSubmit(text.trim());
      else if (dialog.type === 'choice') await dialog.onSubmit(text);
      else await dialog.onSubmit();
      onClose();
    } catch {
      // The mutation shows the error; keep the dialog open to retry
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form
          className="space-y-5"
          onSubmit={event => {
            event.preventDefault();
            void submit();
          }}
        >
          <DialogHeader>
            <DialogTitle>{dialog.title}</DialogTitle>
            {dialog.type !== 'name' && dialog.description && (
              <DialogDescription>{dialog.description}</DialogDescription>
            )}
          </DialogHeader>

          {dialog.type === 'name' && (
            <Input
              autoFocus
              value={text}
              maxLength={100}
              onChange={event => setText(event.target.value)}
              placeholder="Name"
              aria-label="Name"
            />
          )}

          {dialog.type === 'choice' && (
            <Select value={text} onValueChange={setText}>
              <SelectTrigger aria-label={dialog.title}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {dialog.options.map(option => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={destructive ? 'destructive' : 'default'}
              disabled={!canSubmit || isSaving}
            >
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              {dialog.confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
