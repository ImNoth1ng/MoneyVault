import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Plus, Trash2, CheckCircle2, AlertCircle, MoreVertical, DollarSign, Settings2, Banknote, CreditCard, Wallet, TrendingUp, Camera, ArrowRight, Clock, Gift, CalendarClock, Users, UserMinus, Share2, Crown, Link2 } from 'lucide-react';
import { ShareAccountModal } from './ShareAccountModal';
import { useRemoveMember } from '../../hooks/useSharing';
import { useAuthStore } from '../../store/authStore';
import { ErrorMessage, LoadingSpinner } from '../common/Feedback';
import { useAccounts, useCreateAccount, useUpdateAccount, useDeleteAccount, useCreateSnapshot, useSetDefaultAccount } from '../../hooks/useAccounts';
import { Account, AccountDefaultType, AccountType } from '../../types';
import { estimateRewardsValue, formatAccountBalance, formatCurrency, getAccountTypeIcon, getCreditCardDueInfo, isPointsAccount } from '../../utils/formatters';
import { AccountModal } from './AccountModal';
import { CashBreakdownModal } from './CashBreakdownModal';
import { TransactionModal } from './TransactionModal';
import { InstallmentDueSummary, InstallmentPlansPanel } from './InstallmentPlansPanel';

export const AccountManagement = () => {
  const [searchParams] = useSearchParams();
  const typeParam = searchParams.get('type');

  const { data: accountsData, isLoading, error } = useAccounts();
  const createMutation = useCreateAccount();
  const updateMutation = useUpdateAccount();
  const deleteMutation = useDeleteAccount();
  const snapshotMutation = useCreateSnapshot();
  const setDefaultMutation = useSetDefaultAccount();

  const [activeTab, setActiveTab] = useState<'DEBIT' | 'CREDIT' | 'CASH' | 'INVESTMENT' | 'REWARDS' | 'SHARED'>('DEBIT');
  const [sharingAccount, setSharingAccount] = useState<Account | null>(null);
  const removeMemberMutation = useRemoveMember();
  const currentUserId = useAuthStore((s) => s.user?.id);
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showCashModal, setShowCashModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit_balance' | 'edit_full'>('create');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [payingCreditCardId, setPayingCreditCardId] = useState<string | number | null>(null);
  const [plansAccount, setPlansAccount] = useState<Account | null>(null);

  useEffect(() => {
    if (typeParam) {
      const upper = typeParam.toUpperCase();
      if (upper === 'CREDIT' || upper === 'DEBIT' || upper === 'CASH' || upper === 'INVESTMENT' || upper === 'REWARDS' || upper === 'SHARED') {
        setActiveTab(upper as any);
      }
    }
  }, [typeParam]);

  const triggerFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const accounts = accountsData || [];

  const handleCreate = () => {
    setModalMode('create');
    setSelectedAccount(null);
    setShowModal(true);
  };

  const handleEditBalance = (account: Account) => {
    setModalMode('edit_balance');
    setSelectedAccount(account);
    setShowModal(true);
  };

  const handleOpenCashBreakdown = (account: Account) => {
    setSelectedAccount(account);
    setShowCashModal(true);
  };

  const handleSaveCashBreakdown = async (payload: {
    currentBalance: number;
    b1000Count: number;
    b500Count: number;
    b200Count: number;
    b100Count: number;
    b50Count: number;
    b20Count: number;
  }) => {
    if (!selectedAccount) return;
    try {
      const fullAccountRequest = {
        name: selectedAccount.name,
        type: selectedAccount.type,
        currency: selectedAccount.currency || 'MXN',
        creditLimit: selectedAccount.creditLimit ? Number(selectedAccount.creditLimit) : undefined,
        ...payload,
      };

      await updateMutation.mutateAsync({
        id: selectedAccount.id,
        account: fullAccountRequest as any,
      });
      triggerFeedback('success', `Saldo de efectivo actualizado a ${formatCurrency(payload.currentBalance)}`);
      setShowCashModal(false);
    } catch (err: any) {
      console.error(err);
      const msg = err.response?.data?.message || 'Error al guardar el desglose de billetes';
      triggerFeedback('error', msg);
    }
  };

  const handleCreateSnapshot = async (account: Account) => {
    try {
      await snapshotMutation.mutateAsync({
        accountId: account.id,
        frequency: 'FIFTEEN_DAYS',
      });
      triggerFeedback('success', `Snapshot de ${account.name} registrado correctamente`);
    } catch (err: any) {
      triggerFeedback('error', 'Error al registrar snapshot de cuenta');
    }
  };

  const handleEditFull = (account: Account) => {
    setModalMode('edit_full');
    setSelectedAccount(account);
    setShowModal(true);
  };

  const handleLeave = async (account: Account) => {
    if (!currentUserId) return;
    if (!confirm(`¿Salir de la cuenta compartida "${account.name}"? Dejarás de verla y no podrás modificar tus movimientos en ella.`)) return;
    try {
      await removeMemberMutation.mutateAsync({ accountId: account.id, userId: currentUserId });
      triggerFeedback('success', `Saliste de "${account.name}"`);
    } catch (err: any) {
      triggerFeedback('error', err?.response?.data?.message || 'No se pudo salir de la cuenta');
    }
  };

  const handleDelete = async (id: string | number) => {
    if (confirm('¿Estás seguro de que deseas eliminar esta cuenta?')) {
      try {
        await deleteMutation.mutateAsync(id);
        triggerFeedback('success', 'Cuenta eliminada exitosamente');
      } catch (err: any) {
        triggerFeedback('error', err?.response?.data?.message || 'Error al eliminar la cuenta');
      }
    }
  };

  const handleSave = async (data: Partial<Account>) => {
    try {
      if (modalMode === 'create') {
        await createMutation.mutateAsync(data as any);
        triggerFeedback('success', 'Cuenta guardada exitosamente');
      } else if (selectedAccount) {
        await updateMutation.mutateAsync({ id: selectedAccount.id, account: data });
        triggerFeedback('success', 'Cuenta actualizada exitosamente');
      }
      setShowModal(false);
    } catch (err: any) {
      triggerFeedback('error', 'Error al guardar los datos de la cuenta');
    }
  };

  const handleToggleDefault = async (account: Account, defaultType: AccountDefaultType) => {
    const isDefault =
      defaultType === 'EXPENSE'
        ? account.defaultExpense
        : defaultType === 'INCOME'
        ? account.defaultIncome
        : defaultType === 'TRANSFER_SOURCE'
        ? account.defaultTransferSource
        : account.defaultTransferDestination;

    try {
      await setDefaultMutation.mutateAsync({
        id: account.id,
        defaultType,
        enabled: !isDefault,
      });
      const action = isDefault ? 'quitada' : 'establecida';
      triggerFeedback('success', `Cuenta predeterminada ${action} para ${getDefaultLabel(defaultType).toLowerCase()}.`);
    } catch (err: any) {
      triggerFeedback(
        'error',
        err.response?.data?.message || 'Error al actualizar la cuenta predeterminada.'
      );
    }
  };

  const getDefaultLabel = (defaultType: AccountDefaultType) => {
    switch (defaultType) {
      case 'EXPENSE':
        return 'Gastos';
      case 'INCOME':
        return 'Ingresos';
      case 'TRANSFER_SOURCE':
        return 'Origen de transferencias';
      case 'TRANSFER_DESTINATION':
        return 'Destino de transferencias';
    }
  };

  if (isLoading) {
    return <LoadingSpinner text="Cargando cuentas..." />;
  }

  if (error) {
    return <ErrorMessage message="No se pudieron cargar las cuentas" />;
  }

  // Las cuentas compartidas viven en su propia pestaña (no suman al dinero libre de nadie)
  const filteredAccounts = accounts.filter((a) => {
    if (activeTab === 'SHARED') return a.shared === true;
    if (a.shared) return false;
    const t = String(a.type || 'DEBIT').toUpperCase();
    if (activeTab === 'CREDIT') return t === 'CREDIT' || t === 'CREDIT_CARD';
    if (activeTab === 'DEBIT') return t === 'DEBIT' || t === 'VALES';
    return t === activeTab;
  });

  const getCategoryTitle = () => {
    switch (activeTab) {
      case 'CREDIT':
        return 'Tarjetas de Crédito';
      case 'CASH':
        return 'Cuentas de Efectivo';
      case 'INVESTMENT':
        return 'Inversiones';
      case 'REWARDS':
        return 'Tarjetas de Recompensas';
      case 'SHARED':
        return 'Cuentas Compartidas';
      default:
        return 'Cuentas de Débito y Vales';
    }
  };

  return (
    <div className="space-y-6">
      {/* Alerta de Feedback */}
      {feedback && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between shadow-lg backdrop-blur-md transition-all ${
            feedback.type === 'success'
              ? 'bg-emerald-950/80 text-emerald-200 border border-emerald-500/30'
              : 'bg-rose-950/80 text-rose-200 border border-rose-500/30'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'success' ? <CheckCircle2 className="w-5 h-5 text-emerald-400" /> : <AlertCircle className="w-5 h-5 text-rose-400" />}
            <span className="text-xs font-bold">{feedback.message}</span>
          </div>
        </div>
      )}

      {/* Encabezado Limpio Sin Menú Redundante */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2.5">
            <span className="p-2 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-emerald-400">
              {activeTab === 'CREDIT' ? <CreditCard className="w-6 h-6" /> : activeTab === 'CASH' ? <Banknote className="w-6 h-6" /> : activeTab === 'INVESTMENT' ? <TrendingUp className="w-6 h-6" /> : activeTab === 'REWARDS' ? <Gift className="w-6 h-6" /> : activeTab === 'SHARED' ? <Users className="w-6 h-6" /> : <Wallet className="w-6 h-6" />}
            </span>
            <span>{getCategoryTitle()}</span>
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-1 font-medium">Gestión de saldos y configuración de {getCategoryTitle().toLowerCase()}</p>
        </div>
        
        {activeTab !== 'SHARED' && (
        <button
          onClick={handleCreate}
          className="btn-emerald px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>Nueva Cuenta</span>
        </button>
        )}
      </div>

      {activeTab === 'SHARED' && (
        <div className="glass-card border border-cyan-500/30 rounded-2xl p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
            <Users className="w-5 h-5" />
          </div>
          <p className="text-[11px] text-slate-300 font-medium leading-relaxed">
            El saldo de las cuentas compartidas <strong className="text-cyan-300">no suma al dinero libre</strong> de ningún miembro. Para compartir una cuenta de débito,
            efectivo, vales o inversión abre su menú y elige <strong className="text-white">Compartir</strong>. Para unirte a una, usa{' '}
            <strong className="text-white inline-flex items-center gap-1"><Link2 className="w-3 h-3" />Unirme con código</strong> en el menú lateral.
          </p>
        </div>
      )}

      {activeTab === 'REWARDS' && (
        <div className="glass-card border border-amber-500/30 rounded-2xl p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
            <Gift className="w-5 h-5" />
          </div>
          <p className="text-[11px] text-slate-300 font-medium leading-relaxed">
            Las recompensas no son liquidez: su saldo no se suma al Dinero Libre. Registra un <strong className="text-emerald-400">ingreso</strong> para acumular y un <strong className="text-rose-400">gasto</strong> para canjear; no admiten transferencias.
          </p>
        </div>
      )}

      {activeTab === 'INVESTMENT' && (
        <div className="glass-card border border-emerald-500/30 bg-emerald-950/20 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400">
              <TrendingUp className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-white">Módulo Avanzado de Inversiones Activo</h4>
              <p className="text-[11px] text-slate-300">
                Trackea tus acciones (NVDA, VOO, etc.), consulta precios en tiempo real y gestiona tu pool de liquidez disponible.
              </p>
            </div>
          </div>
          <Link
            to="/inversiones"
            className="px-3.5 py-2 btn-emerald text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 whitespace-nowrap self-end sm:self-auto shadow-md"
          >
            <span>Ir a Portafolio Bursátil</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Grid de Cuentas Filtradas */}
      {filteredAccounts.length === 0 ? (
        <div className="glass-card border border-slate-800 rounded-2xl p-12 text-center">
          <p className="text-slate-400 text-sm font-medium mb-4">No tienes cuentas registradas en {getCategoryTitle().toLowerCase()}.</p>
          {activeTab !== 'SHARED' && <button onClick={handleCreate} className="btn-emerald px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2">
            <Plus className="w-4 h-4" />
            <span>Crear cuenta en esta categoría</span>
          </button>}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredAccounts.map((account) => (
            <AccountCard
              key={account.id}
              account={account}
              onEditBalance={handleEditBalance}
              onEditFull={handleEditFull}
              onDelete={handleDelete}
              onOpenCashBreakdown={handleOpenCashBreakdown}
              onSnapshot={handleCreateSnapshot}
              onPayCreditCard={(acc) => setPayingCreditCardId(acc.id)}
              onOpenInstallments={setPlansAccount}
              onShare={setSharingAccount}
              onLeave={handleLeave}
              onToggleDefault={handleToggleDefault}
              isSettingDefault={setDefaultMutation.isPending}
            />
          ))}
        </div>
      )}

      <ShareAccountModal
        account={sharingAccount ? accounts.find((a) => String(a.id) === String(sharingAccount.id)) ?? sharingAccount : null}
        onClose={() => setSharingAccount(null)}
      />

      {/* Compras a meses de una tarjeta */}
      <InstallmentPlansPanel account={plansAccount} onClose={() => setPlansAccount(null)} />

      {/* Modal de Pagar Tarjeta de Crédito */}
      <TransactionModal
        isOpen={payingCreditCardId !== null}
        initialType="TRANSFER"
        initialCreditCardId={payingCreditCardId}
        onClose={() => setPayingCreditCardId(null)}
        onSuccess={(msg) => {
          setPayingCreditCardId(null);
          triggerFeedback('success', msg);
        }}
      />

      {/* Modal de crear/editar */}
      {showModal && (
        <AccountModal
          mode={modalMode}
          initialAccountType={(activeTab === 'SHARED' ? 'DEBIT' : activeTab) as AccountType}
          account={selectedAccount}
          onClose={() => setShowModal(false)}
          onSave={handleSave}
          isLoading={createMutation.isPending || updateMutation.isPending}
        />
      )}

      {/* Modal de Desglose de Billetes en Efectivo */}
      {showCashModal && selectedAccount && (
        <CashBreakdownModal
          account={selectedAccount}
          onClose={() => setShowCashModal(false)}
          onSave={handleSaveCashBreakdown}
          isLoading={updateMutation.isPending}
        />
      )}
    </div>
  );
};

