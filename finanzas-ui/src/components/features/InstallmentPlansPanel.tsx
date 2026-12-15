import { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, CalendarClock, CheckCircle2, RotateCcw, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { Account, InstallmentPlan } from '../../types';
import {
  useDeleteInstallmentPlan,
  useInstallmentPlans,
  useSettleInstallmentPlan,
  installmentsDueInMonth,
  monthKey,
} from '../../hooks/useInstallmentPlans';
import { formatCurrency } from '../../utils/formatters';
import { toNumber } from '../../utils/financeCalc';

const formatShortDate = (iso?: string | null) =>
  iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

const nextMonthKey = () => {
  const d = new Date();
  d.setMonth(d.getMonth() + 1, 1);
  return monthKey(d);
};

/** Resumen compacto para las tarjetas de crédito: mensualidades a meses de este mes y el siguiente. */
export const InstallmentDueSummary = ({ account, onOpen }: { account: Account; onOpen: () => void }) => {
  const { data: plans = [] } = useInstallmentPlans();
  const cardPlans = plans.filter((p) => String(p.creditAccountId) === String(account.id) && p.active);
  if (cardPlans.length === 0) return null;

  const thisMonth = installmentsDueInMonth(plans, account.id).reduce((acc, x) => acc + toNumber(x.item.amount), 0);
  const nextMonth = installmentsDueInMonth(plans, account.id, nextMonthKey()).reduce((acc, x) => acc + toNumber(x.item.amount), 0);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full p-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/15 text-left transition flex items-center justify-between gap-2"
    >
      <span className="flex items-center gap-2 min-w-0">
        <CalendarClock className="w-4 h-4 text-cyan-400 flex-shrink-0" />
        <span className="min-w-0">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-cyan-300">Mensualidades este corte</span>
          <span className="block text-[10px] text-slate-400 font-semibold truncate">
            {cardPlans.length} compra(s) a meses • siguiente mes {formatCurrency(nextMonth)}
          </span>
        </span>
      </span>
      <span className="font-mono font-black text-white text-sm flex-shrink-0">{formatCurrency(thisMonth)}</span>
    </button>
  );
};

interface InstallmentPlansPanelProps {
  account: Account | null;
  onClose: () => void;
}

