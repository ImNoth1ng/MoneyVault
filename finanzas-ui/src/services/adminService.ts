import apiClient from '../lib/apiClient';
import { Passkey, PasswordResetResult, RegistrationCode, UserProfile } from '../types';

const client = apiClient.getClient();

export const adminService = {
  listUsers: async (): Promise<UserProfile[]> => (await client.get<UserProfile[]>('/admin/users')).data,

  resetPassword: async (userId: number): Promise<PasswordResetResult> =>
    (await client.post<PasswordResetResult>(`/admin/users/${userId}/reset-password`)).data,

  setEnabled: async (userId: number, enabled: boolean): Promise<UserProfile> =>
    (await client.put<UserProfile>(`/admin/users/${userId}/status`, { enabled })).data,

  setAdmin: async (userId: number, admin: boolean): Promise<UserProfile> =>
    (await client.put<UserProfile>(`/admin/users/${userId}/role`, { admin })).data,

  deleteUser: async (userId: number): Promise<void> => {
    await client.delete(`/admin/users/${userId}`);
  },

  listPasskeys: async (userId: number): Promise<Passkey[]> =>
    (await client.get<Passkey[]>(`/admin/users/${userId}/passkeys`)).data,

  deletePasskey: async (userId: number, passkeyId: number): Promise<void> => {
    await client.delete(`/admin/users/${userId}/passkeys/${passkeyId}`);
  },

  deleteAllPasskeys: async (userId: number): Promise<{ removed: number }> =>
    (await client.delete<{ removed: number }>(`/admin/users/${userId}/passkeys`)).data,

  listCodes: async (): Promise<RegistrationCode[]> =>
    (await client.get<RegistrationCode[]>('/admin/registration-codes')).data,

  createCode: async (note: string, validDays: number): Promise<RegistrationCode> =>
    (await client.post<RegistrationCode>('/admin/registration-codes', { note: note || null, validDays })).data,

  revokeCode: async (id: number): Promise<void> => {
    await client.delete(`/admin/registration-codes/${id}`);
  },
};
