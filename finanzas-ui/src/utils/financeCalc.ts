import { Account, BalanceSnapshot, DebtTicket } from '../types';

/**
 * Reglas del Dinero Libre. Deben mantenerse en sincronía con
 * finanzas/.../service/FinancialSummaryService.java (el servidor las usa para los snapshots).
 *
 * Dinero Libre = Liquidez (Débito + Efectivo no apartados) + Por cobrar (tickets de pago único) - Deuda de crédito
 * Vales, inversiones y recompensas/puntos NO son liquidez.
 * Las cuentas compartidas (con miembros) no suman al dinero libre de nadie: se muestran aparte.
 */

export const toNumber = (v: unknown): number => {
  const n = parseFloat(String(v ?? 0));
  return Number.isFinite(n) ? n : 0;
};

const sum = <T,>(items: T[], pick: (item: T) => unknown) =>
  items.reduce((acc, item) => acc + toNumber(pick(item)), 0);

export const isCreditAccount = (a: Account) => a.type === 'CREDIT' || String(a.type) === 'CREDIT_CARD';
export const isLiquidAccountType = (a: Account) => a.type === 'DEBIT' || a.type === 'CASH';

export const isSharedAccount = (a: Account) => a.shared === true;

/** Cuentas que participan en el cálculo del dinero libre. */
export const countsTowardsFreeMoney = (a: Account) => Boolean(a.type) && !isSharedAccount(a);

export const isTicketPaid = (t: DebtTicket) => Boolean(t.isPaid || t.status === 'PAID');

export const isInstallmentTicket = (t: DebtTicket) => t.ticketType === 'INSTALLMENT';

/** Tickets que cuentan como "por cobrar" inmediato en el dinero libre (los de abonos no cuentan). */
export const countsTowardsReceivable = (t: DebtTicket) => !isTicketPaid(t) && !isInstallmentTicket(t);

export interface FinancialSummary {
  liquidityAccounts: Account[];
  setAsideAccounts: Account[];
  creditAccounts: Account[];
  investmentAccounts: Account[];
  rewardsAccounts: Account[];
  sharedAccounts: Account[];
  sharedTotal: number;
  pendingTickets: DebtTicket[];
  installmentTickets: DebtTicket[];
  installmentPaid: number;
  installmentRemaining: number;
  liquidity: number;
  setAsideLiquidity: number;
  creditDebt: number;
  pendingReceivable: number;
  freeMoney: number;
}

export const computeFinancialSummary = (accounts: Account[], tickets: DebtTicket[]): FinancialSummary => {
  const eligible = accounts.filter(countsTowardsFreeMoney);

  const liquidityAccounts = eligible.filter((a) => isLiquidAccountType(a) && a.setAside !== true);
  const setAsideAccounts = eligible.filter((a) => isLiquidAccountType(a) && a.setAside === true);
  const creditAccounts = eligible.filter(isCreditAccount);
  const investmentAccounts = eligible.filter((a) => a.type === 'INVESTMENT');
  const rewardsAccounts = eligible.filter((a) => a.type === 'REWARDS');
  const sharedAccounts = accounts.filter(isSharedAccount);
  const sharedTotal = sum(sharedAccounts, (a) => a.currentBalance);
  const pendingTickets = tickets.filter(countsTowardsReceivable);
  // Por cobrar a pagos: se muestra aparte y no suma al dinero libre
  const installmentTickets = tickets.filter((t) => isInstallmentTicket(t) && !isTicketPaid(t));
  const installmentPaid = sum(installmentTickets, (t) => t.paidAmount);
  const installmentRemaining = sum(installmentTickets, (t) => t.remainingAmount ?? t.totalAmount);

  const liquidity = sum(liquidityAccounts, (a) => a.currentBalance);
  const setAsideLiquidity = sum(setAsideAccounts, (a) => a.currentBalance);
  const creditDebt = sum(creditAccounts, (a) => (a.usedCredit !== undefined && a.usedCredit !== null ? a.usedCredit : a.currentBalance));
  const pendingReceivable = sum(pendingTickets, (t) => t.totalAmount);

  return {
    liquidityAccounts,
    setAsideAccounts,
    creditAccounts,
    investmentAccounts,
    rewardsAccounts,
    sharedAccounts,
    sharedTotal,
    pendingTickets,
    installmentTickets,
    installmentPaid,
    installmentRemaining,
    liquidity,
    setAsideLiquidity,
    creditDebt,
    pendingReceivable,
    freeMoney: liquidity + pendingReceivable - creditDebt,
  };
};

/** Snapshots GLOBAL (dinero libre) ordenados del más reciente al más antiguo. */
export const getGlobalSnapshots = (snapshots: BalanceSnapshot[]) =>
  snapshots
    .filter((s) => s.snapshotType === 'GLOBAL')
    .sort((a, b) => new Date(b.snapshotDate).getTime() - new Date(a.snapshotDate).getTime());
