import { Wallet, CreditCard, TrendingUp, DollarSign, Ticket, Gift } from 'lucide-react';
import { Account, AccountType } from '../types';
import dayjs from 'dayjs';

export const formatCurrency = (value: number | string, currency: string = 'MXN'): string => {
  const numValue = typeof value === 'string' ? parseFloat(value) : (value || 0);

  const formatter = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: currency || 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return formatter.format(numValue);
};

export const formatDate = (date: string | Date): string => {
  return dayjs(date).format('DD/MM/YYYY');
};

export const formatDateTime = (date: string | Date): string => {
  return dayjs(date).format('DD/MM/YYYY HH:mm');
};

export const formatTime = (date: string | Date): string => {
  return dayjs(date).format('HH:mm:ss');
};

export const formatPercentage = (value: number, decimals = 2): string => {
  return `${value.toFixed(decimals)}%`;
};

export const formatBigDecimal = (value: number | string): number => {
  return typeof value === 'string' ? parseFloat(value) : (value || 0);
};

export const getAccountTypeIcon = (type: string | AccountType) => {
  const iconClass = 'w-5 h-5 text-emerald-400';

  switch (type) {
    case AccountType.DEBIT:
    case 'CHECKING':
    case 'SAVINGS':
      return <Wallet className={iconClass} />;
    case AccountType.CREDIT:
    case 'CREDIT_CARD':
      return <CreditCard className={iconClass} />;
    case AccountType.INVESTMENT:
      return <TrendingUp className={iconClass} />;
    case AccountType.CASH:
      return <DollarSign className={iconClass} />;
    case AccountType.VALES:
      return <Ticket className={iconClass} />;
    case AccountType.REWARDS:
      return <Gift className={iconClass} />;
    default:
      return <Wallet className={iconClass} />;
  }
};

export const getAccountTypeLabel = (type: string | AccountType): string => {
  const labels: Record<string, string> = {
    DEBIT: 'Cuenta de Débito',
    CREDIT: 'Tarjeta de Crédito',
    VALES: 'Vales',
    INVESTMENT: 'Inversión',
    CASH: 'Efectivo',
    REWARDS: 'Recompensas / Puntos',
  };

  return labels[type] || type;
};

export const isPointsAccount = (account: Pick<Account, 'type' | 'rewardUnit'>) =>
  account.type === AccountType.REWARDS && account.rewardUnit !== 'MONEY';

export const formatPoints = (value: number | string): string => {
  const n = typeof value === 'string' ? parseFloat(value) : value || 0;
  return `${new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 }).format(n || 0)} pts`;
};

/** Saldo de una cuenta en su unidad: puntos para recompensas en puntos, moneda en cualquier otro caso. */
export const formatAccountBalance = (account: Pick<Account, 'type' | 'rewardUnit' | 'currency' | 'currentBalance'>): string =>
  isPointsAccount(account)
    ? formatPoints(account.currentBalance)
    : formatCurrency(account.currentBalance, account.currency || 'MXN');

/** Valor estimado en dinero de una cuenta de recompensas (null si no se puede estimar). */
export const estimateRewardsValue = (account: Pick<Account, 'type' | 'rewardUnit' | 'currentBalance' | 'pointValue'>): number | null => {
  if (account.type !== AccountType.REWARDS) return null;
  const balance = parseFloat(String(account.currentBalance || 0)) || 0;
  if (account.rewardUnit === 'MONEY') return balance;
  const pv = parseFloat(String(account.pointValue ?? ''));
  return Number.isFinite(pv) && pv > 0 ? balance * pv : null;
};

export const abbreviateNumber = (value: number): string => {
  if (value >= 1000000) {
    return (value / 1000000).toFixed(1) + 'M';
  }
  if (value >= 1000) {
    return (value / 1000).toFixed(1) + 'K';
  }
  return value.toFixed(2);
};

export interface CreditCardDueInfo {
  paymentDueDay: number;
  nextDueDate: string; // DD/MM/YYYY
  daysRemaining: number;
  urgency: 'red' | 'yellow' | 'green';
  urgencyLabel: string;
  countdownText: string;
  hasDebt: boolean;
}

export const getCreditCardDueInfo = (
  paymentDueDay?: number | null,
  currentDebt: number | string = 0
): CreditCardDueInfo | null => {
  if (!paymentDueDay || paymentDueDay < 1 || paymentDueDay > 31) {
    return null;
  }

  const debt = typeof currentDebt === 'string' ? parseFloat(currentDebt) || 0 : currentDebt || 0;
  const today = dayjs().startOf('day');

  const daysInThisMonth = today.daysInMonth();
  const targetDayThisMonth = Math.min(paymentDueDay, daysInThisMonth);
  let nextDue = today.date(targetDayThisMonth).startOf('day');

  if (nextDue.isBefore(today, 'day')) {
    const nextMonth = today.add(1, 'month');
    const daysInNextMonth = nextMonth.daysInMonth();
    const targetDayNextMonth = Math.min(paymentDueDay, daysInNextMonth);
    nextDue = nextMonth.date(targetDayNextMonth).startOf('day');
  }

  const daysRemaining = nextDue.diff(today, 'day');

  let urgency: 'red' | 'yellow' | 'green';
  let urgencyLabel: string;

  if (daysRemaining <= 3) {
    urgency = 'red';
    urgencyLabel = 'Urgente (<= 3 días)';
  } else if (daysRemaining <= 6) {
    urgency = 'yellow';
    urgencyLabel = 'Próximo (4 - 6 días)';
  } else {
    urgency = 'green';
    urgencyLabel = 'En tiempo (> 6 días)';
  }

  const countdownText =
    daysRemaining === 0
      ? 'Vence hoy'
      : daysRemaining === 1
      ? 'Vence mañana'
      : `En ${daysRemaining} días`;

  return {
    paymentDueDay,
    nextDueDate: nextDue.format('DD/MM/YYYY'),
    daysRemaining,
    urgency,
    urgencyLabel,
    countdownText,
    hasDebt: debt > 0,
  };
};
