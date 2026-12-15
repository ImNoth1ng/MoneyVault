import apiClient from '../lib/apiClient';
import { InstallmentPlan, InstallmentPlanRequest } from '../types';

const client = apiClient.getClient();

export const installmentService = {
  list: async (accountId?: string | number): Promise<InstallmentPlan[]> => {
    const { data } = await client.get<InstallmentPlan[]>('/installment-plans', {
      params: accountId ? { accountId } : undefined,
    });
    return data;
  },

  create: async (request: InstallmentPlanRequest): Promise<InstallmentPlan> => {
    const { data } = await client.post<InstallmentPlan>('/installment-plans', request);
    return data;
  },

  settle: async (id: string | number): Promise<InstallmentPlan> => {
    const { data } = await client.post<InstallmentPlan>(`/installment-plans/${id}/settle`);
    return data;
  },

  reactivate: async (id: string | number): Promise<InstallmentPlan> => {
    const { data } = await client.post<InstallmentPlan>(`/installment-plans/${id}/reactivate`);
    return data;
  },

  delete: async (id: string | number, removePurchase: boolean): Promise<void> => {
    await client.delete(`/installment-plans/${id}`, { params: { removePurchase } });
  },
};
