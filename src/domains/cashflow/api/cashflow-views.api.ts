import { apiClient } from '@/config/api';
import type {
  I_CashflowViewGroupTransactionsParams,
  I_CashflowViewGroupTransactionsResponse,
  I_CashflowViewOverlapsResponse,
  I_CashflowViewPayload,
  I_CashflowViewReportParams,
  I_CashflowViewResponse,
  I_CashflowViewsResponse,
  I_CashflowViewSummaryResponse,
  I_CashflowViewUpdatePayload,
  T_CashflowViewLine,
} from '@/domains/cashflow/types/index';

const CASHFLOW_VIEWS_PATH = '/cashflow/views';

export const cashflowViewsApi = {
  getViews: async (): Promise<I_CashflowViewsResponse> => {
    const response = await apiClient.get<I_CashflowViewsResponse>(CASHFLOW_VIEWS_PATH);
    return response.data;
  },

  createView: async (payload: I_CashflowViewPayload): Promise<I_CashflowViewResponse> => {
    const response = await apiClient.post<I_CashflowViewResponse>(CASHFLOW_VIEWS_PATH, payload);
    return response.data;
  },

  updateView: async (
    viewId: string,
    payload: I_CashflowViewUpdatePayload
  ): Promise<I_CashflowViewResponse> => {
    const response = await apiClient.patch<I_CashflowViewResponse>(
      `${CASHFLOW_VIEWS_PATH}/${viewId}`,
      payload
    );
    return response.data;
  },

  deleteView: async (viewId: string): Promise<void> => {
    await apiClient.delete(`${CASHFLOW_VIEWS_PATH}/${viewId}`);
  },

  getSummary: async (
    viewId: string,
    params: I_CashflowViewReportParams
  ): Promise<I_CashflowViewSummaryResponse> => {
    const response = await apiClient.get<I_CashflowViewSummaryResponse>(
      `${CASHFLOW_VIEWS_PATH}/${viewId}/summary`,
      { params }
    );
    return response.data;
  },

  getLineTransactions: async (
    viewId: string,
    line: T_CashflowViewLine,
    params: I_CashflowViewGroupTransactionsParams
  ): Promise<I_CashflowViewGroupTransactionsResponse> => {
    const response = await apiClient.get<I_CashflowViewGroupTransactionsResponse>(
      lineTransactionsPath(viewId, line),
      { params }
    );
    return response.data;
  },

  getOverlaps: async (
    viewId: string,
    params: I_CashflowViewReportParams
  ): Promise<I_CashflowViewOverlapsResponse> => {
    const response = await apiClient.get<I_CashflowViewOverlapsResponse>(
      `${CASHFLOW_VIEWS_PATH}/${viewId}/overlaps`,
      { params }
    );
    return response.data;
  },
};

const lineTransactionsPath = (viewId: string, line: T_CashflowViewLine) => {
  const viewPath = `${CASHFLOW_VIEWS_PATH}/${viewId}`;
  switch (line.kind) {
    case 'group':
      return `${viewPath}/groups/${line.groupId}/transactions`;
    case 'tag':
      return `${viewPath}/groups/${line.groupId}/tags/${line.tagId}/transactions`;
    case 'other':
      return `${viewPath}/groups/${line.groupId}/other/transactions`;
    case 'ungrouped':
      return `${viewPath}/ungrouped/transactions`;
  }
};
