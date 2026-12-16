import { useState } from 'react';
import { Wallet, TrendingUp, Users, Plus, ArrowRight, AlertCircle, Camera, CheckCircle2, AlertTriangle, Calendar, CreditCard, Banknote, FileText, ArrowLeftRight, ArrowDownLeft, ArrowUpRight, Clock, Settings2, Gift, HandCoins } from 'lucide-react';
import { Card } from '../common/Card';
import { LoadingSpinner } from '../common/Feedback';
import { useAccounts, useAllSnapshots, useCreateGlobalSnapshot } from '../../hooks/useAccounts';
import { useDebtors, useDebtTickets } from '../../hooks/useDebts';
import { useTransactions } from '../../hooks/useTransactions';
import { usePortfolioSummary } from '../../hooks/useInvestments';
import { estimateRewardsValue, formatCurrency, formatDate, formatPoints, getCreditCardDueInfo, isPointsAccount } from '../../utils/formatters';
import { computeFinancialSummary, getGlobalSnapshots, toNumber } from '../../utils/financeCalc';
import { Link } from 'react-router-dom';
import { TransactionModal } from './TransactionModal';
import { InstallmentDueSummary, InstallmentPlansPanel } from './InstallmentPlansPanel';
import { Account } from '../../types';

export const Dashboard = () => {
  const { data: accounts = [], isLoading: accountsLoading, error: accountsError } = useAccounts();
  const { data: debtors = [], isLoading: debtorsLoading } = useDebtors();
  const { data: tickets = [], isLoading: ticketsLoading } = useDebtTickets();
  const { data: snapshots = [], isLoading: snapshotsLoading } = useAllSnapshots();
  const { data: transactions = [] } = useTransactions();
  const { data: portfolioSummary } = usePortfolioSummary();

  const createGlobalSnapshotMutation = useCreateGlobalSnapshot();
  const [showSnapshotModal, setShowSnapshotModal] = useState(false);
  const [selectedFrequency, setSelectedFrequency] = useState<'MONTHLY' | 'FIFTEEN_DAYS'>('FIFTEEN_DAYS');
  const [snapshotFeedback, setSnapshotFeedback] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [payingCreditCardId, setPayingCreditCardId] = useState<string | number | null>(null);
  const [plansAccount, setPlansAccount] = useState<Account | null>(null);

  if (accountsLoading || debtorsLoading || ticketsLoading || snapshotsLoading) {
    return <LoadingSpinner text="Cargando Inteligencia Financiera..." />;
  }

  if (accountsError) {
    return (
      <div className="p-8 text-center glass-card border border-rose-500/40 bg-rose-950/20 rounded-2xl">
        <AlertCircle className="w-10 h-10 text-rose-400 mx-auto mb-2" />
        <h3 className="text-lg font-black text-white">Error al cargar datos</h3>
        <p className="text-xs text-rose-300 mt-1 font-medium">Verifica la conexión con el servidor backend (http://localhost:8085).</p>
      </div>
    );
  }

  // 1-3, 5. Liquidez, crédito, por cobrar y dinero libre (reglas centralizadas en utils/financeCalc.ts)
  const summary = computeFinancialSummary(accounts, tickets);
  const {
    liquidityAccounts,
    creditAccounts,
    pendingTickets,
    liquidity: totalLiquidityDebit,
    setAsideLiquidity: totalSetAsideLiquidity,
    creditDebt: creditDebtTotal,
    pendingReceivable: totalPendingReceivable,
    freeMoney: dineroLibre,
  } = summary;

  // Recompensas: se muestran aparte y nunca suman al dinero libre
  const rewardsAccounts = summary.rewardsAccounts;
  const rewardsPointsTotal = rewardsAccounts
    .filter((a) => isPointsAccount(a))
    .reduce((acc, a) => acc + parseFloat(String(a.currentBalance || 0)), 0);
  const rewardsEstimatedValue = rewardsAccounts.reduce((acc, a) => acc + (estimateRewardsValue(a) ?? 0), 0);

  // Ordenar préstamos (tickets pendientes) por fecha de creación del ticket (más reciente primero)
  const sortedPendingTickets = [...pendingTickets].sort((a, b) => {
    const timeA = new Date(a.createdAt || a.issueDate || 0).getTime();
    const timeB = new Date(b.createdAt || b.issueDate || 0).getTime();
    if (timeA !== timeB) {
      return timeB - timeA;
    }
    return Number(b.id) - Number(a.id);
  });

  // 4. INVERSIONES (Valor de portafolio consolidado: líquido + activos valorizados)
  const investmentAccounts = summary.investmentAccounts;
  const totalInvestmentBalance = portfolioSummary?.totalPortfolioValueMxn !== undefined
    ? Number(portfolioSummary.totalPortfolioValueMxn)
    : investmentAccounts.reduce((sum, a) => sum + parseFloat(String(a.currentBalance || 0)), 0);

  // 6. SNAPSHOT ANALYSIS & SEMÁFORO LOGIC
  // Solo se comparan snapshots GLOBAL (dinero libre); los de cuentas individuales no son comparables
  const sortedSnapshots = getGlobalSnapshots(snapshots);

  const lastSnapshot = sortedSnapshots.length > 0 ? sortedSnapshots[0] : null;
  const previousSnapshotAmount = lastSnapshot ? parseFloat(String(lastSnapshot.snapshotAmount || 0)) : null;

  const last3Snapshots = sortedSnapshots.slice(0, 3);
  const avgLast3Snapshots = last3Snapshots.length > 0
    ? last3Snapshots.reduce((acc: number, s: any) => acc + parseFloat(String(s.snapshotAmount || 0)), 0) / last3Snapshots.length
    : null;

  let statusColor: 'green' | 'orange' | 'red' = 'green';
  let statusMessage = 'Liquidez libre óptima';

  if (dineroLibre < 0 || (avgLast3Snapshots !== null && avgLast3Snapshots > dineroLibre * 1.15)) {
    statusColor = 'red';
    statusMessage = 'Alerta de Gasto Elevado: Tu dinero libre disponible disminuyó respecto al promedio de tus últimos 3 snapshots.';
  } else if (previousSnapshotAmount !== null && dineroLibre < previousSnapshotAmount) {
    statusColor = 'orange';
    statusMessage = 'Menor dinero libre disponible respecto al snapshot previo';
  } else {
    statusColor = 'green';
    statusMessage = 'Mayor disponibilidad de dinero libre que en el periodo anterior';
  }

  const getTimeAgo = (dateStr?: string) => {
    if (!dateStr) return 'Sin snapshots registrados';
    const now = new Date();
    const snapDate = new Date(dateStr);
    const diffHours = Math.floor((now.getTime() - snapDate.getTime()) / (1000 * 60 * 60));
    if (diffHours < 24) return `Hace ${diffHours} hora(s)`;
    const diffDays = Math.floor(diffHours / 24);
    return `Hace ${diffDays} día(s)`;
  };

  const handleCaptureSnapshot = async () => {
    setModalError(null);
    try {
      await createGlobalSnapshotMutation.mutateAsync({
        snapshotType: 'GLOBAL',
        frequency: selectedFrequency,
      });
      setSnapshotFeedback(`¡Snapshot Global de Dinero Libre (${formatCurrency(dineroLibre)}) guardado correctamente!`);
      setTimeout(() => setSnapshotFeedback(null), 3500);
      setShowSnapshotModal(false);
    } catch (e: any) {
      console.error(e);
      setModalError(e.response?.data?.message || e.message || 'Error al capturar snapshot.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Encabezado Principal */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Dashboard Financiero</h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5 font-medium">Control de Dinero Libre, Liquidez Total y Deudas en Tarjeta</p>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center sm:gap-3">
          <Link
            to="/movimientos"
            className="px-2 sm:px-4 py-2.5 min-h-[44px] bg-slate-900/90 border border-slate-800 hover:border-emerald-500/40 text-slate-200 hover:text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm"
          >
            <ArrowLeftRight className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>Movimientos</span>
          </Link>
          <button
            onClick={() => setShowSnapshotModal(true)}
            className="px-2 sm:px-4 py-2.5 min-h-[44px] bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 sm:gap-2"
          >
            <Camera className="w-4 h-4 shrink-0 text-emerald-400" />
            <span className="sm:hidden">Snapshot</span>
            <span className="hidden sm:inline">Capturar Snapshot Global</span>
          </button>
          <Link
            to="/accounts?type=DEBIT"
            className="px-2 sm:px-4 py-2.5 min-h-[44px] btn-emerald text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4 shrink-0 stroke-[3]" />
            <span className="sm:hidden">Cuentas</span>
            <span className="hidden sm:inline">Gestionar Cuentas</span>
          </Link>
        </div>
      </div>

      {snapshotFeedback && (
        <div className="p-4 bg-emerald-950/80 border border-emerald-500/30 rounded-xl text-emerald-200 text-xs font-bold flex items-center gap-2 shadow-lg">
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          <span>{snapshotFeedback}</span>
        </div>
      )}

      {/* 🚀 TARJETA PRINCIPAL GRANDE: DINERO LIBRE */}
      <div
        className={`glass-card rounded-2xl p-6 sm:p-8 border relative overflow-hidden transition-all duration-300 ${
          statusColor === 'red'
            ? 'border-rose-500/50 bg-rose-950/20'
            : statusColor === 'orange'
            ? 'border-amber-500/40 bg-amber-950/10'
            : 'border-emerald-500/30'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span
                className={`w-3.5 h-3.5 rounded-full inline-block animate-pulse ${
                  statusColor === 'red'
                    ? 'bg-rose-500'
                    : statusColor === 'orange'
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
                }`}
              />
              <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                Dinero Libre Disponible
              </span>
              <span className="text-[10px] px-2.5 py-0.5 bg-slate-900 border border-slate-800 rounded-full text-slate-300 font-bold">
                Post-Deudas Crédito
              </span>
            </div>

            <h2 className="text-4xl sm:text-5xl font-black text-white tracking-tight">
              {formatCurrency(dineroLibre)}
            </h2>

            <p className="text-xs font-semibold text-slate-300 max-w-xl">
              Es el dinero disponible libre calculado sumando tu liquidez disponible en Débito y Efectivo ({formatCurrency(totalLiquidityDebit)}), excluyendo fondos apartados ({formatCurrency(totalSetAsideLiquidity)}), más lo pendiente por cobrar ({formatCurrency(totalPendingReceivable)}), menos tus deudas en Tarjetas de Crédito ({formatCurrency(creditDebtTotal)}).
            </p>

            <div
              className={`p-3.5 rounded-xl border flex items-center gap-3 backdrop-blur-md mt-3 ${
                statusColor === 'red'
                  ? 'bg-rose-500/15 text-rose-200 border-rose-500/30'
                  : statusColor === 'orange'
                  ? 'bg-amber-500/15 text-amber-200 border-amber-500/30'
                  : 'bg-emerald-500/15 text-emerald-200 border-emerald-500/30'
              }`}
            >
              {statusColor === 'red' ? (
                <AlertTriangle className="w-5 h-5 text-rose-400 flex-shrink-0" />
              ) : statusColor === 'orange' ? (
                <AlertCircle className="w-5 h-5 text-amber-400 flex-shrink-0" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
              )}
              <span className="text-xs font-bold">{statusMessage}</span>
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-3 min-w-[280px]">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="w-4 h-4" />
                <span>Último Snapshot</span>
              </span>
              <span className="text-[10px] font-bold text-slate-400">
                {lastSnapshot ? getTimeAgo(lastSnapshot.snapshotDate) : 'No registrado'}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-medium">Snapshot Previo:</span>
                <span className="font-mono font-bold text-white">
                  {previousSnapshotAmount !== null ? formatCurrency(previousSnapshotAmount) : 'N/A'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-medium">Promedio Últimos 3:</span>
                <span className="font-mono font-bold text-cyan-300">
                  {avgLast3Snapshots !== null ? formatCurrency(avgLast3Snapshots) : 'N/A'}
                </span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-slate-800">
                <span className="text-slate-400 font-medium">Variación Disponibilidad:</span>
                <span
                  className={`font-black ${
                    previousSnapshotAmount === null
                      ? 'text-slate-400'
                      : dineroLibre >= previousSnapshotAmount
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }`}
                >
                  {previousSnapshotAmount !== null
                    ? `${dineroLibre >= previousSnapshotAmount ? '+' : ''}${formatCurrency(dineroLibre - previousSnapshotAmount)}`
                    : 'N/A'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 📊 TARJETAS SECUNDARIAS DESGLOSADAS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-4 sm:p-5 border border-slate-800 flex items-center justify-between">
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-400 truncate">Dinero Total en Liquidez</p>
            <p className="text-xl sm:text-2xl font-black text-white truncate">{formatCurrency(totalLiquidityDebit)}</p>
            <p className="text-[10px] text-slate-400 font-semibold truncate">{liquidityAccounts.length} cuenta(s) disponibles</p>
            <p className="text-[10px] text-amber-300/80 font-semibold truncate">
              Apartado (no incluido): {formatCurrency(totalSetAsideLiquidity)}
            </p>
          </div>
          <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 rounded-xl flex-shrink-0 ml-2">
            <Banknote className="w-6 h-6" />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5 border border-slate-800 flex items-center justify-between">
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-bold uppercase tracking-wider text-rose-400 truncate">Deuda Tarjetas Crédito</p>
            <p className="text-xl sm:text-2xl font-black text-rose-300 truncate">{formatCurrency(creditDebtTotal)}</p>
            <p className="text-[10px] text-rose-400/80 font-semibold truncate">{creditAccounts.length} tarjeta(s) ocupadas</p>
          </div>
          <div className="p-3 bg-rose-500/15 border border-rose-500/30 text-rose-400 rounded-xl flex-shrink-0 ml-2">
            <CreditCard className="w-6 h-6" />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5 border border-slate-800 flex items-center justify-between">
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-bold uppercase tracking-wider text-cyan-400 truncate">Por Cobrar (Tickets)</p>
            <p className="text-xl sm:text-2xl font-black text-white truncate">{formatCurrency(totalPendingReceivable)}</p>
            <p className="text-[10px] text-slate-400 font-semibold truncate">{pendingTickets.length} ticket(s) pendientes</p>
          </div>
          <div className="p-3 bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 rounded-xl flex-shrink-0 ml-2">
            <FileText className="w-6 h-6" />
          </div>
        </div>

        <Link
          to="/inversiones"
          className="glass-card rounded-2xl p-4 sm:p-5 border border-slate-800 flex items-center justify-between hover:border-emerald-500/40 transition group cursor-pointer"
        >
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-400 group-hover:text-emerald-300 flex items-center gap-1 transition truncate">
              <span>Dinero en Inversiones</span>
              <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition flex-shrink-0" />
            </p>
            <p className="text-xl sm:text-2xl font-black text-white truncate">{formatCurrency(totalInvestmentBalance)}</p>
            <p className="text-[10px] text-slate-400 font-semibold truncate">
              {portfolioSummary && portfolioSummary.brokers && portfolioSummary.brokers.length > 0
                ? `${portfolioSummary.brokers.length} broker(s) • Rend: ${portfolioSummary.totalGainLossPercent >= 0 ? '+' : ''}${portfolioSummary.totalGainLossPercent?.toFixed(1)}%`
                : `${investmentAccounts.length} cuenta(s) de inversión`}
            </p>
          </div>
          <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 rounded-xl group-hover:scale-110 transition flex-shrink-0 ml-2">
            <TrendingUp className="w-6 h-6" />
          </div>
        </Link>
      </div>

      {/* FUERA DEL DINERO LIBRE: saldos que se muestran pero no son liquidez */}
      {(rewardsAccounts.length > 0 || summary.installmentTickets.length > 0 || summary.sharedAccounts.length > 0) && (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Fuera del Dinero Libre</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {summary.installmentTickets.length > 0 && (
              <Link
                to="/debtors"
                className="glass-card rounded-2xl p-4 sm:p-5 border border-amber-500/20 flex items-center justify-between hover:border-amber-500/40 transition"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-400 truncate">Por Cobrar a Pagos</p>
                  <p className="text-xl sm:text-2xl font-mono font-black text-white truncate">{formatCurrency(summary.installmentRemaining)}</p>
                  <p className="text-[10px] text-slate-400 font-semibold truncate">
                    Ya pagado {formatCurrency(summary.installmentPaid)} • {summary.installmentTickets.length} ticket(s)
                  </p>
                </div>
                <div className="p-3 bg-amber-500/15 border border-amber-500/30 text-amber-400 rounded-xl flex-shrink-0 ml-2">
                  <HandCoins className="w-6 h-6" />
                </div>
              </Link>
            )}
            {summary.sharedAccounts.length > 0 && (
              <Link
                to="/accounts?type=DEBIT"
                className="glass-card rounded-2xl p-4 sm:p-5 border border-cyan-500/20 hover:border-cyan-500/40 transition space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-cyan-400 truncate">Cuentas Compartidas</p>
                    <p className="text-xl sm:text-2xl font-mono font-black text-white truncate">{formatCurrency(summary.sharedTotal)}</p>
                  </div>
                  <div className="p-3 bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 rounded-xl flex-shrink-0 ml-2">
                    <Users className="w-6 h-6" />
                  </div>
                </div>
                <div className="space-y-1">
                  {summary.sharedAccounts.slice(0, 4).map((a) => (
                    <div key={a.id} className="flex items-center justify-between text-[11px] gap-2">
                      <span className="text-slate-300 font-semibold truncate">
                        {a.name}
                        <span className="text-slate-500 font-medium"> • {(a.members?.length ?? 0)} miembros</span>
                      </span>
                      <span className="font-mono font-bold text-slate-200 flex-shrink-0">{formatCurrency(toNumber(a.currentBalance), a.currency)}</span>
                    </div>
                  ))}
                </div>
              </Link>
            )}
            {rewardsAccounts.length > 0 && (
            <Link
              to="/accounts?type=DEBIT"
              className="glass-card rounded-2xl p-4 sm:p-5 border border-amber-500/20 flex items-center justify-between hover:border-amber-500/40 transition"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-400 truncate">Recompensas (no líquido)</p>
                <p className="text-xl sm:text-2xl font-mono font-black text-white truncate">
                  {rewardsEstimatedValue > 0 ? formatCurrency(rewardsEstimatedValue) : formatPoints(rewardsPointsTotal)}
                </p>
                <p className="text-[10px] text-slate-400 font-semibold truncate">
                  {rewardsAccounts.length} tarjeta(s)
                  {rewardsPointsTotal > 0 ? ` • ${formatPoints(rewardsPointsTotal)}` : ''}
                  {rewardsEstimatedValue > 0 ? ' • valor estimado' : ''}
                </p>
              </div>
              <div className="p-3 bg-amber-500/15 border border-amber-500/30 text-amber-400 rounded-xl flex-shrink-0 ml-2">
                <Gift className="w-6 h-6" />
              </div>
            </Link>
            )}
          </div>
        </div>
      )}

      {/* FECHAS LÍMITE DE PAGO Y CONTROL DE TARJETAS DE CRÉDITO */}
      <Card
        title="Fechas Límite de Pago — Tarjetas de Crédito"
        subtitle={
          creditAccounts.length > 0
            ? `${creditAccounts.length} tarjeta(s) registrada(s) • Deuda acumulada: ${formatCurrency(creditDebtTotal)}`
            : 'Control de vencimientos y liberación de línea de crédito'
        }
        headerAction={
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              Rojo: &le; 3 días
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              Amarillo: 4 a 6 días
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              Verde: &gt; 6 días
            </span>
          </div>
        }
      >
        {creditAccounts.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <CreditCard className="w-8 h-8 text-slate-600 mx-auto" />
            <p className="text-xs text-slate-400 font-medium">
              No tienes tarjetas de crédito registradas actualmente.
            </p>
            <Link
              to="/accounts?type=CREDIT"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:text-emerald-300"
            >
              <span>Registrar tarjeta de crédito</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[...creditAccounts]
              .sort((a, b) => {
                const infoA = getCreditCardDueInfo(a.paymentDueDay, a.currentBalance);
                const infoB = getCreditCardDueInfo(b.paymentDueDay, b.currentBalance);
                if (infoA && infoB) return infoA.daysRemaining - infoB.daysRemaining;
                if (infoA) return -1;
                if (infoB) return 1;
                return 0;
              })
              .map((card) => {
                const usedDebt =
                  card.usedCredit !== undefined
                    ? parseFloat(String(card.usedCredit || 0))
                    : parseFloat(String(card.currentBalance || 0));
                const creditLimit = card.creditLimit ? parseFloat(String(card.creditLimit)) : 0;
                const availableCredit = Math.max(0, creditLimit - usedDebt);
                const utilizationPct =
                  creditLimit > 0 ? Math.min(100, Math.max(0, (usedDebt / creditLimit) * 100)) : 0;
                const dueInfo = getCreditCardDueInfo(card.paymentDueDay, usedDebt);

                const borderColors = !dueInfo
                  ? 'border-slate-800 bg-slate-900/75'
                  : dueInfo.urgency === 'red'
                  ? 'border-rose-500/50 bg-rose-950/20'
                  : dueInfo.urgency === 'yellow'
                  ? 'border-amber-500/45 bg-amber-950/15'
                  : 'border-emerald-500/35 bg-emerald-950/10';

                const badgeColors = !dueInfo
                  ? 'bg-slate-800 text-slate-300 border-slate-700'
                  : dueInfo.urgency === 'red'
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                  : dueInfo.urgency === 'yellow'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';

                const dotColor = !dueInfo
                  ? 'bg-slate-400'
                  : dueInfo.urgency === 'red'
                  ? 'bg-rose-500 animate-pulse'
                  : dueInfo.urgency === 'yellow'
                  ? 'bg-amber-400'
                  : 'bg-emerald-400';

                return (
                  <div
                    key={card.id}
                    className={`rounded-2xl p-4 border transition flex flex-col justify-between gap-3 ${borderColors}`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="p-2 rounded-xl bg-slate-900/90 border border-slate-800 text-amber-400 flex-shrink-0">
                            <CreditCard className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-sm font-black text-white truncate">{card.name}</h4>
                            <p className="text-[11px] text-slate-400 font-semibold">
                              {card.cutOffDay
                                ? `Corte: día ${card.cutOffDay} • `
                                : ''}
                              {card.paymentDueDay
                                ? `Límite: día ${card.paymentDueDay}`
                                : 'Sin fecha límite configurada'}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold border flex-shrink-0 ${badgeColors}`}
                        >
                          <span className={`w-2 h-2 rounded-full ${dotColor}`} />
                          {dueInfo ? dueInfo.countdownText : 'Configurar fecha'}
                        </span>
                      </div>

                      {/* Detalle de Fecha Límite */}
                      {dueInfo ? (
                        <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-semibold flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            <span>Próximo pago límite:</span>
                          </span>
                          <span className="font-mono font-extrabold text-white">
                            {dueInfo.nextDueDate}
                          </span>
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 font-medium">
                            Asigna el día límite de pago en Cuentas
                          </span>
                          <Link
                            to="/accounts?type=CREDIT"
                            className="text-amber-400 hover:text-amber-300 font-extrabold inline-flex items-center gap-1"
                          >
                            <Settings2 className="w-3.5 h-3.5" />
                            <span>Configurar</span>
                          </Link>
                        </div>
                      )}

                      {/* Deuda vs Disponible */}
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="p-2.5 rounded-xl bg-slate-950/50 border border-slate-800/70">
                          <p className="text-[10px] uppercase font-bold text-slate-400">
                            Deuda Actual
                          </p>
                          <p
                            className={`font-mono font-black text-sm mt-0.5 ${
                              usedDebt > 0 ? 'text-rose-400' : 'text-emerald-400'
                            }`}
                          >
                            {formatCurrency(usedDebt, card.currency)}
                          </p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-950/50 border border-slate-800/70">
                          <p className="text-[10px] uppercase font-bold text-slate-400">
                            Crédito Disponible
                          </p>
                          <p className="font-mono font-black text-sm text-emerald-400 mt-0.5">
                            {creditLimit > 0
                              ? formatCurrency(availableCredit, card.currency)
                              : 'Sin límite'}
                          </p>
                        </div>
                      </div>

                      {creditLimit > 0 && (
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px] font-bold text-slate-400">
                            <span>Uso de línea ({utilizationPct.toFixed(0)}%)</span>
                            <span className="font-mono">
                              Límite: {formatCurrency(creditLimit, card.currency)}
                            </span>
                          </div>
                          <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden border border-slate-800">
                            <div
                              className={`h-full rounded-full transition-all ${
                                utilizationPct > 75
                                  ? 'bg-rose-500'
                                  : utilizationPct > 40
                                  ? 'bg-amber-400'
                                  : 'bg-emerald-400'
                              }`}
                              style={{ width: `${utilizationPct}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <InstallmentDueSummary account={card} onOpen={() => setPlansAccount(card)} />
                    </div>

                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      {usedDebt <= 0 ? (
                        <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Al corriente (Sin deuda)</span>
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-400">
                          Libera crédito al abonar
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => setPayingCreditCardId(card.id)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-extrabold transition flex items-center gap-1.5"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Pagar Tarjeta</span>
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </Card>

      <InstallmentPlansPanel account={plansAccount} onClose={() => setPlansAccount(null)} />

      {/* Tablas Principales */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Cuentas Bancarias" subtitle={`${accounts.length} registrada(s)`}>
          {accounts.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center font-medium">No hay cuentas bancarias asociadas.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-800 text-emerald-400 uppercase text-[10px] font-bold tracking-wider">
                    <th className="py-2.5 px-3">Nombre</th>
                    <th className="py-2.5 px-3">Tipo</th>
                    <th className="py-2.5 px-3 text-right">Saldo / Deuda</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {accounts.slice(0, 6).map((account) => {
                    const isCredit = account.type === 'CREDIT' || String(account.type) === 'CREDIT_CARD';
                    const bal = parseFloat(String(account.currentBalance || 0));

                    return (
                      <tr key={account.id} className="hover:bg-slate-800/40 transition">
                        <td className="py-3 px-3 font-extrabold text-white">{account.name}</td>
                        <td className="py-3 px-3">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase border ${isCredit ? 'bg-rose-500/15 text-rose-300 border-rose-500/30' : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'}`}>
                            {account.type}
                          </span>
                        </td>
                        <td className={`py-3 px-3 text-right font-mono font-black ${isCredit ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {isCredit ? `-${formatCurrency(bal)}` : formatCurrency(bal)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="mt-4 pt-3 border-t border-slate-800 flex justify-end">
                <Link to="/accounts?type=DEBIT" className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1.5 transition">
                  <span>Ver todas las cuentas</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}
        </Card>

        <Card title="Préstamos y Tickets Pendientes" subtitle={`${sortedPendingTickets.length} por cobrar`}>
          {sortedPendingTickets.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <FileText className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-xs text-slate-400 font-medium">No hay préstamos o tickets pendientes por cobrar.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {sortedPendingTickets.map((ticket) => {
                const debtor = debtors.find((d) => String(d.id) === String(ticket.debtorId));
                const debtorName = ticket.debtorName || debtor?.name || `Deudor #${ticket.debtorId}`;
                const ticketDate = ticket.createdAt || ticket.issueDate;

                return (
                  <div key={ticket.id} className="p-3.5 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-between shadow-sm hover:border-slate-700 transition">
                    <div>
                      <p className="text-xs font-bold text-white">{ticket.description || 'Sin descripción'}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] text-emerald-400 font-semibold">{debtorName}</span>
                        {ticketDate && (
                          <span className="text-[10px] text-slate-500 font-medium">• {formatDate(ticketDate)}</span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-mono font-black text-white">{formatCurrency(Number(ticket.totalAmount) || 0)}</p>
                      <span className="text-[9px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider inline-block mt-0.5 border bg-emerald-500/15 text-emerald-300 border-emerald-500/30">
                        Pendiente
                      </span>
                    </div>
                  </div>
                );
              })}
              <div className="pt-2 flex justify-end">
                <Link to="/debtors" className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1.5 transition">
                  <span>Ver todos los tickets y deudores</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* 💳 TARJETA DE ÚLTIMOS MOVIMIENTOS REGISTRADOS */}
      <Card
        title="Últimos Movimientos Registrados"
        subtitle={`${transactions.length} en total (Gastos, Ingresos y Transferencias)`}
      >
        {transactions.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <p className="text-xs text-slate-400 font-medium">No has registrado ningún gasto o ingreso aún.</p>
            <Link
              to="/movimientos"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:text-emerald-300"
            >
              <span>Registrar mi primer movimiento</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {transactions.slice(0, 4).map((tx) => {
                const isExpense = tx.type === 'EXPENSE';
                const isIncome = tx.type === 'INCOME';
                const amountNum = Number(tx.amount) || 0;

                return (
                  <div
                    key={tx.id}
                    className="p-3 bg-slate-900/90 border border-slate-800 rounded-xl flex items-center justify-between gap-3 hover:border-slate-700 transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`p-2 rounded-xl shrink-0 ${
                          isExpense
                            ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                            : isIncome
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30'
                        }`}
                      >
                        {isExpense && <ArrowDownLeft className="w-4 h-4" />}
                        {isIncome && <ArrowUpRight className="w-4 h-4" />}
                        {!isExpense && !isIncome && <ArrowLeftRight className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white leading-tight truncate">
                          {tx.description || (isExpense ? 'Gasto' : isIncome ? 'Ingreso' : 'Transferencia')}
                        </p>
                        <p className="mt-0.5 text-[10px] text-slate-400 truncate">
                          <span className="font-semibold text-slate-300">{tx.accountName}</span>
                          {tx.category && <span className="text-emerald-400"> • {tx.category}</span>}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`font-mono font-black text-xs whitespace-nowrap ${
                          isExpense ? 'text-rose-400' : isIncome ? 'text-emerald-400' : 'text-cyan-400'
                        }`}
                      >
                        {isExpense ? `-${formatCurrency(amountNum)}` : isIncome ? `+${formatCurrency(amountNum)}` : formatCurrency(amountNum)}
                      </span>
                      <p className="text-[9px] text-slate-500 mt-0.5">
                        {tx.transactionDate ? formatDate(tx.transactionDate) : ''}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="pt-2 border-t border-slate-800 flex justify-end">
              <Link
                to="/movimientos"
                className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1.5 transition"
              >
                <span>Ver todos los movimientos y registrar nuevo</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}
      </Card>

      {/* MODAL: CAPTURAR SNAPSHOT GLOBAL */}
      {showSnapshotModal && (
        <div className="fixed inset-0 bg-[#0b0f19]/80 backdrop-blur-xl z-50 flex items-center justify-center p-4">
          <div className="glass-card bg-[#0f172a]/95 rounded-2xl border border-emerald-500/30 w-full max-w-md p-6 shadow-2xl backdrop-blur-3xl">
            <h3 className="text-lg font-black text-white mb-2 flex items-center gap-2">
              <Camera className="w-5 h-5 text-emerald-400" />
              <span>Capturar Snapshot Global</span>
            </h3>
            <p className="text-xs text-slate-300 mb-4 font-medium">
              Guarda el estado global de tu momento financiero (Dinero Libre) para alimentar el semáforo y gráficas.
            </p>

            {modalError && (
              <div className="mb-4 p-3 bg-rose-950/80 border border-rose-500/40 rounded-xl text-rose-200 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-emerald-400 mb-1.5">Frecuencia del Snapshot *</label>
                <select
                  value={selectedFrequency}
                  onChange={(e) => setSelectedFrequency(e.target.value as any)}
                  className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#0f172a] text-white font-semibold"
                >
                  <option value="FIFTEEN_DAYS" className="bg-[#0f172a] text-white">Quincenal (Cada 15 días)</option>
                  <option value="MONTHLY" className="bg-[#0f172a] text-white">Mensual (Cada 30 días)</option>
                </select>
              </div>

              <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl text-xs space-y-1">
                <p className="font-bold text-emerald-400">Resumen a Registrar:</p>
                <p className="text-slate-300 font-medium">• Dinero Libre: <span className="font-bold text-white">{formatCurrency(dineroLibre)}</span></p>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowSnapshotModal(false)}
                  className="px-4 py-2 text-slate-400 text-xs font-bold hover:text-white rounded-xl transition"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleCaptureSnapshot}
                  disabled={createGlobalSnapshotMutation.isPending}
                  className="px-4 py-2 btn-emerald rounded-xl text-xs font-bold transition flex items-center gap-2 disabled:opacity-50"
                >
                  {createGlobalSnapshotMutation.isPending ? 'Guardando...' : 'Confirmar y Guardar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* MODAL: PAGAR TARJETA DE CRÉDITO */}
      <TransactionModal
        isOpen={payingCreditCardId !== null}
        initialType="TRANSFER"
        initialCreditCardId={payingCreditCardId}
        onClose={() => setPayingCreditCardId(null)}
        onSuccess={(msg) => {
          setPayingCreditCardId(null);
          setSnapshotFeedback(msg);
          setTimeout(() => setSnapshotFeedback(null), 4000);
        }}
      />
    </div>
  );
};