interface AccountCardProps {
  account: Account;
  onEditBalance: (account: Account) => void;
  onEditFull: (account: Account) => void;
  onDelete: (id: string | number) => void;
  onOpenCashBreakdown: (account: Account) => void;
  onSnapshot: (account: Account) => void;
  onPayCreditCard: (account: Account) => void;
  onOpenInstallments: (account: Account) => void;
  onShare: (account: Account) => void;
  onLeave: (account: Account) => void;
  onToggleDefault: (account: Account, defaultType: AccountDefaultType) => void;
  isSettingDefault: boolean;
}

const AccountCard = ({ account, onEditBalance, onEditFull, onDelete, onOpenCashBreakdown, onSnapshot, onPayCreditCard, onOpenInstallments, onShare, onLeave, onToggleDefault, isSettingDefault }: AccountCardProps) => {
  const [showMenu, setShowMenu] = useState(false);
  // Los miembros pueden registrar movimientos, pero solo el dueño configura, ajusta el saldo o elimina la cuenta
  const isMember = account.role === 'MEMBER';
  const isShareable = ['DEBIT', 'CASH', 'VALES', 'INVESTMENT'].includes(String(account.type));

  const balance = parseFloat(String(account.currentBalance || 0));
  const creditLimit = account.creditLimit ? parseFloat(String(account.creditLimit)) : 0;
  const isCredit = account.type === 'CREDIT' || String(account.type) === 'CREDIT_CARD';
  const usedCredit = account.usedCredit !== undefined ? parseFloat(String(account.usedCredit)) : (isCredit ? balance : 0);
  const availableCredit = Math.max(0, creditLimit - usedCredit);
  const percentageUsed = creditLimit > 0 ? (usedCredit / creditLimit) * 100 : 0;
  const isCash = account.type === 'CASH';
  const isRewards = account.type === 'REWARDS';
  const rewardsValue = isRewards ? estimateRewardsValue(account) : null;
  const dueInfo = isCredit ? getCreditCardDueInfo(account.paymentDueDay, usedCredit) : null;

  return (
    <div className="glass-card rounded-2xl p-5 border border-slate-800 hover:border-emerald-500/30 transition-all flex flex-col justify-between group relative">
      <div>
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-500/15 border border-emerald-500/30 p-2.5 rounded-xl text-emerald-400">
              {getAccountTypeIcon(account.type)}
            </div>
            <div>
              <h3 className="font-extrabold text-white text-base tracking-tight">{account.name}</h3>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[10px] font-bold tracking-wider uppercase text-cyan-300 bg-cyan-500/15 border border-cyan-500/30 px-2 py-0.5 rounded-full inline-block">
                  {isRewards && isPointsAccount(account) ? 'Puntos' : account.currency || 'MXN'}
                </span>
                {isRewards && (
                  <span className="text-[10px] font-bold tracking-wider uppercase text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded-full">
                    No líquido
                  </span>
                )}
                {account.setAside && (
                  <span className="text-[10px] font-bold tracking-wider uppercase text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded-full">
                    Apartado
                  </span>
                )}
                {account.shared && (
                  <span className="text-[10px] font-bold tracking-wider uppercase text-cyan-300 bg-cyan-500/15 border border-cyan-500/30 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    Compartida
                  </span>
                )}
              </div>
              {account.shared && (
                <p className="text-[10px] text-slate-400 font-semibold mt-1 flex items-center gap-1">
                  <Crown className="w-3 h-3 text-amber-400" />
                  {isMember ? `De ${account.ownerUsername}` : 'Tuya'} • {account.members?.length ?? 0} miembros
                </p>
              )}
            </div>
          </div>

          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition"
              title="Opciones de cuenta"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {showMenu && (
              <div
                className="absolute right-0 top-8 w-64 bg-[#0f172a] border border-slate-800 rounded-xl shadow-2xl z-30 p-1.5 text-xs space-y-1 backdrop-blur-xl animate-in fade-in duration-150"
                onMouseLeave={() => setShowMenu(false)}
              >
                {isMember ? (
                  <>
                    <button
                      onClick={() => {
                        setShowMenu(false);
                        onShare(account);
                      }}
                      className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-slate-800 rounded-lg font-bold flex items-center gap-2 transition"
                    >
                      <Users className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Ver miembros</span>
                    </button>
                    <button
                      onClick={() => {
                        setShowMenu(false);
                        onLeave(account);
                      }}
                      className="w-full text-left px-3 py-2 text-rose-400 hover:bg-rose-500/15 rounded-lg font-bold flex items-center gap-2 transition"
                    >
                      <UserMinus className="w-3.5 h-3.5 text-rose-400" />
                      <span>Salir de la cuenta</span>
                    </button>
                  </>
                ) : (
                <>
                {isShareable && (
                  <button
                    onClick={() => {
                      setShowMenu(false);
                      onShare(account);
                    }}
                    className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-slate-800 rounded-lg font-bold flex items-center gap-2 transition"
                  >
                    <Share2 className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{account.shared ? 'Miembros e invitaciones' : 'Compartir cuenta'}</span>
                  </button>
                )}
                {([
                  ['EXPENSE', 'Predeterminada en gastos', account.defaultExpense],
                  ['INCOME', 'Predeterminada en ingresos', account.defaultIncome],
                  ['TRANSFER_SOURCE', 'Origen de transferencias', account.defaultTransferSource],
                  ['TRANSFER_DESTINATION', 'Destino de transferencias', account.defaultTransferDestination],
                ] as const).map(([defaultType, label, isDefault]) => (
                  <button
                    key={defaultType}
                    type="button"
                    disabled={isSettingDefault}
                    onClick={() => onToggleDefault(account, defaultType)}
                    className={`w-full text-left px-3 py-2 rounded-lg font-bold flex items-center justify-between gap-2 transition disabled:opacity-50 ${
                      isDefault
                        ? 'text-emerald-300 bg-emerald-500/10'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    <span>{label}</span>
                    {isDefault && <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />}
                  </button>
                ))}
                <div className="border-t border-slate-800 my-1" />
                {isCredit && (
                  <button
                    onClick={() => {
                      setShowMenu(false);
                      onOpenInstallments(account);
                    }}
                    className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-slate-800 rounded-lg font-bold flex items-center gap-2 transition"
                  >
                    <CalendarClock className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Compras a meses</span>
                  </button>
                )}
                <button
                  onClick={() => {
                    setShowMenu(false);
                    onEditFull(account);
                  }}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-slate-800 rounded-lg font-bold flex items-center gap-2 transition"
                >
                  <Settings2 className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Configuración completa</span>
                </button>
                <button
                  onClick={() => {
                    setShowMenu(false);
                    onDelete(account.id);
                  }}
                  className="w-full text-left px-3 py-2 text-rose-400 hover:bg-rose-500/15 rounded-lg font-bold flex items-center gap-2 transition"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                  <span>Eliminar cuenta</span>
                </button>
                </>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-bold tracking-wider">
                {isCredit ? 'Deuda Actual' : isRewards && isPointsAccount(account) ? 'Puntos Acumulados' : 'Saldo Actual'}
              </p>
              <p className={`text-2xl font-black font-mono tracking-tight ${isCredit && balance > 0 ? 'text-rose-400' : isRewards ? 'text-amber-300' : 'text-white'}`}>
                {isRewards ? formatAccountBalance(account) : formatCurrency(balance)}
              </p>
              {isRewards && isPointsAccount(account) && (
                <p className="text-[10px] text-slate-400 font-semibold mt-0.5">
                  {rewardsValue !== null ? `Valor estimado: ${formatCurrency(rewardsValue)}` : 'Sin valor por punto definido'}
                </p>
              )}
            </div>

            {isCredit && creditLimit > 0 && (
              <div className="text-right">
                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                  Crédito Disponible
                </p>
                <p className="text-sm font-black font-mono text-emerald-400">
                  {formatCurrency(availableCredit)}
                </p>
              </div>
            )}
          </div>

          {isCredit && (
            <div
              className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                !dueInfo
                  ? 'bg-slate-900/80 border-slate-800 text-slate-400'
                  : dueInfo.urgency === 'red'
                  ? 'bg-rose-500/15 border-rose-500/35 text-rose-200'
                  : dueInfo.urgency === 'yellow'
                  ? 'bg-amber-500/15 border-amber-500/35 text-amber-200'
                  : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <Clock className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="truncate font-semibold">
                  {dueInfo
                    ? `Límite: ${dueInfo.nextDueDate}${account.cutOffDay ? ` • Corte: día ${account.cutOffDay}` : ''}`
                    : 'Sin fecha límite de pago'}
                </span>
              </div>
              {dueInfo ? (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold whitespace-nowrap ${
                    dueInfo.urgency === 'red'
                      ? 'bg-rose-500/30 text-rose-200'
                      : dueInfo.urgency === 'yellow'
                      ? 'bg-amber-500/30 text-amber-200'
                      : 'bg-emerald-500/30 text-emerald-200'
                  }`}
                >
                  {dueInfo.countdownText}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onEditFull(account)}
                  className="text-[10px] font-extrabold text-amber-400 hover:text-amber-300 whitespace-nowrap"
                >
                  Configurar
                </button>
              )}
            </div>
          )}

          {isCredit && creditLimit > 0 && (
            <div>
              <div className="flex justify-between items-center mb-1 text-xs">
                <span className="text-slate-400 font-medium">Límite ocupado ({percentageUsed.toFixed(1)}%)</span>
                <span className="font-bold font-mono text-slate-200">
                  {formatCurrency(usedCredit)} / {formatCurrency(creditLimit)}
                </span>
              </div>
              <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800">
                <div
                  className={`h-full transition-all duration-300 ${percentageUsed > 80 ? 'bg-rose-500' : percentageUsed > 50 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                  style={{ width: `${Math.min(Math.max(percentageUsed, 0), 100)}%` }}
                />
              </div>
            </div>
          )}

          {isCredit && <InstallmentDueSummary account={account} onOpen={() => onOpenInstallments(account)} />}
        </div>
      </div>

      <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-800 text-xs gap-2 flex-wrap sm:flex-nowrap">
        {isCredit && (
          <button
            onClick={() => onPayCreditCard(account)}
            className="px-3 py-1.5 bg-amber-500/20 border border-amber-500/40 text-amber-300 hover:bg-amber-500/30 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 flex-1 justify-center"
            title="Pagar Tarjeta de Crédito y liberar línea"
          >
            <CreditCard className="w-3.5 h-3.5 text-amber-400" />
            <span>Pagar</span>
          </button>
        )}

        {isMember ? (
          <button
            onClick={() => onShare(account)}
            className="px-3 py-1.5 bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/25 rounded-xl text-xs font-bold transition flex items-center gap-1.5 flex-1 justify-center"
          >
            <Users className="w-3.5 h-3.5 text-cyan-400" />
            <span>Miembros</span>
          </button>
        ) : (
        <>
        <button
          onClick={() => onEditBalance(account)}
          className="px-3 py-1.5 bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 rounded-xl text-xs font-bold transition flex items-center gap-1.5 flex-1 justify-center"
        >
          <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
          <span>{isCredit ? 'Deuda' : 'Saldo'}</span>
        </button>

        {isCash && (
          <button
            onClick={() => onOpenCashBreakdown(account)}
            className="px-3 py-1.5 bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/25 rounded-xl text-xs font-bold transition flex items-center gap-1.5 flex-1 justify-center"
            title="Calculadora de Billetes"
          >
            <Banknote className="w-3.5 h-3.5 text-cyan-400" />
            <span>Billetes</span>
          </button>
        )}

        <button
          onClick={() => onSnapshot(account)}
          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700/60 text-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 flex-1 justify-center"
          title="Tomar Snapshot de Cuenta"
        >
          <Camera className="w-3.5 h-3.5 text-cyan-400" />
          <span>Snapshot</span>
        </button>
        </>
        )}
      </div>
    </div>
  );
};
