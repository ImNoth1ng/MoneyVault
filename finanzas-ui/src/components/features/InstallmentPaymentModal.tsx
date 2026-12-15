import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, HandCoins, Wallet, Calendar, AlertCircle } from 'lucide-react';
import { DebtTicket } from '../../types';
import { useAccounts } from '../../hooks/useAccounts';
import { useAddTicketPayment } from '../../hooks/useDebts';
import { formatAccountBalance, formatCurrency } from '../../utils/formatters';
import { toNumber } from '../../utils/financeCalc';

interface InstallmentPaymentModalProps {
  ticket: DebtTicket | null;
  debtorName?: string;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

const nowLocalInput = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

/** Registra un abono parcial de un ticket a pagos, eligiendo la cuenta donde se recibió. */
export const InstallmentPaymentModal: React.FC<InstallmentPaymentModalProps> = ({ ticket, debtorName, onClose, onSuccess }) => {
  const { data: accounts = [] } = useAccounts();
  const addPayment = useAddTicketPayment();

  // Las recompensas no reciben dinero
  const receivableAccounts = accounts.filter((a) => a.type !== 'REWARDS');

  const [accountId, setAccountId] = useState<string | number>('');
  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(nowLocalInput());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const total = toNumber(ticket?.totalAmount);
  const paid = toNumber(ticket?.paidAmount);
  const remaining = ticket ? toNumber(ticket.remainingAmount ?? total - paid) : 0;

  useEffect(() => {
    if (!ticket) return;
    setAmount('');
    setPaymentDate(nowLocalInput());
    setNotes('');
    setError(null);
    const def =
      receivableAccounts.find((a) => a.defaultIncome) ||
      receivableAccounts.find((a) => a.type === 'DEBIT' || a.type === 'CASH') ||
      receivableAccounts[0];
    setAccountId(def ? def.id : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticket?.id, accounts.length]);

  if (!ticket) return null;

  const amountNum = parseFloat(amount) || 0;
  const remainingAfter = Math.max(0, remaining - amountNum);
  const progressAfter = total > 0 ? Math.min(100, ((paid + amountNum) / total) * 100) : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!accountId) {
      setError('Selecciona la cuenta donde recibiste el abono.');
      return;
    }
    if (amountNum <= 0) {
      setError('El abono debe ser mayor a 0.');
      return;
    }
    if (amountNum - remaining > 0.001) {
      setError(`El abono excede lo que falta por cobrar (${formatCurrency(remaining)}).`);
      return;
    }
    try {
      await addPayment.mutateAsync({
        ticketId: ticket.id,
        payment: {
          accountId: Number(accountId),
          amount: amountNum,
          paymentDate: paymentDate.length === 16 ? `${paymentDate}:00` : paymentDate,
          notes: notes.trim() || undefined,
        },
      });
      const acc = receivableAccounts.find((a) => String(a.id) === String(accountId));
      onSuccess(
        remainingAfter <= 0.001
          ? `Ticket liquidado: abono final de ${formatCurrency(amountNum)} recibido en ${acc?.name ?? 'tu cuenta'}.`
          : `Abono de ${formatCurrency(amountNum)} recibido en ${acc?.name ?? 'tu cuenta'}. Faltan ${formatCurrency(remainingAfter)}.`
      );
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'No se pudo registrar el abono.');
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[99999] bg-[#0b0f19]/85 backdrop-blur-md flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="bg-[#0f172a] border border-slate-800 rounded-3xl p-6 shadow-2xl max-w-md w-full space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
              <HandCoins className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white tracking-tight">Registrar Abono</h3>
              <p className="text-xs text-slate-400 font-medium">
                {ticket.description} — {debtorName || ticket.debtorName}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total</p>
            <p className="text-sm font-mono font-black text-white">{formatCurrency(total)}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">Pagado</p>
            <p className="text-sm font-mono font-black text-emerald-400">{formatCurrency(paid)}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-400">Falta</p>
            <p className="text-sm font-mono font-black text-amber-300">{formatCurrency(remaining)}</p>
          </div>
        </div>

        {error && (
          <div className="p-3 bg-rose-950/80 border border-rose-500/40 rounded-xl text-rose-200 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-bold uppercase text-emerald-400">Monto del abono *</label>
            <button
              type="button"
              onClick={() => setAmount(remaining.toFixed(2))}
              className="text-[11px] font-bold text-cyan-400 hover:text-cyan-300"
            >
              Liquidar restante
            </button>
          </div>
          <input
            type="number"
            step="0.01"
            min="0.01"
            max={remaining}
            required
            autoFocus
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-mono font-bold"
          />
          <div className="mt-2 h-2 w-full rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full bg-emerald-500 transition-all" style={{ width: `${progressAfter}%` }} />
          </div>
          <p className="text-[11px] text-slate-400 mt-1 font-medium">
            Después de este abono faltarán <span className="font-mono font-bold text-amber-300">{formatCurrency(remainingAfter)}</span>
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-emerald-400 mb-1.5 flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5" />
            ¿A qué cuenta llegó? *
          </label>
          <select
            required
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold"
          >
            <option value="" className="bg-[#0f172a]">-- Seleccionar cuenta --</option>
            {receivableAccounts.map((a) => (
              <option key={a.id} value={a.id} className="bg-[#0f172a] text-white">
                {a.name} — {formatAccountBalance(a)}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold uppercase text-emerald-400 mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              Fecha recibido
            </label>
            <input
              type="datetime-local"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="glass-input w-full px-3 py-2.5 rounded-xl text-xs font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-emerald-400 mb-1.5">Notas</label>
            <input
              type="text"
              maxLength={255}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Opcional"
              className="glass-input w-full px-3 py-2.5 rounded-xl text-xs font-semibold"
            />
          </div>
        </div>

        <div className="pt-3 flex justify-end gap-2 border-t border-slate-800">
          <button type="button" onClick={onClose} className="px-4 py-2 text-slate-400 text-xs font-bold hover:text-white rounded-xl">
            Cancelar
          </button>
          <button
            type="submit"
            disabled={addPayment.isPending}
            className="px-4 py-2 btn-emerald rounded-xl text-xs font-bold disabled:opacity-50"
          >
            {addPayment.isPending ? 'Registrando...' : 'Registrar Abono'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
};
