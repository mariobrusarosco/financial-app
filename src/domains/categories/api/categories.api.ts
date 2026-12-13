import { apiClient } from '@/config/api';
import type {
  I_CategoryGroupPayload,
  I_CategoryGroupResponse,
  I_CategoryPayload,
  I_CategoryResponse,
  I_ClassificationResponse,
  I_PersonPayload,
  I_PersonResponse,
  I_TagMappingApplyResponse,
  I_TagMappingPayload,
  I_TagMappingResponse,
} from '../types/types-and-interfaces';

const withMoveTo = (moveTo?: string | null) => ({ params: moveTo ? { move_to: moveTo } : {} });

export const categoriesApi = {
  getClassification: async () => {
    const response = await apiClient.get<I_ClassificationResponse>('/categories');
    return response.data;
  },

  createCategory: async (data: I_CategoryPayload) => {
    const response = await apiClient.post<I_CategoryResponse>('/categories', data);
    return response.data;
  },

  updateCategory: async (id: string, data: I_CategoryPayload) => {
    const response = await apiClient.patch<I_CategoryResponse>(`/categories/${id}`, data);
    return response.data;
  },

  // Its transactions move to `moveTo`, or become uncategorized
  deleteCategory: async (id: string, moveTo?: string | null) => {
    await apiClient.delete(`/categories/${id}`, withMoveTo(moveTo));
  },

  createGroup: async (data: I_CategoryGroupPayload) => {
    const response = await apiClient.post<I_CategoryGroupResponse>('/categories/groups', data);
    return response.data;
  },

  updateGroup: async (id: string, data: I_CategoryGroupPayload) => {
    const response = await apiClient.patch<I_CategoryGroupResponse>(
      `/categories/groups/${id}`,
      data
    );
    return response.data;
  },

  deleteGroup: async (id: string) => {
    await apiClient.delete(`/categories/groups/${id}`);
  },

  createPerson: async (data: I_PersonPayload) => {
    const response = await apiClient.post<I_PersonResponse>('/categories/people', data);
    return response.data;
  },

  updatePerson: async (id: string, data: I_PersonPayload) => {
    const response = await apiClient.patch<I_PersonResponse>(`/categories/people/${id}`, data);
    return response.data;
  },

  // Their transactions move to `moveTo`, or to Me
  deletePerson: async (id: string, moveTo?: string | null) => {
    await apiClient.delete(`/categories/people/${id}`, withMoveTo(moveTo));
  },

  getTagMapping: async () => {
    const response = await apiClient.get<I_TagMappingResponse>('/categories/mapping');
    return response.data;
  },

  applyTagMapping: async (data: I_TagMappingPayload) => {
    const response = await apiClient.post<I_TagMappingApplyResponse>('/categories/mapping', data);
    return response.data;
  },
};
