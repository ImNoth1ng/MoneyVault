import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { debtorService, ticketService } from '../services/debtService';
import { DebtTicketPayload, InstallmentPaymentRequest } from '../types';

export const useDebtors = () => {
  return useQuery({
    queryKey: ['debtors'],
    queryFn: () => debtorService.getAll(),
    staleTime: 1000 * 60 * 5,
  });
};

export const useCreateDebtor = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (debtor: { name: string; contactInfo?: string }) => debtorService.create(debtor),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debtors'] });
    },
  });
};

export const useUpdateDebtor = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, debtor }: { id: string | number; debtor: { name: string; contactInfo?: string } }) =>
      debtorService.update(id, debtor),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debtors'] });
    },
  });
};

export const useDeleteDebtor = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) => debtorService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debtors'] });
      queryClient.invalidateQueries({ queryKey: ['debt-tickets'] });
    },
  });
};

export const useDebtTickets = () => {
  return useQuery({
    queryKey: ['debt-tickets'],
    queryFn: () => ticketService.getAll(),
    staleTime: 1000 * 60 * 5,
  });
};

export const useCreateDebtTicket = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ticket: DebtTicketPayload) => ticketService.create(ticket),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debt-tickets'] });
      queryClient.invalidateQueries({ queryKey: ['debtors'] });
    },
  });
};

export const useUpdateTicket = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ticket }: { id: string | number; ticket: DebtTicketPayload }) =>
      ticketService.update(id, ticket),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debt-tickets'] });
      queryClient.invalidateQueries({ queryKey: ['debtors'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    },
  });
};

export const useMarkTicketPaid = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) => ticketService.markPaid(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debt-tickets'] });
      queryClient.invalidateQueries({ queryKey: ['debtors'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    },
  });
};

export const usePayTicket = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, paymentData }: { id: string | number; paymentData: import('../types').TicketPaymentRequest }) =>
      ticketService.pay(id, paymentData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debt-tickets'] });
      queryClient.invalidateQueries({ queryKey: ['debtors'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['snapshots'] });
    },
  });
};

export const useDeleteTicket = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) => ticketService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debt-tickets'] });
      queryClient.invalidateQueries({ queryKey: ['debtors'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    },
  });
};

/** Invalida todo lo que cambia al registrar/eliminar un abono (saldos, movimientos, tickets). */
const invalidateAfterInstallment = (queryClient: ReturnType<typeof useQueryClient>) => {
  queryClient.invalidateQueries({ queryKey: ['debt-tickets'] });
  queryClient.invalidateQueries({ queryKey: ['debtors'] });
  queryClient.invalidateQueries({ queryKey: ['accounts'] });
  queryClient.invalidateQueries({ queryKey: ['transactions'] });
};

export const useAddTicketPayment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ ticketId, payment }: { ticketId: string | number; payment: InstallmentPaymentRequest }) =>
      ticketService.addPayment(ticketId, payment),
    onSuccess: () => invalidateAfterInstallment(queryClient),
  });
};

export const useDeleteTicketPayment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ ticketId, paymentId }: { ticketId: string | number; paymentId: string | number }) =>
      ticketService.deletePayment(ticketId, paymentId),
    onSuccess: () => invalidateAfterInstallment(queryClient),
  });
};
