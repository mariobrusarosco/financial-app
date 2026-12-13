import { Loader2, X } from 'lucide-react';
import { CategoryPicker } from '@/domains/categories/components/category-picker';
import { Button } from '@/domains/ui-system/components/button';
import { Label } from '@/domains/ui-system/components/label';
import { Switch } from '@/domains/ui-system/components/switch';
import { useVendorImportSettings } from '../hooks/use-vendor-import-settings';
import type { I_Vendor } from '../types/types-and-interfaces';

interface VendorImportSettingsProps {
  vendor: I_Vendor;
}

/** How imports treat this vendor. Each change is saved right away. */
export const VendorImportSettings = ({ vendor }: VendorImportSettingsProps) => {
  const { aliases, settings } = useVendorImportSettings(vendor.id);
  const usualCategoryId = vendor.usual_category_id ?? '';

  return (
    <section data-ui="vendor-import-settings" className="space-y-5 border-t border-border/60 pt-5">
      <h3 className="text-sm font-semibold text-foreground">On import</h3>

      <div className="space-y-2">
        <Label>Usual category</Label>
        <CategoryPicker
          value={usualCategoryId}
          onChange={settings.actions.setUsualCategory}
          emptyLabel="None"
          disabled={settings.isSaving}
          className="w-full"
        />
        <p className="text-xs text-muted-foreground">
          Suggested first for this vendor's rows, before anything else.
        </p>
      </div>

      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <Label htmlFor="vendor-autopilot">Fill automatically</Label>
          <p className="text-xs text-muted-foreground">
            {usualCategoryId
              ? 'Rows get the usual category without asking. You still see them under Auto-filled.'
              : 'Pick a usual category first.'}
          </p>
        </div>
        <Switch
          id="vendor-autopilot"
          checked={Boolean(vendor.autopilot)}
          onCheckedChange={settings.actions.setAutopilot}
          disabled={!usualCategoryId || settings.isSaving}
        />
      </div>

      <div className="space-y-2">
        <Label>Bank texts</Label>
        <div className="min-h-10">
          {aliases.query.isLoading && (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          )}
          {aliases.query.isError && (
            <p className="text-sm text-destructive">Could not load the bank texts.</p>
          )}
          {aliases.query.data?.length === 0 && (
            <p className="text-xs text-muted-foreground">
              None yet. Saving an import row with this vendor teaches its bank text.
            </p>
          )}
          {!!aliases.query.data?.length && (
            <ul className="flex flex-wrap gap-1.5">
              {aliases.query.data.map(alias => (
                <li
                  key={alias.id}
                  className="flex items-center gap-1 rounded-full border border-border bg-muted/40 py-0.5 pr-0.5 pl-2.5 text-xs"
                >
                  {alias.alias}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-5 w-5 rounded-full"
                    aria-label={`Forget "${alias.alias}"`}
                    onClick={() => aliases.actions.remove(alias.id)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
};
