import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { vendorsApi } from '../api/vendors.api';
import { VENDORS_QUERY_KEYS } from '../api/keys';
import type { I_UpdateVendorRequest } from '../types/types-and-interfaces';

/** What imports know about a vendor: its bank texts, usual category and autopilot. */
export const useVendorImportSettings = (vendorId: string) => {
  const queryClient = useQueryClient();
  const aliasesQuery = useQuery({
    queryKey: VENDORS_QUERY_KEYS.aliases(vendorId),
    queryFn: () => vendorsApi.getVendorAliases(vendorId),
  });

  const updateMutation = useMutation({
    mutationFn: (data: I_UpdateVendorRequest) => vendorsApi.updateVendor(vendorId, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: VENDORS_QUERY_KEYS.lists() });
      void queryClient.invalidateQueries({ queryKey: VENDORS_QUERY_KEYS.detail(vendorId) });
    },
    onError: () => toast.error('Could not update the vendor.'),
  });

  const removeAliasMutation = useMutation({
    mutationFn: (aliasId: string) => vendorsApi.deleteVendorAlias(vendorId, aliasId),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: VENDORS_QUERY_KEYS.aliases(vendorId) }),
    onError: () => toast.error('Could not remove the bank text.'),
  });

  return {
    aliases: {
      query: aliasesQuery,
      actions: { remove: (aliasId: string) => removeAliasMutation.mutate(aliasId) },
    },
    settings: {
      isSaving: updateMutation.isPending,
      actions: {
        // '' clears the category, which also turns autopilot off
        setUsualCategory: (categoryId: string) =>
          updateMutation.mutate({ usual_category_id: categoryId || null }),
        setAutopilot: (autopilot: boolean) => updateMutation.mutate({ autopilot }),
      },
    },
  };
};
