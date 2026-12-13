import { apiClient } from '@/config/api';
import type {
  I_SavedRowsResponse,
  I_SaveReviewPayload,
  I_SaveReviewResponse,
  I_SuggestionsPayload,
  I_SuggestionsResponse,
  I_SuggestionStatsResponse,
  T_ImportKind,
  I_StarterSetResponse,
  I_TaxonomyResponse,
  I_TypeMappingPayload,
  I_TypeMappingResponse,
  I_TypeMappingsResponse,
} from '../types/types-and-interfaces';

export const classificationApi = {
  getTypes: async () => {
    const response = await apiClient.get<I_TaxonomyResponse>('/classification/types');
    return response.data;
  },

  getMappings: async () => {
    const response = await apiClient.get<I_TypeMappingsResponse>('/classification/mappings');
    return response.data;
  },

  // Returns nothing when the mapping was removed
  setMapping: async (taxonomyKey: string, data: I_TypeMappingPayload) => {
    const response = await apiClient.put<I_TypeMappingResponse | ''>(
      `/classification/mappings/${taxonomyKey}`,
      data
    );
    return response.data || null;
  },

  getStarterSet: async () => {
    const response = await apiClient.get<I_StarterSetResponse>('/classification/starter-set');
    return response.data;
  },

  createStarterSet: async () => {
    const response = await apiClient.post<I_TypeMappingsResponse>('/classification/starter-set');
    return response.data;
  },

  getSuggestions: async (data: I_SuggestionsPayload) => {
    const response = await apiClient.post<I_SuggestionsResponse>(
      '/classification/suggestions',
      data
    );
    return response.data;
  },

  getStats: async () => {
    const response = await apiClient.get<I_SuggestionStatsResponse>('/classification/stats');
    return response.data;
  },

  getSavedRows: async (kind: T_ImportKind, id: string) => {
    const response = await apiClient.get<I_SavedRowsResponse>(
      `/classification/imports/${kind}/${id}/saved-rows`
    );
    return response.data;
  },

  // Saves the rows with their vendors and what the user taught, in one request
  saveReview: async (data: I_SaveReviewPayload) => {
    const response = await apiClient.post<I_SaveReviewResponse>(
      '/classification/save-review',
      data
    );
    return response.data;
  },
};
