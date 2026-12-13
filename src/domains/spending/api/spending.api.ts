import { apiClient } from '@/config/api';
import type { I_SpendingResponse } from '../types/types-and-interfaces';

export const spendingApi = {
  getMonth: async (month: string) => {
    const response = await apiClient.get<I_SpendingResponse>('/spending', { params: { month } });
    return response.data;
  },
};
