import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { installmentService } from '../services/installmentService';
import { InstallmentPlan, InstallmentPlanRequest } from '../types';

export const useInstallmentPlans = () =>
  useQuery({
    queryKey: ['installment-plans'],
    queryFn: () => installmentService.list(),
    staleTime: 1000 * 60 * 2,
  });

const invalidateAll = (queryClient: ReturnType<typeof useQueryClient>) => {
  queryClient.invalidateQueries({ queryKey: ['installment-plans'] });
  queryClient.invalidateQueries({ queryKey: ['accounts'] });
  queryClient.invalidateQueries({ queryKey: ['transactions'] });
};

export const useCreateInstallmentPlan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: InstallmentPlanRequest) => installmentService.create(request),
    onSuccess: () => invalidateAll(queryClient),
  });
};

export const useSettleInstallmentPlan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reactivate }: { id: string | number; reactivate?: boolean }) =>
      reactivate ? installmentService.reactivate(id) : installmentService.settle(id),
    onSuccess: () => invalidateAll(queryClient),
  });
};

export const useDeleteInstallmentPlan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, removePurchase }: { id: string | number; removePurchase: boolean }) =>
      installmentService.delete(id, removePurchase),
    onSuccess: () => invalidateAll(queryClient),
  });
};

/** Clave YYYY-MM de una fecha local (sin desfase de zona horaria para fechas YYYY-MM-DD). */
export const monthKey = (date: string | Date) => {
  if (typeof date === 'string' && /^\d{4}-\d{2}/.test(date)) return date.slice(0, 7);
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/** Mensualidades a meses de una tarjeta cuyo corte cae en el mes indicado (default: mes actual). */
export const installmentsDueInMonth = (plans: InstallmentPlan[], creditAccountId: string | number, month = monthKey(new Date())) =>
  plans
    .filter((p) => String(p.creditAccountId) === String(creditAccountId))
    .flatMap((p) => p.schedule.filter((s) => monthKey(s.cutOffDate) === month).map((s) => ({ plan: p, item: s })));

/** Cliente: mensualidad estimada para la vista previa del formulario (misma fórmula que el servidor). */
export const previewMonthlyPayment = (principal: number, months: number, annualRate: number) => {
  if (!(principal > 0) || !(months >= 2)) return { monthly: 0, total: 0 };
  if (!(annualRate > 0)) {
    const monthly = Math.round((principal / months) * 100) / 100;
    return { monthly, total: principal };
  }
  const r = annualRate / 1200;
  const monthly = Math.round(((principal * r) / (1 - Math.pow(1 + r, -months))) * 100) / 100;
  return { monthly, total: Math.round(monthly * months * 100) / 100 };
};
