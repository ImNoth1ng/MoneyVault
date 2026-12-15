import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { sharingService } from '../services/sharingService';

const invalidateShared = (queryClient: ReturnType<typeof useQueryClient>, accountId?: string | number) => {
  queryClient.invalidateQueries({ queryKey: ['accounts'] });
  queryClient.invalidateQueries({ queryKey: ['transactions'] });
  if (accountId !== undefined) {
    queryClient.invalidateQueries({ queryKey: ['account-invitations', String(accountId)] });
  }
};

export const useAccountInvitations = (accountId?: string | number | null, enabled = true) =>
  useQuery({
    queryKey: ['account-invitations', String(accountId)],
    queryFn: () => sharingService.listInvitations(accountId!),
    enabled: enabled && accountId !== undefined && accountId !== null,
  });

export const useCreateInvitation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ accountId, target }: { accountId: string | number; target?: string }) =>
      sharingService.createInvitation(accountId, target),
    onSuccess: (_data, vars) => invalidateShared(queryClient, vars.accountId),
  });
};

export const useRevokeInvitation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ accountId, invitationId }: { accountId: string | number; invitationId: string | number }) =>
      sharingService.revokeInvitation(accountId, invitationId),
    onSuccess: (_data, vars) => invalidateShared(queryClient, vars.accountId),
  });
};

export const useRemoveMember = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ accountId, userId }: { accountId: string | number; userId: string | number }) =>
      sharingService.removeMember(accountId, userId),
    onSuccess: (_data, vars) => invalidateShared(queryClient, vars.accountId),
  });
};

export const useInvitationPreview = (token?: string) =>
  useQuery({
    queryKey: ['invitation-preview', token],
    queryFn: () => sharingService.previewInvitation(token!),
    enabled: Boolean(token),
    retry: false,
  });

export const useAcceptInvitation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (token: string) => sharingService.acceptInvitation(token),
    onSuccess: () => {
      invalidateShared(queryClient);
      queryClient.invalidateQueries({ queryKey: ['invitation-preview'] });
    },
  });
};