/** Lista de compras a meses de una tarjeta con su progreso y calendario de mensualidades. */
export const InstallmentPlansPanel = ({ account, onClose }: InstallmentPlansPanelProps) => {
  const { data: plans = [], isLoading } = useInstallmentPlans();
  const settleMutation = useSettleInstallmentPlan();
  const deleteMutation = useDeleteInstallmentPlan();
  const [expanded, setExpanded] = useState<string | number | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!account) return null;
  const cardPlans = plans.filter((p) => String(p.creditAccountId) === String(account.id));
  const activePlans = cardPlans.filter((p) => p.active);
  const thisMonthDue = installmentsDueInMonth(plans, account.id).reduce((acc, x) => acc + toNumber(x.item.amount), 0);
  const totalRemaining = activePlans.reduce((acc, p) => acc + toNumber(p.remainingAmount), 0);

  const handleSettle = async (plan: InstallmentPlan) => {
    setError(null);
    const verb = plan.active ? 'liquidar anticipadamente' : 'reactivar';
    if (!window.confirm(`¿Deseas ${verb} "${plan.description}"? Esto no modifica el saldo de la tarjeta.`)) return;
    try {
      await settleMutation.mutateAsync({ id: plan.id, reactivate: !plan.active });
    } catch (err: any) {
      setError(err.response?.data?.message || 'No se pudo actualizar el plan');
    }
  };

  const handleDelete = async (plan: InstallmentPlan) => {
    setError(null);
    const removePurchase = window.confirm(
      `¿Eliminar también la compra de ${formatCurrency(toNumber(plan.principal))} de la tarjeta?\n\n` +
        'Aceptar: elimina el plan y el gasto (la deuda de la tarjeta baja).\nCancelar: te preguntará si solo quieres quitar el plan.'
    );
    if (!removePurchase && !window.confirm('¿Eliminar solo el plan a meses y conservar el gasto en la tarjeta?')) return;
    try {
      await deleteMutation.mutateAsync({ id: plan.id, removePurchase });
    } catch (err: any) {
      setError(err.response?.data?.message || 'No se pudo eliminar el plan');
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[99999] bg-[#0b0f19]/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#0f172a] border border-slate-800 rounded-3xl p-6 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white tracking-tight">Compras a meses</h3>
              <p className="text-xs text-slate-400 font-medium">{account.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">Mensualidades este corte</p>
            <p className="text-lg font-mono font-black text-white">{formatCurrency(thisMonthDue)}</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <p className="text-[10px] font-bold uppercase tracking-wider text-rose-400">Pendiente por facturar</p>
            <p className="text-lg font-mono font-black text-rose-300">{formatCurrency(totalRemaining)}</p>
          </div>
        </div>

        {error && <p className="text-xs font-bold text-rose-300">{error}</p>}

        {isLoading ? (
          <p className="text-xs text-slate-400 py-6 text-center">Cargando planes...</p>
        ) : cardPlans.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center font-medium">
            No hay compras a meses en esta tarjeta. Registra un gasto con la opción "Compra a meses".
          </p>
        ) : (
          <div className="space-y-3">
            {cardPlans.map((plan) => {
              const progress = plan.months > 0 ? (plan.installmentsBilled / plan.months) * 100 : 0;
              const isOpen = expanded === plan.id;
              return (
                <div key={plan.id} className={`rounded-2xl border p-4 ${plan.active ? 'border-slate-800 bg-slate-900/60' : 'border-slate-800 bg-slate-900/30 opacity-70'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${plan.interestFree ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-amber-500/15 text-amber-300 border-amber-500/30'}`}>
                          {plan.interestFree ? `${plan.months} MSI` : `${plan.months} meses • ${toNumber(plan.interestRate)}%`}
                        </span>
                        {!plan.active && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border bg-slate-800 text-slate-300 border-slate-700">
                            Liquidado
                          </span>
                        )}
                      </div>
                      <p className="font-extrabold text-white mt-1 truncate">{plan.description}</p>
                      <p className="text-[11px] text-slate-400 font-medium">
                        Compra {formatCurrency(toNumber(plan.principal))} el {formatShortDate(plan.purchaseDate)}
                        {toNumber(plan.totalInterest) > 0 && ` • Intereses ${formatCurrency(toNumber(plan.totalInterest))}`}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Mensualidad</p>
                      <p className="font-mono font-black text-white">{formatCurrency(toNumber(plan.monthlyPayment))}</p>
                      {plan.active && plan.nextCutOffDate && (
                        <p className="text-[10px] text-cyan-300 font-semibold">Próximo corte {formatShortDate(plan.nextCutOffDate)}</p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 space-y-1">
                    <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-cyan-500" style={{ width: `${Math.min(100, progress)}%` }} />
                    </div>
                    <div className="flex justify-between text-[11px] font-bold">
                      <span className="text-cyan-300">
                        {plan.installmentsBilled}/{plan.months} mensualidades facturadas
                      </span>
                      <span className="text-rose-300">Resta {formatCurrency(toNumber(plan.remainingAmount))}</span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setExpanded(isOpen ? null : plan.id)}
                      className="text-[11px] font-bold text-slate-400 hover:text-white flex items-center gap-1"
                    >
                      {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      Calendario
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSettle(plan)}
                        disabled={settleMutation.isPending}
                        className="px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20"
                      >
                        {plan.active ? <CheckCircle2 className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
                        {plan.active ? 'Liquidar' : 'Reactivar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(plan)}
                        disabled={deleteMutation.isPending}
                        title="Eliminar plan"
                        className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {plan.schedule.map((s) => (
                        <div
                          key={s.number}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center justify-between ${
                            s.billed ? 'border-slate-800 bg-slate-950/40 text-slate-500' : 'border-cyan-500/20 bg-cyan-500/5 text-slate-200'
                          }`}
                        >
                          <span className="font-semibold">
                            {s.number}. {formatShortDate(s.cutOffDate)}
                          </span>
                          <span className="font-mono font-bold">{formatCurrency(toNumber(s.amount))}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
