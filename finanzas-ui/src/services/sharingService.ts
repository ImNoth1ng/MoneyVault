import apiClient from '../lib/apiClient';
import { Account, AccountInvitation } from '../types';

const client = apiClient.getClient();

export const sharingService = {
  createInvitation: async (accountId: string | number, targetUsernameOrEmail?: string): Promise<AccountInvitation> => {
    const { data } = await client.post<AccountInvitation>(`/accounts/${accountId}/invitations`, {
      targetUsernameOrEmail: targetUsernameOrEmail?.trim() || null,
    });
    return data;
  },

  listInvitations: async (accountId: string | number): Promise<AccountInvitation[]> => {
    const { data } = await client.get<AccountInvitation[]>(`/accounts/${accountId}/invitations`);
    return data;
  },

  revokeInvitation: async (accountId: string | number, invitationId: string | number): Promise<void> => {
    await client.delete(`/accounts/${accountId}/invitations/${invitationId}`);
  },

  removeMember: async (accountId: string | number, memberUserId: string | number): Promise<void> => {
    await client.delete(`/accounts/${accountId}/members/${memberUserId}`);
  },

  previewInvitation: async (token: string): Promise<AccountInvitation> => {
    const { data } = await client.get<AccountInvitation>(`/invitations/${encodeURIComponent(token)}`);
    return data;
  },

  acceptInvitation: async (token: string): Promise<Account> => {
    const { data } = await client.post<Account>(`/invitations/${encodeURIComponent(token)}/accept`);
    return data;
  },
};

/** Extrae el token de un código o de un enlace completo pegado por el usuario. */
export const extractInvitationToken = (value: string) => {
  const trimmed = value.trim();
  const parts = trimmed.split('/').filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : '';
};

export const invitationLink = (token: string) => `${window.location.origin}/invitaciones/${token}`;
