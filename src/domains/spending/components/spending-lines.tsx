import { Folder } from 'lucide-react';
import { formatCurrencyAmount } from '@/domains/global/utils/formatting';
import { cn } from '@/domains/ui-system/utils';
import type { I_SpendingLine } from '../utils/rollup';

const INDENT_REM = 1.25;

interface SpendingLinesProps {
  lines: I_SpendingLine[];
  // Bars are a share of this
  total: number;
  emptyText: string;
}

export const SpendingLines = ({ lines, total, emptyText }: SpendingLinesProps) => {
  if (lines.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">{emptyText}</p>;
  }

  return (
    <ul className="space-y-0.5">
      {lines.map(line => {
        const share = total > 0 ? Math.max(0, Math.min(1, line.total / total)) : 0;
        const isTop = line.depth === 0;
        return (
          <li
            key={`${line.kind}-${line.id}`}
            className={cn('rounded-lg py-1.5 pr-2 text-sm', isTop && 'mt-2 first:mt-0')}
            style={{ paddingLeft: `${0.5 + line.depth * INDENT_REM}rem` }}
          >
            <div className="flex items-center gap-2">
              {line.kind === 'group' && <Folder className="h-3.5 w-3.5 shrink-0 text-brand" />}
              <span
                className={cn(
                  'min-w-0 flex-1 truncate',
                  line.kind === 'category' ? 'text-foreground' : 'font-medium',
                  line.kind === 'heading' && 'text-muted-foreground'
                )}
              >
                {line.name}
              </span>
              <span className="text-xs tabular-nums text-muted-foreground">{line.count}</span>
              <span
                className={cn(
                  'w-28 text-right tabular-nums',
                  line.kind !== 'category' && 'font-semibold',
                  line.total < 0 && 'text-positive'
                )}
              >
                {formatCurrencyAmount(line.total)}
              </span>
            </div>
            {line.kind !== 'category' && (
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-brand/70"
                  style={{ width: `${share * 100}%` }}
                />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
};
