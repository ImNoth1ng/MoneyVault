import { useState, useMemo } from 'react';
import {
  TrendingDown,
  TrendingUp,
  ArrowLeftRight,
  Plus,
  Search,
  Tag,
  Trash2,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Wallet,
  Receipt,
  User,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Repeat,
  Pencil,
  Zap,
  SlidersHorizontal,
  CreditCard, CalendarClock, Users } from 'lucide-react';
import {
  useTransactions,
  useCreateTransaction,
  useDeleteTransaction,
  useRecurringTransactions,
  useDeleteRecurringTransaction,
} from '../hooks/useTransactions';
import { useAccounts } from '../hooks/useAccounts';
import { useAuthStore } from '../store/authStore';
import { TransactionModal } from '../components/features/TransactionModal';
import { RecurringTransactionModal } from '../components/features/RecurringTransactionModal';
import { formatCurrency, formatDate } from '../utils/formatters';
import { Transaction, RecurringTransaction } from '../types';

export const TransactionsPage = () => {
  const { data: transactions = [], isLoading, error } = useTransactions();
  const { data: accounts = [] } = useAccounts();
  const { data: recurringTransactions = [], isLoading: isLoadingRecurring } =
    useRecurringTransactions();

  const createTxMutation = useCreateTransaction();
  const deleteTxMutation = useDeleteTransaction();
  const deleteRecurringMutation = useDeleteRecurringTransaction();

  // Estados de control y filtros
  const [activeTab, setActiveTab] = useState<'ALL' | 'EXPENSE' | 'INCOME' | 'TRANSFER'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('ALL');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('ALL');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const [quickApplyingId, setQuickApplyingId] = useState<string | number | null>(null);

  // Modal de Movimientos (Crear / Editar / Rellenar desde Recurrente)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalInitialType, setModalInitialType] = useState<
    'EXPENSE' | 'INCOME' | 'TRANSFER' | 'INVESTMENT'
  >('EXPENSE');
  const [modalInitialCreditCardId, setModalInitialCreditCardId] = useState<string | number | null>(
    null
  );
  const [transactionToEdit, setTransactionToEdit] = useState<Transaction | null>(null);
  const [prefillRecurring, setPrefillRecurring] = useState<RecurringTransaction | null>(null);
  const [autoAttachTicket, setAutoAttachTicket] = useState<boolean>(false);

  // Modal de Movimientos Recurrentes (Crear / Editar plantilla)
  const [isRecurringModalOpen, setIsRecurringModalOpen] = useState(false);
  const [recurringToEdit, setRecurringToEdit] = useState<RecurringTransaction | null>(null);

  const triggerFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleOpenCreateModal = (
    type: 'EXPENSE' | 'INCOME' | 'TRANSFER' | 'INVESTMENT',
    creditCardId: string | number | null = null
  ) => {
    setTransactionToEdit(null);
    setPrefillRecurring(null);
    setAutoAttachTicket(false);
    setModalInitialType(type);
    setModalInitialCreditCardId(creditCardId);
    setIsModalOpen(true);
  };

  const handleOpenEditTransaction = (tx: Transaction, attachTicket = false) => {
    setPrefillRecurring(null);
    setAutoAttachTicket(attachTicket);
    setTransactionToEdit(tx);
    setIsModalOpen(true);
  };

  const handleUseAndAdjustRecurring = (rec: RecurringTransaction) => {
    setTransactionToEdit(null);
    setAutoAttachTicket(false);
    setPrefillRecurring(rec);
    setIsModalOpen(true);
  };

  const handleQuickApplyRecurring = async (rec: RecurringTransaction) => {
    const amountNum = Number(rec.amount) || 0;
    if (amountNum <= 0) {
      handleUseAndAdjustRecurring(rec);
      return;
    }

    setQuickApplyingId(rec.id);
    try {
      const now = new Date();
      const localIsoDateTime = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 19);

      await createTxMutation.mutateAsync({
        accountId: Number(rec.accountId),
        destinationAccountId: rec.destinationAccountId ? Number(rec.destinationAccountId) : null,
        amount: amountNum,
        type: (rec.type as 'EXPENSE' | 'INCOME' | 'TRANSFER') || 'EXPENSE',
        category: rec.category || undefined,
        description: rec.description || rec.name,
        senderOrRecipient: rec.senderOrRecipient || undefined,
        transactionDate: localIsoDateTime,
      });
      triggerFeedback(
        'success',
        `Movimiento recurrente "${rec.name}" (${formatCurrency(amountNum)}) registrado en ${rec.accountName || 'tu cuenta'}.`
      );
    } catch (err: any) {
      triggerFeedback(
        'error',
        err.response?.data?.message || 'Error al aplicar el movimiento recurrente.'
      );
    } finally {
      setQuickApplyingId(null);
    }
  };

  const handleOpenCreateRecurring = () => {
    setRecurringToEdit(null);
    setIsRecurringModalOpen(true);
  };

  const handleOpenEditRecurring = (rec: RecurringTransaction) => {
    setRecurringToEdit(rec);
    setIsRecurringModalOpen(true);
  };

  const handleDeleteRecurring = async (rec: RecurringTransaction) => {
    if (!window.confirm(`¿Eliminar el movimiento recurrente "${rec.name}"?`)) {
      return;
    }
    try {
      await deleteRecurringMutation.mutateAsync(rec.id);
      triggerFeedback('success', `Movimiento recurrente "${rec.name}" eliminado.`);
    } catch (err: any) {
      triggerFeedback(
        'error',
        err.response?.data?.message || 'Error al eliminar el movimiento recurrente.'
      );
    }
  };

  const handleDelete = async (tx: Transaction) => {
    const isCredit = tx.accountType === 'CREDIT';
    let impactText = '';
    if (tx.type === 'EXPENSE') {
      impactText = isCredit
        ? 'Se restará este monto de la deuda de tu tarjeta de crédito.'
        : 'Se devolverá este monto al saldo disponible de tu cuenta.';
      if (tx.debtTicketId) {
        impactText += `\nAdemás se descontará este cargo del Ticket #${tx.debtTicketId}.`;
      }
    } else if (tx.type === 'INCOME') {
      impactText = 'Se descontará este monto del saldo de tu cuenta.';
    } else {
      impactText = 'Se restaurarán los saldos de ambas cuentas involucradas.';
    }

    if (
      !window.confirm(
        `¿Eliminar este movimiento de ${formatCurrency(Number(tx.amount) || 0)}?\n\n${impactText}`
      )
    ) {
      return;
    }

    try {
      await deleteTxMutation.mutateAsync(tx.id);
      triggerFeedback(
        'success',
        'Movimiento eliminado y saldos de cuentas restaurados exitosamente.'
      );
    } catch (err: any) {
      triggerFeedback('error', err.response?.data?.message || 'Error al eliminar movimiento.');
    }
  };

  // Clave del mes actual en formato YYYY-MM
  const currentMonthKey = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  }, []);

  // Mes seleccionado (por defecto el mes actual)
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);

  // Helper para obtener YYYY-MM de una transacción
  const getMonthKey = (dateStr?: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  };

  // Formato legible en español para el mes
  const formatMonthName = (monthKey: string) => {
    if (!monthKey || monthKey === 'ALL') return 'Todo el Histórico';
    const [year, month] = monthKey.split('-');
    const date = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
    const monthName = date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
    return monthName.charAt(0).toUpperCase() + monthName.slice(1);
  };

  const handlePrevMonth = () => {
    if (selectedMonth === 'ALL') {
      setSelectedMonth(currentMonthKey);
      return;
    }
    const [year, month] = selectedMonth.split('-').map(Number);
    const prevDate = new Date(year, month - 2, 1);
    const prevKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    setSelectedMonth(prevKey);
  };

  const handleNextMonth = () => {
    if (selectedMonth === 'ALL') {
      setSelectedMonth(currentMonthKey);
      return;
    }
    const [year, month] = selectedMonth.split('-').map(Number);
    const nextDate = new Date(year, month, 1);
    const nextKey = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`;
    setSelectedMonth(nextKey);
  };

  // Lista de meses disponibles basados en las transacciones registradas + mes actual
  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    months.add(currentMonthKey);
    transactions.forEach((t) => {
      const key = getMonthKey(t.transactionDate || t.createdAt);
      if (key) months.add(key);
    });
    return Array.from(months).sort().reverse();
  }, [transactions, currentMonthKey]);

  // Transacciones acotadas al mes seleccionado (para alimentar KPIs del mes)
  const currentUserId = useAuthStore((st) => st.user?.id);
  const monthTransactions = useMemo(() => {
    if (selectedMonth === 'ALL') return transactions;
    return transactions.filter((tx) => {
      const txMonth = getMonthKey(tx.transactionDate || tx.createdAt);
      return txMonth === selectedMonth;
    });
  }, [transactions, selectedMonth]);

  // Movimientos registrados por otros miembros en cuentas compartidas: visibles, pero no son tuyos
  const isMine = (tx: { userId?: string | number }) =>
    tx.userId === undefined || currentUserId === undefined || String(tx.userId) === String(currentUserId);

  // KPIs calculados sobre el mes seleccionado (solo tus movimientos)
  const totalExpenses = useMemo(() => {
    return monthTransactions
      .filter((t) => t.type === 'EXPENSE' && isMine(t))
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  }, [monthTransactions]);

  const totalIncomes = useMemo(() => {
    return monthTransactions
      .filter((t) => t.type === 'INCOME' && isMine(t))
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  }, [monthTransactions]);

  const netFlow = totalIncomes - totalExpenses;

  // Lista de tags únicos dentro del periodo seleccionado
  const availableTags = useMemo(() => {
    const tags = new Set<string>();
    monthTransactions.forEach((t) => {
      if (t.category && t.category.trim()) {
        tags.add(t.category.trim());
      }
    });
    return Array.from(tags);
  }, [monthTransactions]);

  // Filtrado de transacciones para la tabla
  const filteredTransactions = useMemo(() => {
    return monthTransactions.filter((tx) => {
      // 1. Tab
      if (activeTab !== 'ALL' && tx.type !== activeTab) return false;

      // 2. Tag
      if (selectedTag !== 'ALL' && tx.category !== selectedTag) return false;

      // 3. Cuenta
      if (selectedAccountId !== 'ALL') {
        const matchesOrigin = String(tx.accountId) === String(selectedAccountId);
        const matchesDest = String(tx.destinationAccountId) === String(selectedAccountId);
        if (!matchesOrigin && !matchesDest) return false;
      }

      // 4. Búsqueda de texto
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const descMatch = (tx.description || '').toLowerCase().includes(query);
        const catMatch = (tx.category || '').toLowerCase().includes(query);
        const senderMatch = (tx.senderOrRecipient || '').toLowerCase().includes(query);
        const accMatch = (tx.accountName || '').toLowerCase().includes(query);
        if (!descMatch && !catMatch && !senderMatch && !accMatch) return false;
      }

      return true;
    });
  }, [monthTransactions, activeTab, selectedTag, selectedAccountId, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Encabezado y Botones de Creación Rápida */}
      <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Movimientos
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 uppercase tracking-wider">
              Control de Flujo
            </span>
          </div>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5 font-medium">
            Registro detallado de gastos, compras, ingresos, depósitos, transferencias y recurrentes
          </p>
        </div>

        <div className="grid grid-cols-6 gap-2 sm:flex sm:items-center sm:flex-wrap">
          <button
            onClick={() => handleOpenCreateModal('EXPENSE')}
            className="col-span-3 justify-center min-h-[44px] px-4 py-2.5 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white rounded-xl text-xs font-black transition flex items-center gap-1.5 shadow-lg shadow-rose-950/30 active:scale-[0.98]"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Nuevo Gasto</span>
          </button>

          <button
            onClick={() => handleOpenCreateModal('INCOME')}
            className="col-span-3 justify-center min-h-[44px] px-4 py-2.5 btn-emerald rounded-xl text-xs font-black transition flex items-center gap-1.5 shadow-lg shadow-emerald-950/30 active:scale-[0.98]"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Nuevo Ingreso</span>
          </button>

          <button
            onClick={() => handleOpenCreateModal('TRANSFER')}
            className="col-span-2 justify-center min-h-[44px] px-2 sm:px-3.5 py-2.5 bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/25 rounded-xl text-xs font-bold transition flex items-center gap-1.5 active:scale-[0.98]"
            title="Transferir entre cuentas propias"
          >
            <ArrowLeftRight className="w-4 h-4 shrink-0 text-cyan-400" />
            <span>Transferir</span>
          </button>

          <button
            onClick={() => {
              const firstCredit = accounts.find(
                (a) => a.type === 'CREDIT' || String(a.type) === 'CREDIT_CARD'
              );
              handleOpenCreateModal('TRANSFER', firstCredit ? firstCredit.id : null);
            }}
            className="col-span-2 justify-center min-h-[44px] px-2 sm:px-3.5 py-2.5 bg-amber-500/15 border border-amber-500/35 text-amber-300 hover:bg-amber-500/25 rounded-xl text-xs font-bold transition flex items-center gap-1.5 active:scale-[0.98]"
            title="Pagar tarjeta de crédito y liberar línea"
          >
            <CreditCard className="w-4 h-4 shrink-0 text-amber-400" />
            <span className="sm:hidden">Pagar TDC</span>
            <span className="hidden sm:inline">Pagar Tarjeta</span>
          </button>

          <button
            onClick={() => handleOpenCreateModal('INVESTMENT')}
            className="col-span-2 justify-center min-h-[44px] px-2 sm:px-3.5 py-2.5 bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white rounded-xl text-xs font-black transition flex items-center gap-1.5 shadow-lg shadow-emerald-950/30 active:scale-[0.98]"
            title="Mandar dinero al pool de inversión"
          >
            <TrendingUp className="w-4 h-4 shrink-0 stroke-[3]" />
            <span className="sm:hidden">Invertir</span>
            <span className="hidden sm:inline">Mandar a Invertir</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg ${
            feedback.type === 'success'
              ? 'bg-emerald-950/80 border border-emerald-500/30 text-emerald-200'
              : 'bg-rose-950/80 border border-rose-500/30 text-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-400 flex-shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* SECCIÓN DE MOVIMIENTOS RECURRENTES (PLANTILLAS DE 1 CLIC O RELLENADO AUTOMÁTICO) */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 border border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="hidden sm:block shrink-0 p-2 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
              <Repeat className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-black text-white tracking-tight flex items-center gap-1.5">
                  <Repeat className="sm:hidden w-4 h-4 text-cyan-400 stroke-[2.5]" />
                  <span>Recurrentes<span className="hidden sm:inline"> y Frecuentes</span></span>
                </h2>
                <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold whitespace-nowrap bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  {recurringTransactions.length} configurados
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium">
                Registra con 1 clic tus pagos fijos (ej. Metro) o rellena los campos automáticamente para ajustar solo el monto (ej. Nómina).
              </p>
            </div>
          </div>

          <button
            onClick={handleOpenCreateRecurring}
            className="px-3.5 py-2 min-h-[40px] sm:min-h-0 justify-center bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 rounded-xl text-xs font-bold transition flex items-center gap-1.5 sm:self-auto active:scale-[0.98]"
          >
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
            <span>Nuevo Recurrente</span>
          </button>
        </div>

        {isLoadingRecurring ? (
          <div className="text-xs text-slate-400 font-semibold py-2">
            Cargando movimientos recurrentes...
          </div>
        ) : recurringTransactions.length === 0 ? (
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-400 font-medium">
              Aún no tienes movimientos recurrentes guardados. Crea plantillas para tus gastos diarios (como transporte o suscripciones) o ingresos frecuentes (como tu nómina).
            </p>
            <button
              onClick={handleOpenCreateRecurring}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 flex-shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Crear mi primer recurrente</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recurringTransactions.map((rec) => {
              const isExpense = rec.type === 'EXPENSE';
              const isIncome = rec.type === 'INCOME';
              const isTransfer = rec.type === 'TRANSFER';
              const isInvestment =
                isTransfer &&
                (rec.destinationAccountType === 'INVESTMENT' || rec.category === 'Inversión');
              const recAmount = Number(rec.amount) || 0;
              const isApplying = quickApplyingId === rec.id;

              return (
                <div
                  key={rec.id}
                  className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-slate-700 transition flex flex-col justify-between gap-3 group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`p-2 rounded-xl flex-shrink-0 mt-0.5 ${
                          isExpense
                            ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                            : isIncome
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30'
                        }`}
                      >
                        {isExpense && <ArrowDownLeft className="w-4 h-4" />}
                        {isIncome && <ArrowUpRight className="w-4 h-4" />}
                        {isTransfer && !isInvestment && <ArrowLeftRight className="w-4 h-4" />}
                        {isInvestment && <TrendingUp className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="text-xs font-black text-white truncate">{rec.name}</h3>
                          {rec.category && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                              {rec.category}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 font-semibold truncate mt-0.5">
                          {rec.accountName || `Cuenta #${rec.accountId}`}
                          {isTransfer && rec.destinationAccountName
                            ? ` → ${rec.destinationAccountName}`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <span
                        className={`font-mono font-black text-sm block ${
                          isExpense
                            ? 'text-rose-400'
                            : isIncome
                            ? 'text-emerald-400'
                            : 'text-cyan-400'
                        }`}
                      >
                        {isExpense
                          ? `-${formatCurrency(recAmount)}`
                          : isIncome
                          ? `+${formatCurrency(recAmount)}`
                          : formatCurrency(recAmount)}
                      </span>
                      <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                        Predefinido
                      </span>
                    </div>
                  </div>

                  {/* Botones de Acción del Recurrente */}
                  <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-800/80">
                    <div className="flex items-center gap-1.5 flex-1">
                      <button
                        type="button"
                        disabled={isApplying}
                        onClick={() => handleQuickApplyRecurring(rec)}
                        className={`flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-black transition flex items-center justify-center gap-1 active:scale-[0.98] disabled:opacity-50 ${
                          isExpense
                            ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40'
                            : isIncome
                            ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40'
                            : 'bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40'
                        }`}
                        title="Registrar inmediatamente con el monto predefinido"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>{isApplying ? 'Aplicando...' : 'Registrar Ya'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleUseAndAdjustRecurring(rec)}
                        className="py-1.5 px-2.5 rounded-xl text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition flex items-center gap-1 active:scale-[0.98]"
                        title="Abrir formulario con todos los datos rellenados para ajustar el monto o fecha"
                      >
                        <SlidersHorizontal className="w-3 h-3 text-cyan-400" />
                        <span>Ajustar</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEditRecurring(rec)}
                        className="p-1.5 text-slate-400 hover:text-cyan-400 hover:bg-cyan-500/10 rounded-lg transition"
                        title="Editar plantilla recurrente"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRecurring(rec)}
                        className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition"
                        title="Eliminar plantilla recurrente"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* BARRA SELECTORA DE MES (FILTRO MENSUAL / HISTÓRICO) */}
      <div className="glass-card rounded-2xl p-4 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-900/60 shadow-lg backdrop-blur-md">
        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-start">
          <button
            onClick={handlePrevMonth}
            disabled={selectedMonth === 'ALL'}
            className="p-2.5 sm:p-2 shrink-0 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 transition disabled:opacity-30 disabled:cursor-not-allowed"
            title="Mes Anterior"
            aria-label="Mes Anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 flex-1 min-w-0 sm:flex-none">
            <Calendar className="w-4 h-4 shrink-0 text-emerald-400" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full min-w-0 sm:w-auto bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 sm:py-1.5 text-xs font-bold text-white focus:outline-none focus:border-emerald-500 transition cursor-pointer"
            >
              <optgroup label="Filtrar por Mes">
                {availableMonths.map((mKey) => (
                  <option key={mKey} value={mKey}>
                    {formatMonthName(mKey)} {mKey === currentMonthKey ? '(Mes Actual)' : ''}
                  </option>
                ))}
              </optgroup>
              <option value="ALL">Todo el Histórico (Sin filtro de mes)</option>
            </select>
          </div>

          <button
            onClick={handleNextMonth}
            disabled={selectedMonth === 'ALL'}
            className="p-2.5 sm:p-2 shrink-0 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 transition disabled:opacity-30 disabled:cursor-not-allowed"
            title="Mes Siguiente"
            aria-label="Mes Siguiente"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Acceso rápido a Mes Actual o Histórico */}
        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          {selectedMonth !== currentMonthKey && (
            <button
              onClick={() => setSelectedMonth(currentMonthKey)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 transition flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>Ir a Mes Actual</span>
            </button>
          )}

          {selectedMonth !== 'ALL' ? (
            <button
              onClick={() => setSelectedMonth('ALL')}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-800 text-slate-400 hover:text-white border border-slate-700 transition"
            >
              Ver Todo el Histórico
            </button>
          ) : (
            <span className="text-[11px] font-bold text-cyan-400 px-2.5 py-1 rounded-xl bg-cyan-950/60 border border-cyan-500/30">
              Histórico Completo Activo
            </span>
          )}
        </div>
      </div>

      {/* TARJETAS KPI DE RESUMEN FINANCIERO (Calculadas para el Mes Seleccionado) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Gastos */}
        <div className="glass-card rounded-2xl p-3.5 sm:p-5 border border-slate-800 flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-rose-400">
              Total Gastos{' '}
              <span className="hidden sm:inline">{selectedMonth === 'ALL' ? 'Histórico' : `(${formatMonthName(selectedMonth)})`}</span>
            </p>
            <p className="text-base sm:text-xl xl:text-2xl font-mono font-black truncate text-rose-300 mt-1">
              {formatCurrency(totalExpenses)}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5 font-semibold">
              {monthTransactions.filter((t) => t.type === 'EXPENSE').length} gasto(s) en{' '}
              {selectedMonth === 'ALL' ? 'histórico' : formatMonthName(selectedMonth)}
            </p>
          </div>
          <div className="hidden sm:block shrink-0 p-3 bg-rose-500/15 border border-rose-500/30 text-rose-400 rounded-xl">
            <TrendingDown className="w-6 h-6" />
          </div>
        </div>

        {/* Total Ingresos */}
        <div className="glass-card rounded-2xl p-3.5 sm:p-5 border border-slate-800 flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              Total Ingresos{' '}
              <span className="hidden sm:inline">{selectedMonth === 'ALL' ? 'Histórico' : `(${formatMonthName(selectedMonth)})`}</span>
            </p>
            <p className="text-base sm:text-xl xl:text-2xl font-mono font-black truncate text-emerald-300 mt-1">
              {formatCurrency(totalIncomes)}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5 font-semibold">
              {monthTransactions.filter((t) => t.type === 'INCOME').length} depósito(s) o abonos
            </p>
          </div>
          <div className="hidden sm:block shrink-0 p-3 bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 rounded-xl">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        {/* Balance Neto */}
        <div className="glass-card rounded-2xl p-3.5 sm:p-5 border border-slate-800 flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
              Flujo Neto{' '}
              <span className="hidden sm:inline">{selectedMonth === 'ALL' ? 'Histórico' : `(${formatMonthName(selectedMonth)})`}</span>
            </p>
            <p
              className={`text-base sm:text-xl xl:text-2xl font-mono font-black truncate mt-1 ${
                netFlow >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {netFlow >= 0 ? `+${formatCurrency(netFlow)}` : formatCurrency(netFlow)}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5 font-semibold">
              {netFlow >= 0 ? 'Superávit en el periodo' : 'Déficit en el periodo'}
            </p>
          </div>
          <div className="hidden sm:block shrink-0 p-3 bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 rounded-xl">
            <Wallet className="w-6 h-6" />
          </div>
        </div>

        {/* Total Registros */}
        <div className="glass-card rounded-2xl p-3.5 sm:p-5 border border-slate-800 flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Movimientos{' '}
              <span className="hidden sm:inline">{selectedMonth === 'ALL' ? 'Histórico' : `(${formatMonthName(selectedMonth)})`}</span>
            </p>
            <p className="text-base sm:text-xl xl:text-2xl font-mono font-black truncate text-white mt-1">
              {monthTransactions.length}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5 font-semibold">
              Registros en el periodo
            </p>
          </div>
          <div className="hidden sm:block shrink-0 p-3 bg-slate-800 border border-slate-700 text-slate-300 rounded-xl">
            <Receipt className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* BARRA DE FILTROS Y CONTROLES */}
      <div className="glass-card p-4 sm:p-5 rounded-2xl border border-slate-800 space-y-4">
        {/* Pestañas Principales (Todos, Gastos, Ingresos, Transferencias) */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 [scrollbar-width:none] -mx-4 px-4 sm:mx-0 sm:px-0">
            <button
              onClick={() => setActiveTab('ALL')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition shrink-0 whitespace-nowrap ${
                activeTab === 'ALL'
                  ? 'bg-slate-700 text-white shadow'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              Todos ({monthTransactions.length})
            </button>
            <button
              onClick={() => setActiveTab('EXPENSE')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                activeTab === 'EXPENSE'
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow'
                  : 'text-slate-400 hover:text-rose-300 hover:bg-slate-800'
              }`}
            >
              <TrendingDown className="w-3.5 h-3.5 text-rose-400" />
              <span>Gastos ({monthTransactions.filter((t) => t.type === 'EXPENSE').length})</span>
            </button>
            <button
              onClick={() => setActiveTab('INCOME')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                activeTab === 'INCOME'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow'
                  : 'text-slate-400 hover:text-emerald-300 hover:bg-slate-800'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              <span>Ingresos ({monthTransactions.filter((t) => t.type === 'INCOME').length})</span>
            </button>
            <button
              onClick={() => setActiveTab('TRANSFER')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                activeTab === 'TRANSFER'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow'
                  : 'text-slate-400 hover:text-cyan-300 hover:bg-slate-800'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-cyan-400" />
              <span>
                Transferencias ({monthTransactions.filter((t) => t.type === 'TRANSFER').length})
              </span>
            </button>
          </div>

          {/* Filtro por Cuenta */}
          <div className="flex items-center gap-2 w-full lg:w-auto">
            <span className="text-[11px] font-bold text-slate-400 uppercase hidden md:inline">
              Cuenta:
            </span>
            <select
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              className="w-full lg:w-auto min-w-0 px-3 py-2 lg:py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs font-semibold focus:outline-none focus:border-emerald-500 transition"
            >
              <option value="ALL">Todas las cuentas</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({acc.type})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Buscador y Etiquetas */}
        <div className="flex flex-col xl:flex-row items-stretch xl:items-center gap-3">
          {/* Buscador */}
          <div className="relative flex-1 min-w-0 xl:min-w-[260px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por descripción, etiqueta, cuenta o remitente..."
              className="w-full pl-9 pr-4 py-2 bg-slate-900/90 border border-slate-800 rounded-xl text-white text-xs font-medium focus:outline-none focus:border-emerald-500 transition placeholder:text-slate-500"
            />
          </div>

          {/* Chips de Etiquetas Rápidas */}
          {availableTags.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] py-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1 flex-shrink-0">
                <Tag className="w-3 h-3 text-emerald-400" />
                <span>Etiqueta:</span>
              </span>
              <button
                onClick={() => setSelectedTag('ALL')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition flex-shrink-0 border ${
                  selectedTag === 'ALL'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                Todas
              </button>
              {availableTags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => setSelectedTag(tag === selectedTag ? 'ALL' : tag)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition flex-shrink-0 border ${
                    selectedTag === tag
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* LISTADO DE MOVIMIENTOS */}
      {isLoading ? (
        <div className="glass-card p-12 text-center rounded-2xl border border-slate-800 text-slate-400 text-xs font-bold">
          Cargando movimientos...
        </div>
      ) : error ? (
        <div className="glass-card p-8 text-center rounded-2xl border border-rose-500/30 bg-rose-950/20 text-rose-300 text-xs font-bold">
          Error al cargar los movimientos del usuario.
        </div>
      ) : filteredTransactions.length === 0 ? (
        <div className="glass-card p-12 text-center rounded-2xl border border-slate-800 space-y-3">
          <Receipt className="w-12 h-12 text-slate-600 mx-auto" />
          <h3 className="text-base font-bold text-white">
            {monthTransactions.length === 0 && selectedMonth !== 'ALL'
              ? `Sin movimientos en ${formatMonthName(selectedMonth)}`
              : 'No hay movimientos registrados'}
          </h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto font-medium">
            {transactions.length === 0
              ? 'Empieza registrando tus gastos diarios o tus ingresos para tener el control total de tus cuentas y dinero libre.'
              : monthTransactions.length === 0 && selectedMonth !== 'ALL'
              ? `Aún no has registrado gastos ni ingresos en este mes (${formatMonthName(
                  selectedMonth
                )}). Puedes registrar uno nuevo o consultar otro periodo.`
              : 'No se encontraron movimientos que coincidan con los filtros seleccionados.'}
          </p>
          <div className="flex items-center justify-center gap-3 pt-2 flex-wrap">
            {monthTransactions.length === 0 &&
              selectedMonth !== 'ALL' &&
              transactions.length > 0 && (
                <button
                  onClick={() => setSelectedMonth('ALL')}
                  className="px-4 py-2 bg-slate-800 border border-slate-700 text-slate-300 hover:text-white rounded-xl text-xs font-bold transition"
                >
                  Ver Todo el Histórico ({transactions.length})
                </button>
              )}
            <button
              onClick={() => handleOpenCreateModal('EXPENSE')}
              className="px-4 py-2 bg-rose-500/20 border border-rose-500/40 text-rose-300 hover:bg-rose-500/30 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
            >
              <TrendingDown className="w-3.5 h-3.5" />
              <span>Registrar Gasto</span>
            </button>
            <button
              onClick={() => handleOpenCreateModal('INCOME')}
              className="px-4 py-2 btn-emerald rounded-xl text-xs font-bold transition flex items-center gap-1.5"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Registrar Ingreso</span>
            </button>
          </div>
        </div>
      ) : (
        <>
        {/* Vista de tarjetas (móvil y tablet): el monto siempre visible sin scroll horizontal */}
        <ul className="lg:hidden glass-card rounded-2xl border border-slate-800 divide-y divide-slate-800/60 overflow-hidden">
          {filteredTransactions.map((tx) => {
            const isExpense = tx.type === 'EXPENSE';
            const isIncome = tx.type === 'INCOME';
            const isTransfer = tx.type === 'TRANSFER';
            const isInvestment =
              isTransfer && (tx.destinationAccountType === 'INVESTMENT' || tx.category === 'Inversión');
            const amountNum = Number(tx.amount) || 0;
            const dateLabel = tx.transactionDate ? formatDate(tx.transactionDate) : formatDate(tx.createdAt || '');

            return (
              <li key={tx.id} className="p-3.5 flex items-start gap-3">
                <div
                  className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                    isExpense
                      ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                      : isIncome
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : isInvestment
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30'
                  }`}
                >
                  {isExpense && <ArrowDownLeft className="w-4 h-4" />}
                  {isIncome && <ArrowUpRight className="w-4 h-4" />}
                  {isTransfer && !isInvestment && <ArrowLeftRight className="w-4 h-4" />}
                  {isInvestment && <TrendingUp className="w-4 h-4 stroke-[2.5]" />}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-extrabold text-white text-[13px] leading-snug break-words min-w-0">
                      {tx.description ||
                        (isExpense ? 'Gasto registrado' : isIncome ? 'Ingreso registrado' : 'Transferencia')}
                    </p>
                    <span
                      className={`font-mono font-black text-[13px] whitespace-nowrap shrink-0 ${
                        isExpense ? 'text-rose-400' : isIncome ? 'text-emerald-400' : 'text-cyan-400'
                      }`}
                    >
                      {isExpense
                        ? `-${formatCurrency(amountNum)}`
                        : isIncome
                        ? `+${formatCurrency(amountNum)}`
                        : formatCurrency(amountNum)}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-400 font-semibold mt-0.5 break-words">
                    <span className="text-slate-300">{tx.accountName || `Cuenta #${tx.accountId}`}</span>
                    {isTransfer && tx.destinationAccountName && (
                      <span className="text-cyan-400"> → {tx.destinationAccountName}</span>
                    )}
                    <span className="text-slate-500"> · {dateLabel}</span>
                  </p>

                  {tx.senderOrRecipient && (
                    <p className="text-[11px] text-slate-400 font-medium flex items-center gap-1 mt-0.5 min-w-0">
                      <User className="w-3 h-3 shrink-0 text-cyan-400" />
                      <span className="truncate">{tx.senderOrRecipient}</span>
                    </p>
                  )}

                  <div className="flex items-end justify-between gap-2 mt-1.5">
                    <div className="flex flex-wrap items-center gap-1 min-w-0">
                      {tx.category && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-900 border border-slate-700/80 text-slate-300">
                          {tx.category}
                        </span>
                      )}
                      {!isMine(tx) && tx.createdByUsername && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold border bg-cyan-950/80 text-cyan-300 border-cyan-500/30">
                          <Users className="w-2.5 h-2.5" />
                          <span>Por {tx.createdByUsername}</span>
                        </span>
                      )}
                      {tx.installmentPlanId && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold border bg-cyan-950/80 text-cyan-300 border-cyan-500/30">
                          <CalendarClock className="w-2.5 h-2.5" />
                          <span>{tx.installmentMonths ?? ''} meses</span>
                        </span>
                      )}
                      {tx.debtTicketId && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold border ${
                            isExpense
                              ? 'bg-cyan-950/80 text-cyan-300 border-cyan-500/30'
                              : 'bg-emerald-950/80 text-emerald-300 border-emerald-500/30'
                          }`}
                        >
                          <Receipt className="w-2.5 h-2.5" />
                          <span>Ticket #{tx.debtTicketId}</span>
                        </span>
                      )}
                    </div>

                    {isMine(tx) && (
                      <div className="flex items-center gap-0.5 shrink-0 -mr-1.5 -mb-1">
                        {isExpense && !tx.debtTicketId && (
                          <button
                            onClick={() => handleOpenEditTransaction(tx, true)}
                            className="w-9 h-9 flex items-center justify-center text-cyan-400 hover:bg-cyan-500/15 rounded-xl transition"
                            title="Adjuntar este gasto a un Ticket por Cobrar"
                            aria-label="Adjuntar a ticket"
                          >
                            <Receipt className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handleOpenEditTransaction(tx, false)}
                          className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-cyan-400 hover:bg-cyan-500/10 rounded-xl transition"
                          title="Editar movimiento y ajustar saldos"
                          aria-label="Editar"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(tx)}
                          className="w-9 h-9 flex items-center justify-center text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition"
                          title="Eliminar movimiento y revertir saldos"
                          aria-label="Eliminar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="hidden lg:block glass-card rounded-2xl border border-slate-800 overflow-hidden shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0f172a]/80 text-emerald-400 uppercase text-[10px] font-bold tracking-wider">
                  <th className="py-3 px-4">Tipo</th>
                  <th className="py-3 px-4">Descripción y Detalle</th>
                  <th className="py-3 px-4">Cuenta / Origen</th>
                  <th className="py-3 px-4">Etiqueta</th>
                  <th className="py-3 px-4">Fecha</th>
                  <th className="py-3 px-4 text-right">Monto</th>
                  <th className="py-3 px-4 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredTransactions.map((tx) => {
                  const isExpense = tx.type === 'EXPENSE';
                  const isIncome = tx.type === 'INCOME';
                  const isTransfer = tx.type === 'TRANSFER';
                  const isInvestment =
                    isTransfer &&
                    (tx.destinationAccountType === 'INVESTMENT' || tx.category === 'Inversión');
                  const isCredit = tx.accountType === 'CREDIT';
                  const amountNum = Number(tx.amount) || 0;

                  return (
                    <tr key={tx.id} className="hover:bg-slate-800/40 transition group">
                      {/* Tipo Icono */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <div
                            className={`p-2 rounded-xl ${
                              isExpense
                                ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                                : isIncome
                                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                : isInvestment
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow'
                                : 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30'
                            }`}
                          >
                            {isExpense && <ArrowDownLeft className="w-4 h-4" />}
                            {isIncome && <ArrowUpRight className="w-4 h-4" />}
                            {isTransfer && !isInvestment && <ArrowLeftRight className="w-4 h-4" />}
                            {isInvestment && <TrendingUp className="w-4 h-4 stroke-[2.5]" />}
                          </div>
                          <span
                            className={`text-[10px] font-black uppercase tracking-wider ${
                              isExpense
                                ? 'text-rose-400'
                                : isIncome
                                ? 'text-emerald-400'
                                : isInvestment
                                ? 'text-emerald-300'
                                : 'text-cyan-400'
                            }`}
                          >
                            {isExpense
                              ? 'Gasto'
                              : isIncome
                              ? 'Ingreso'
                              : isInvestment
                              ? 'Inversión'
                              : 'Traspaso'}
                          </span>
                        </div>
                      </td>

                      {/* Descripción y Remitente */}
                      <td className="py-3.5 px-4">
                        <p className="font-extrabold text-white text-xs">
                          {tx.description ||
                            (isExpense
                              ? 'Gasto registrado'
                              : isIncome
                              ? 'Ingreso registrado'
                              : 'Transferencia')}
                        </p>
                        {tx.senderOrRecipient && (
                          <p className="text-[11px] text-slate-400 font-medium flex items-center gap-1 mt-0.5">
                            <User className="w-3 h-3 text-cyan-400" />
                            <span>{tx.senderOrRecipient}</span>
                          </p>
                        )}
                        {!isMine(tx) && tx.createdByUsername && (
                          <span className="inline-flex items-center gap-1 mt-1 mr-1 px-2 py-0.5 rounded text-[9px] font-bold border bg-cyan-950/80 text-cyan-300 border-cyan-500/30">
                            <Users className="w-2.5 h-2.5" />
                            <span>Registrado por {tx.createdByUsername}</span>
                          </span>
                        )}
                        {tx.installmentPlanId && (
                          <span className="inline-flex items-center gap-1 mt-1 mr-1 px-2 py-0.5 rounded text-[9px] font-bold border bg-cyan-950/80 text-cyan-300 border-cyan-500/30">
                            <CalendarClock className="w-2.5 h-2.5" />
                            <span>Compra a {tx.installmentMonths ?? ''} meses</span>
                          </span>
                        )}
                        {tx.debtTicketId && (
                          <span
                            className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded text-[9px] font-bold border ${
                              isExpense
                                ? 'bg-cyan-950/80 text-cyan-300 border-cyan-500/30'
                                : 'bg-emerald-950/80 text-emerald-300 border-emerald-500/30'
                            }`}
                          >
                            <Receipt className="w-2.5 h-2.5" />
                            <span>
                              {isExpense
                                ? `Cargado a Ticket #${tx.debtTicketId}${
                                    tx.debtTicketDebtorName ? ` (${tx.debtTicketDebtorName})` : ''
                                  }`
                                : tx.category === 'Abono de Ticket'
                                ? `Abono a Ticket #${tx.debtTicketId}`
                                : `Ticket #${tx.debtTicketId} liquidado`}
                            </span>
                          </span>
                        )}
                      </td>

                      {/* Cuenta / Origen */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-200">
                            {tx.accountName || `Cuenta #${tx.accountId}`}
                          </span>
                          {isTransfer && tx.destinationAccountName && (
                            <span className="text-[10px] text-cyan-400 font-semibold flex items-center gap-1 mt-0.5">
                              → {tx.destinationAccountName}
                            </span>
                          )}
                          <span className="text-[9px] text-slate-400 font-semibold uppercase mt-0.5">
                            {isCredit ? 'Tarjeta Crédito (Deuda)' : tx.accountType || 'Cuenta'}
                          </span>
                        </div>
                      </td>

                      {/* Etiqueta */}
                      <td className="py-3.5 px-4">
                        {tx.category ? (
                          <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-900 border border-slate-700/80 text-slate-300">
                            {tx.category}
                          </span>
                        ) : (
                          <span className="text-slate-600 text-[10px] italic">Sin etiqueta</span>
                        )}
                      </td>

                      {/* Fecha */}
                      <td className="py-3.5 px-4 text-slate-300 font-medium text-[11px] whitespace-nowrap">
                        {tx.transactionDate
                          ? formatDate(tx.transactionDate)
                          : formatDate(tx.createdAt || '')}
                      </td>

                      {/* Monto */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <span
                          className={`font-mono font-black text-sm ${
                            isExpense
                              ? 'text-rose-400'
                              : isIncome
                              ? 'text-emerald-400'
                              : 'text-cyan-400'
                          }`}
                        >
                          {isExpense
                            ? `-${formatCurrency(amountNum)}`
                            : isIncome
                            ? `+${formatCurrency(amountNum)}`
                            : formatCurrency(amountNum)}
                        </span>
                      </td>

                      {/* Acciones: Adjuntar a Ticket, Editar y Eliminar */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {!isMine(tx) ? (
                            <span className="text-[10px] font-semibold text-slate-500" title="Solo quien lo registró puede editarlo">
                              Solo lectura
                            </span>
                          ) : (
                          <>
                          {isExpense && !tx.debtTicketId && (
                            <button
                              onClick={() => handleOpenEditTransaction(tx, true)}
                              className="p-1.5 text-cyan-400 hover:text-cyan-300 hover:bg-cyan-500/15 rounded-xl transition"
                              title="Adjuntar este gasto a un Ticket por Cobrar"
                            >
                              <Receipt className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => handleOpenEditTransaction(tx, false)}
                            className="p-1.5 text-slate-400 hover:text-cyan-400 hover:bg-cyan-500/10 rounded-xl transition"
                            title="Editar movimiento y ajustar saldos"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(tx)}
                            className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition"
                            title="Eliminar movimiento y revertir saldos"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}

      {/* Modal para Crear / Editar Movimiento */}
      <TransactionModal
        isOpen={isModalOpen}
        initialType={modalInitialType}
        initialCreditCardId={modalInitialCreditCardId}
        transactionToEdit={transactionToEdit}
        prefillRecurring={prefillRecurring}
        autoAttachTicket={autoAttachTicket}
        onClose={() => {
          setIsModalOpen(false);
          setTransactionToEdit(null);
          setPrefillRecurring(null);
          setAutoAttachTicket(false);
          setModalInitialCreditCardId(null);
        }}
        onSuccess={(msg) => triggerFeedback('success', msg)}
      />

      {/* Modal para Crear / Editar Movimiento Recurrente */}
      <RecurringTransactionModal
        isOpen={isRecurringModalOpen}
        recurringToEdit={recurringToEdit}
        onClose={() => {
          setIsRecurringModalOpen(false);
          setRecurringToEdit(null);
        }}
        onSuccess={(msg) => triggerFeedback('success', msg)}
      />
    </div>
  );
};

export default TransactionsPage;
