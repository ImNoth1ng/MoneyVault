import { ReactNode, useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  AlertCircle,
  Filter,
  Globe,
  Wallet,
  CreditCard,
  Banknote,
  Users,
  TrendingUp,
  Layers,
  Trash2,
  X,
  Bot,
  Archive,
  Gift,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import { Card } from '../components/common/Card';
import { LoadingSpinner } from '../components/common/Feedback';
import {
  useAccounts,
  useAllSnapshots,
  useCreateGlobalSnapshot,
  useCreateSnapshot,
  useDeleteSnapshot,
} from '../hooks/useAccounts';
import { useDebtTickets } from '../hooks/useDebts';
import { formatAccountBalance, formatCurrency, formatPoints, isPointsAccount } from '../utils/formatters';
import { computeFinancialSummary, getGlobalSnapshots, isCreditAccount, toNumber } from '../utils/financeCalc';
import { Account, BalanceSnapshot, SnapshotFrequency, SnapshotType } from '../types';

type FilterId = 'ALL' | SnapshotType;

const SNAPSHOT_TYPES: { id: SnapshotType; label: string; icon: ReactNode; badge: string }[] = [
  { id: 'GLOBAL', label: 'Global', icon: <Globe className="w-3.5 h-3.5" />, badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  { id: 'ACCOUNT', label: 'Débito', icon: <Wallet className="w-3.5 h-3.5" />, badge: 'bg-slate-800 text-slate-300 border-slate-700' },
  { id: 'CREDIT_CARD', label: 'Crédito', icon: <CreditCard className="w-3.5 h-3.5" />, badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  { id: 'CASH', label: 'Efectivo', icon: <Banknote className="w-3.5 h-3.5" />, badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  { id: 'DEBTOR', label: 'Deudores', icon: <Users className="w-3.5 h-3.5" />, badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  { id: 'INVESTMENT', label: 'Inversión', icon: <TrendingUp className="w-3.5 h-3.5" />, badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  { id: 'REWARDS', label: 'Recompensas', icon: <Gift className="w-3.5 h-3.5" />, badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
];

const typeMeta = (type?: string) => SNAPSHOT_TYPES.find((t) => t.id === type) ?? SNAPSHOT_TYPES[1];

/** Qué cuentas se pueden elegir para cada tipo de snapshot por cuenta. */
const accountMatchesType = (account: Account, type: SnapshotType) => {
  switch (type) {
    case 'CREDIT_CARD':
      return isCreditAccount(account);
    case 'CASH':
      return account.type === 'CASH';
    case 'INVESTMENT':
      return account.type === 'INVESTMENT';
    case 'REWARDS':
      return account.type === 'REWARDS';
    case 'ACCOUNT':
      return account.type === 'DEBIT' || account.type === 'VALES';
    default:
      return false;
  }
};

const FREQUENCY_LABEL: Record<string, string> = {
  FIFTEEN_DAYS: 'Quincenal',
  MONTHLY: 'Mensual',
};

export const SnapshotsPage = () => {
  const { data: accounts = [], isLoading: accountsLoading } = useAccounts();
  const { data: tickets = [], isLoading: ticketsLoading } = useDebtTickets();
  const { data: snapshots = [], isLoading: snapshotsLoading } = useAllSnapshots();

  const createGlobalSnapshotMutation = useCreateGlobalSnapshot();
  const createSnapshotMutation = useCreateSnapshot();
  const deleteSnapshotMutation = useDeleteSnapshot();

  const [activeFilter, setActiveFilter] = useState<FilterId>('ALL');
  const [showModal, setShowModal] = useState(false);
  const [snapshotType, setSnapshotType] = useState<SnapshotType>('GLOBAL');
  const [selectedAccountId, setSelectedAccountId] = useState<string | number>('');
  const [frequency, setFrequency] = useState<SnapshotFrequency>('FIFTEEN_DAYS');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const summary = useMemo(() => computeFinancialSummary(accounts, tickets), [accounts, tickets]);
  const totalDebit = summary.liquidityAccounts
    .filter((a) => a.type === 'DEBIT')
    .reduce((acc, a) => acc + toNumber(a.currentBalance), 0);
  const totalCash = summary.liquidityAccounts
    .filter((a) => a.type === 'CASH')
    .reduce((acc, a) => acc + toNumber(a.currentBalance), 0);

  const globalHistory = useMemo(
    () =>
      [...getGlobalSnapshots(snapshots as BalanceSnapshot[])].reverse().map((s) => ({
        label: new Date(s.snapshotDate).toLocaleDateString('es-MX', { day: '2-digit', month: 'short' }),
        fullDate: new Date(s.snapshotDate).toLocaleString('es-MX'),
        amount: toNumber(s.snapshotAmount),
      })),
    [snapshots]
  );

  if (accountsLoading || ticketsLoading || snapshotsLoading) {
    return <LoadingSpinner text="Cargando Histórico de Snapshots..." />;
  }

  /** Los snapshots de tarjetas de recompensas en puntos se muestran en puntos, no en dinero. */
  const formatSnapshotAmount = (snap: BalanceSnapshot) => {
    const amount = toNumber(snap.snapshotAmount);
    if (snap.snapshotType === 'REWARDS') {
      const acc = accounts.find((a) => String(a.id) === String(snap.accountId));
      if (!acc || isPointsAccount(acc)) return formatPoints(amount);
    }
    return formatCurrency(amount);
  };

  const sortedSnapshots = [...(snapshots as BalanceSnapshot[])].sort(
    (a, b) => new Date(b.snapshotDate).getTime() - new Date(a.snapshotDate).getTime()
  );
  const filteredSnapshots = sortedSnapshots.filter((s) => activeFilter === 'ALL' || s.snapshotType === activeFilter);

  const isAccountType = snapshotType !== 'GLOBAL' && snapshotType !== 'DEBTOR';
  const eligibleAccounts = isAccountType ? accounts.filter((a) => a.role !== 'MEMBER' && accountMatchesType(a, snapshotType)) : [];

  const previewAmount = (() => {
    if (snapshotType === 'GLOBAL') return formatCurrency(summary.freeMoney);
    if (snapshotType === 'DEBTOR') return formatCurrency(summary.pendingReceivable);
    const acc = eligibleAccounts.find((a) => String(a.id) === String(selectedAccountId));
    return acc ? formatAccountBalance(acc) : null;
  })();

  const handleChangeType = (type: SnapshotType) => {
    setSnapshotType(type);
    const first = accounts.find((a) => accountMatchesType(a, type));
    setSelectedAccountId(first ? first.id : '');
  };

  const handleOpenModal = () => {
    setErrorMsg(null);
    handleChangeType('GLOBAL');
    setShowModal(true);
  };

  const handleCreateSnapshot = async () => {
    setErrorMsg(null);
    try {
      if (snapshotType === 'GLOBAL' || snapshotType === 'DEBTOR') {
        // El servidor calcula el monto con las mismas reglas de financeCalc
        await createGlobalSnapshotMutation.mutateAsync({ snapshotType, frequency });
      } else if (selectedAccountId) {
        await createSnapshotMutation.mutateAsync({ accountId: selectedAccountId, frequency });
      } else {
        setErrorMsg('Selecciona una cuenta válida para este tipo de snapshot.');
        return;
      }

      setFeedback('Snapshot registrado exitosamente.');
      setTimeout(() => setFeedback(null), 3500);
      setShowModal(false);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.response?.data?.message || err.message || 'Error al guardar snapshot');
    }
  };

  const handleDelete = async (snap: BalanceSnapshot) => {
    if (!window.confirm(`¿Eliminar el snapshot de "${snap.accountName}" por ${formatCurrency(toNumber(snap.snapshotAmount))}?`)) return;
    try {
      await deleteSnapshotMutation.mutateAsync(snap.id);
    } catch (err: any) {
      setFeedback(null);
      setErrorMsg(err.response?.data?.message || 'No se pudo eliminar el snapshot');
    }
  };

  const isSaving = createGlobalSnapshotMutation.isPending || createSnapshotMutation.isPending;

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Histórico de Snapshots</h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5 font-medium">
            Capturas por categoría. El Dinero Libre se captura automáticamente los días 1 y 16 de cada mes.
          </p>
        </div>
        <button
          onClick={handleOpenModal}
          className="px-4 py-2.5 btn-emerald text-xs font-bold rounded-xl transition flex items-center gap-2 self-start sm:self-auto"
        >
          <Camera className="w-4 h-4" />
          <span>Capturar Snapshot</span>
        </button>
      </div>

      {feedback && (
        <div className="p-4 bg-emerald-950/80 border border-emerald-500/30 rounded-xl text-emerald-200 text-xs font-bold flex items-center gap-2 shadow-lg">
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          <span>{feedback}</span>
        </div>
      )}
      {errorMsg && !showModal && (
        <div className="p-4 bg-rose-950/80 border border-rose-500/40 rounded-xl text-rose-200 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Valores actuales */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="glass-card p-3.5 rounded-xl border border-slate-800">
          <p className="text-[10px] font-bold uppercase text-emerald-400">Dinero Libre</p>
          <p className="text-lg font-mono font-black text-white">{formatCurrency(summary.freeMoney)}</p>
        </div>
        <div className="glass-card p-3.5 rounded-xl border border-slate-800">
          <p className="text-[10px] font-bold uppercase text-slate-300">Cuentas Débito</p>
          <p className="text-lg font-mono font-black text-white">{formatCurrency(totalDebit)}</p>
        </div>
        <div className="glass-card p-3.5 rounded-xl border border-slate-800">
          <p className="text-[10px] font-bold uppercase text-rose-400">Tarjetas Crédito</p>
          <p className="text-lg font-mono font-black text-rose-300">-{formatCurrency(summary.creditDebt)}</p>
        </div>
        <div className="glass-card p-3.5 rounded-xl border border-slate-800">
          <p className="text-[10px] font-bold uppercase text-cyan-400">Efectivo</p>
          <p className="text-lg font-mono font-black text-white">{formatCurrency(totalCash)}</p>
        </div>
        <div className="glass-card p-3.5 rounded-xl border border-slate-800">
          <p className="text-[10px] font-bold uppercase text-amber-400">Por Cobrar Tickets</p>
          <p className="text-lg font-mono font-black text-white">{formatCurrency(summary.pendingReceivable)}</p>
        </div>
      </div>

      {/* Evolución del dinero libre */}
      <Card title="Evolución del Dinero Libre" subtitle={`${globalHistory.length} snapshot(s) GLOBAL`}>
        {globalHistory.length < 2 ? (
          <p className="text-xs text-slate-400 py-8 text-center font-medium">
            Se necesitan al menos 2 snapshots GLOBAL para graficar la evolución.
          </p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={globalHistory} margin={{ top: 10, right: 15, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis dataKey="label" stroke="#64748b" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis
                  stroke="#64748b"
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  tickFormatter={(v) => `$${Number(v).toLocaleString('es-MX')}`}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const d = payload[0].payload as { fullDate: string; amount: number };
                    return (
                      <div className="bg-[#0f172a] border border-slate-700/80 rounded-xl p-3 shadow-2xl text-xs space-y-1">
                        <p className="font-bold text-slate-300">{d.fullDate}</p>
                        <p className={`font-mono font-black ${d.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {formatCurrency(d.amount)}
                        </p>
                      </div>
                    );
                  }}
                />
                <Line type="monotone" dataKey="amount" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3, fill: '#10b981' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* Filtros */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-800 text-xs font-bold">
        <Filter className="w-4 h-4 text-emerald-400 flex-shrink-0 mr-1" />
        {[{ id: 'ALL' as FilterId, label: 'Todos', icon: <Layers className="w-3.5 h-3.5" /> }, ...SNAPSHOT_TYPES].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveFilter(tab.id)}
            className={`px-3 py-1.5 rounded-xl transition flex-shrink-0 flex items-center gap-1.5 border ${
              activeFilter === tab.id
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tabla */}
      <Card title="Tabla de Registros Históricos" subtitle={`${filteredSnapshots.length} snapshot(s) encontrados`}>
        {filteredSnapshots.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center font-medium">
            No se encontraron snapshots en esta categoría. Presiona "Capturar Snapshot" para guardar un nuevo registro.
          </p>
        ) : (
          <>
          {/* Vista de lista (móvil y tablet) */}
          <ul className="lg:hidden -mx-1 divide-y divide-slate-800/60">
            {filteredSnapshots.map((snap) => {
              const meta = typeMeta(snap.snapshotType);
              const amount = toNumber(snap.snapshotAmount);
              return (
                <li key={snap.id} className="py-3 px-1 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-black text-white text-xs truncate">
                        {snap.accountName || 'Resumen Global'}
                      </span>
                      {snap.accountDeleted && (
                        <span title="La cuenta fue eliminada; el histórico se conserva" className="text-slate-500 shrink-0">
                          <Archive className="w-3.5 h-3.5" />
                        </span>
                      )}
                      {snap.autoGenerated && (
                        <span title="Generado automáticamente" className="text-cyan-400 shrink-0">
                          <Bot className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 border rounded-full font-bold text-[9px] uppercase ${meta.badge}`}>
                        {meta.icon}
                        {meta.label}
                      </span>
                      <span className="text-[10px] font-mono font-semibold text-slate-400">
                        {new Date(snap.snapshotDate).toLocaleString('es-MX', {
                          day: '2-digit',
                          month: 'short',
                          year: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    {snap.notes && <p className="text-[10px] text-slate-500 mt-1 truncate">{snap.notes}</p>}
                  </div>
                  <span
                    className={`font-mono font-bold text-[13px] whitespace-nowrap ${
                      snap.snapshotType === 'CREDIT_CARD' || amount < 0
                        ? 'text-rose-400'
                        : snap.snapshotType === 'REWARDS'
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    {formatSnapshotAmount(snap)}
                  </span>
                  <button
                    onClick={() => handleDelete(snap)}
                    disabled={deleteSnapshotMutation.isPending}
                    title="Eliminar snapshot"
                    aria-label="Eliminar snapshot"
                    className="w-9 h-9 shrink-0 -mr-1 flex items-center justify-center text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-800 text-emerald-400 uppercase text-[10px] font-bold tracking-wider">
                  <th className="py-3 px-4">Fecha y Hora</th>
                  <th className="py-3 px-4">Categoría</th>
                  <th className="py-3 px-4">Nombre / Origen</th>
                  <th className="py-3 px-4">Frecuencia</th>
                  <th className="py-3 px-4">Notas / Desglose</th>
                  <th className="py-3 px-4 text-right">Monto Capturado</th>
                  <th className="py-3 px-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredSnapshots.map((snap) => {
                  const meta = typeMeta(snap.snapshotType);
                  const amount = toNumber(snap.snapshotAmount);
                  return (
                    <tr key={snap.id} className="hover:bg-slate-800/40 transition">
                      <td className="py-3.5 px-4 font-mono text-slate-300 font-semibold whitespace-nowrap">
                        {new Date(snap.snapshotDate).toLocaleString('es-MX', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 border rounded-full font-bold text-[9px] uppercase ${meta.badge}`}>
                          {meta.icon}
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-black text-white">
                        <span className="flex items-center gap-1.5">
                          {snap.accountName || 'Resumen Global'}
                          {snap.accountDeleted && (
                            <span title="La cuenta fue eliminada; el histórico se conserva" className="text-slate-500">
                              <Archive className="w-3.5 h-3.5" />
                            </span>
                          )}
                          {snap.autoGenerated && (
                            <span title="Generado automáticamente" className="text-cyan-400">
                              <Bot className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="text-[9px] font-bold px-2 py-0.5 bg-slate-900 border border-slate-800 text-slate-300 rounded-full uppercase">
                          {FREQUENCY_LABEL[snap.frequency || 'FIFTEEN_DAYS'] ?? snap.frequency}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-400 max-w-xs truncate" title={snap.notes || ''}>
                        {snap.notes || '-'}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono font-bold text-sm ${
                          snap.snapshotType === 'CREDIT_CARD' || amount < 0
                            ? 'text-rose-400'
                            : snap.snapshotType === 'REWARDS'
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                        }`}
                      >
                        {formatSnapshotAmount(snap)}
                      </td>
                      <td className="py-3.5 px-2 text-right">
                        <button
                          onClick={() => handleDelete(snap)}
                          disabled={deleteSnapshotMutation.isPending}
                          title="Eliminar snapshot"
                          className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </Card>

      {/* Modal de Captura */}
      {showModal && (
        <div className="fixed inset-0 z-[99999] bg-[#0b0f19]/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0f172a] border border-slate-800 rounded-3xl p-6 shadow-2xl max-w-md w-full">
            <div className="flex items-start justify-between mb-2">
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <Camera className="w-5 h-5 text-emerald-400" />
                <span>Registrar Snapshot</span>
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 mb-4 font-medium">
              Escoge el tipo de snapshot que deseas tomar para tus estadísticas históricas.
            </p>

            {errorMsg && (
              <div className="mb-4 p-3 bg-rose-950/80 border border-rose-500/40 rounded-xl text-rose-200 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-emerald-400 mb-1.5">Tipo de Snapshot *</label>
                <div className="grid grid-cols-3 gap-2">
                  {SNAPSHOT_TYPES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleChangeType(t.id)}
                      className={`px-2 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 transition ${
                        snapshotType === t.id
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      {t.icon}
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {isAccountType && (
                <div>
                  <label className="block text-xs font-bold uppercase text-emerald-400 mb-1.5">Cuenta Específica *</label>
                  {eligibleAccounts.length === 0 ? (
                    <p className="text-xs text-amber-300 font-medium">No tienes cuentas de este tipo.</p>
                  ) : (
                    <select
                      value={selectedAccountId}
                      onChange={(e) => setSelectedAccountId(e.target.value)}
                      className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold"
                    >
                      {eligibleAccounts.map((a) => (
                        <option key={a.id} value={a.id} className="bg-[#0f172a] text-white">
                          {a.name} - Saldo: {formatAccountBalance(a)}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase text-emerald-400 mb-1.5">Frecuencia *</label>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as SnapshotFrequency)}
                  className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold"
                >
                  <option value="FIFTEEN_DAYS" className="bg-[#0f172a] text-white">Quincenal (Cada 15 días)</option>
                  <option value="MONTHLY" className="bg-[#0f172a] text-white">Mensual (Cada 30 días)</option>
                </select>
              </div>

              {previewAmount !== null && (
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Monto a capturar</span>
                  <span className="font-mono font-black text-emerald-400">{previewAmount}</span>
                </div>
              )}

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-slate-400 text-xs font-bold hover:text-white rounded-xl transition"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleCreateSnapshot}
                  disabled={isSaving || (isAccountType && eligibleAccounts.length === 0)}
                  className="px-4 py-2 btn-emerald rounded-xl text-xs font-bold transition disabled:opacity-50"
                >
                  {isSaving ? 'Guardando...' : 'Confirmar Snapshot'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
