import { Sparkles } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/domains/ui-system/components/card';
import { Skeleton } from '@/domains/ui-system/components/skeleton';
import { useSuggestionStats } from '../hooks/use-suggestion-stats';
import type { I_SourceStatsResponse, T_SuggestionSource } from '../types/types-and-interfaces';

const SOURCE_LABELS: Record<T_SuggestionSource, string> = {
  vendor_rule: "Vendor's usual category",
  vendor_history: "Vendor's past choices",
  type_mapping: 'What goes where',
  ai: 'AI pick',
};

// Of the suggestions the user looked at, how many they kept
const keptRate = (row: I_SourceStatsResponse) => {
  const decided = row.accepted + row.changed + row.dismissed;
  return decided ? row.accepted / decided : null;
};

/** Settings panel: how the import suggestions did, by where they came from. */
export const SuggestionStatsCard = () => {
  const {
    stats: { query },
  } = useSuggestionStats();
  const suggested = (query.data?.rows ?? []).filter(row => row.source);
  const manual = (query.data?.rows ?? [])
    .filter(row => !row.source)
    .reduce((n, row) => n + row.total, 0);

  return (
    <Card data-ui="suggestion-stats-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-brand" />
          Import suggestions
        </CardTitle>
        <CardDescription>How often you kept the suggested category, by source</CardDescription>
      </CardHeader>
      <CardContent>
        {query.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : query.isError ? (
          <p className="text-sm text-destructive">Couldn&apos;t load the numbers.</p>
        ) : suggested.length === 0 && manual === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nothing yet: save an import to see how the suggestions do.
          </p>
        ) : (
          <ul className="space-y-3">
            {suggested.map(row => {
              const rate = keptRate(row);
              return (
                <li key={`${row.source}-${row.confidence}`} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span>
                      {SOURCE_LABELS[row.source!]}
                      <span className="ml-1.5 text-xs text-muted-foreground">{row.confidence}</span>
                    </span>
                    <span className="font-medium tabular-nums">
                      {rate === null ? '—' : `${Math.round(rate * 100)}% kept`}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-brand"
                      style={{ width: `${(rate ?? 0) * 100}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {row.accepted} kept · {row.changed} changed · {row.dismissed} dismissed
                  </p>
                </li>
              );
            })}
            {manual > 0 && (
              <li className="text-xs text-muted-foreground">
                {manual} {manual === 1 ? 'row' : 'rows'} had no suggestion.
              </li>
            )}
          </ul>
        )}
      </CardContent>
    </Card>
  );
};
