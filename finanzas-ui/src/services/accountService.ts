import apiClient from '../lib/apiClient';
import { Account, AccountDefaultType, BalanceSnapshot, SnapshotFrequency } from '../types';

const client = apiClient.getClient();

export const accountService = {
  getAll: async (): Promise<Account[]> => {
    const { data } = await client.get<Account[]>('/accounts');
    return data;
  },

  getById: async (id: string | number): Promise<Account> => {
    const { data } = await client.get<Account>(`/accounts/${id}`);
    return data;
  },

  create: async (account: Omit<Account, 'id' | 'createdAt' | 'updatedAt'>): Promise<Account> => {
    const { data } = await client.post<Account>('/accounts', account);
    return data;
  },

  update: async (id: string | number, account: Partial<Account>): Promise<Account> => {
    const { data } = await client.put<Account>(`/accounts/${id}`, account);
    return data;
  },

  setDefault: async (id: string | number, defaultType: AccountDefaultType): Promise<Account> => {
    const { data } = await client.put<Account>(`/accounts/${id}/default/${defaultType}`);
    return data;
  },

  clearDefault: async (id: string | number, defaultType: AccountDefaultType): Promise<Account> => {
    const { data } = await client.delete<Account>(`/accounts/${id}/default/${defaultType}`);
    return data;
  },

  delete: async (id: string | number): Promise<void> => {
    await client.delete(`/accounts/${id}`);
  },

  createSnapshot: async (accountId: string | number, frequency: SnapshotFrequency = 'FIFTEEN_DAYS'): Promise<BalanceSnapshot> => {
    const { data } = await client.post<BalanceSnapshot>(`/accounts/${accountId}/snapshots`, { frequency });
    return data;
  },

  /**
   * Snapshot sin cuenta (GLOBAL = dinero libre, DEBTOR = por cobrar).
   * El monto lo calcula el servidor; customAmount solo se usa como override explícito.
   */
  createGlobalSnapshot: async (params: {
    snapshotType?: 'GLOBAL' | 'DEBTOR';
    frequency?: SnapshotFrequency;
    customAmount?: number;
    notes?: string;
  }): Promise<BalanceSnapshot> => {
    const { data } = await client.post<BalanceSnapshot>('/accounts/snapshots/global', {
      snapshotType: params.snapshotType ?? 'GLOBAL',
      frequency: params.frequency ?? 'FIFTEEN_DAYS',
      customAmount: params.customAmount,
      notes: params.notes,
    });
    return data;
  },

  getSnapshots: async (accountId: string | number): Promise<BalanceSnapshot[]> => {
    const { data } = await client.get<BalanceSnapshot[]>(`/accounts/${accountId}/snapshots`);
    return data;
  },

  getAllSnapshots: async (): Promise<BalanceSnapshot[]> => {
    const { data } = await client.get<BalanceSnapshot[]>('/accounts/snapshots/user');
    return data;
  },

  deleteSnapshot: async (snapshotId: string | number): Promise<void> => {
    await client.delete(`/accounts/snapshots/${snapshotId}`);
  },
};
