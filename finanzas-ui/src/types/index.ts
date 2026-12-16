// Tipos de enumeración del backend
export enum AccountType {
  DEBIT = 'DEBIT',
  CREDIT = 'CREDIT',
  VALES = 'VALES',
  CASH = 'CASH',
  INVESTMENT = 'INVESTMENT',
  REWARDS = 'REWARDS',
}

/** Unidad del saldo de una tarjeta de recompensas: la elige el usuario. */
export type RewardUnit = 'MONEY' | 'POINTS';

export type AccountDefaultType =
  | 'EXPENSE'
  | 'INCOME'
  | 'TRANSFER_SOURCE'
  | 'TRANSFER_DESTINATION';

export enum TransactionType {
  INCOME = 'INCOME',
  EXPENSE = 'EXPENSE',
  TRANSFER = 'TRANSFER',
  DEBT_PAYMENT = 'DEBT_PAYMENT',
  INTEREST = 'INTEREST',
}

export enum TransactionStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
}

export enum TicketStatus {
  OPEN = 'OPEN',
  PAID = 'PAID',
  CANCELLED = 'CANCELLED',
  PARTIAL = 'PARTIAL',
}

export enum AuditActionType {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  TRANSFER = 'TRANSFER',
  ADJUSTMENT = 'ADJUSTMENT',
  PAYMENT = 'PAYMENT',
}

// Interfaces del usuario
export interface User {
  id: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  createdAt: string;
  updatedAt: string;
  // Nombre para mostrar (si no lo definió, es el username)
  displayName?: string;
  isAdmin?: boolean;
  // El administrador restableció su contraseña: debe elegir una nueva
  mustChangePassword?: boolean;
}

// Interfaces de autenticación
export interface AuthResponse {
  token: string;
  username: string;
  email: string;
  userId: number | string;
  theme?: 'DARK' | 'LIGHT';
  displayName?: string;
  admin?: boolean;
  mustChangePassword?: boolean;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  passwordConfirm: string;
  invitationCode?: string;
}

// ==================== Perfil, passkeys y administración ====================

export interface UserProfile {
  id: number;
  username: string;
  displayName: string | null;
  email: string;
  admin: boolean;
  enabled: boolean;
  mustChangePassword: boolean;
  passkeyCount: number;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface Passkey {
  id: number;
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
  synced: boolean;
  transports: string[];
}

export type RegistrationCodeStatus = 'PENDING' | 'USED' | 'EXPIRED' | 'REVOKED';

export interface RegistrationCode {
  id: number;
  // Solo viene al generarlo
  code?: string;
  codeHint: string;
  note?: string;
  status: RegistrationCodeStatus;
  createdBy?: string;
  createdAt: string;
  expiresAt: string;
  usedAt?: string;
  usedBy?: string;
}

export interface PasswordResetResult {
  username: string;
  temporaryPassword: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  newPasswordConfirm: string;
}

// Interfaces de cuentas
export interface Account {
  id: string | number;
  userId?: string | number;
  name: string;
  type: AccountType;
  currentBalance: string | number;
  creditLimit?: string | number | null;
  usedCredit?: string | number;
  cutOffDay?: number | null;
  paymentDueDay?: number | null;
  currency: string;
  setAside?: boolean;
  rewardUnit?: RewardUnit | null;
  pointValue?: string | number | null;
  defaultExpense?: boolean;
  defaultIncome?: boolean;
  defaultTransferSource?: boolean;
  defaultTransferDestination?: boolean;

  // Desglose de billetes en efectivo
  b1000Count?: number;
  b500Count?: number;
  b200Count?: number;
  b100Count?: number;
  b50Count?: number;
  b20Count?: number;

  // Cuentas compartidas
  shared?: boolean;
  role?: 'OWNER' | 'MEMBER';
  ownerId?: string | number;
  ownerUsername?: string;
  members?: AccountMember[];

  createdAt?: string;
  updatedAt?: string;
}

export interface AccountMember {
  userId: string | number;
  username: string;
  role: 'OWNER' | 'MEMBER';
  joinedAt?: string;
}

export type InvitationStatus = 'PENDING' | 'USED' | 'EXPIRED' | 'REVOKED';

export interface AccountInvitation {
  id: string | number;
  accountId: string | number;
  accountName: string;
  accountType: string;
  invitedByUsername: string;
  targetUsernameOrEmail?: string | null;
  token?: string | null;
  status: InvitationStatus;
  expiresAt: string;
  usedAt?: string | null;
  usedByUsername?: string | null;
  createdAt?: string;
}

// Interfaces de transacciones
export interface Transaction {
  id: string | number;
  userId?: string | number;
  createdByUsername?: string | null;
  accountId: string | number;
  accountName?: string;
  accountType?: string;
  destinationAccountId?: string | number | null;
  destinationAccountName?: string | null;
  destinationAccountType?: string | null;
  amount: string | number;
  type: TransactionType | string;
  status?: TransactionStatus;
  description?: string;
  category?: string;
  senderOrRecipient?: string;
  debtTicketId?: string | number | null;
  installmentPlanId?: string | number | null;
  installmentMonths?: number | null;
  debtTicketDescription?: string | null;
  debtTicketDebtorName?: string | null;
  transactionDate?: string;
  date?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TransactionRequest {
  accountId: string | number;
  destinationAccountId?: string | number | null;
  amount: number;
  type: 'EXPENSE' | 'INCOME' | 'TRANSFER';
  category?: string;
  description?: string;
  senderOrRecipient?: string;
  debtTicketId?: string | number | null;
  transactionDate?: string;
  attachToTicket?: boolean;
  ticketMode?: 'EXISTING' | 'NEW';
  targetTicketId?: string | number | null;
  debtorId?: string | number | null;
  newDebtorName?: string;
  newDebtorContact?: string;
  ticketDescription?: string;
  ticketItemConcept?: string;
  ticketItemAmount?: number;
  detachFromTicket?: boolean;
}

export interface RecurringTransaction {
  id: number | string;
  userId?: number | string;
  name: string;
  accountId: number | string;
  accountName?: string;
  accountType?: string;
  destinationAccountId?: number | string | null;
  destinationAccountName?: string | null;
  destinationAccountType?: string | null;
  amount: number | string;
  type: 'EXPENSE' | 'INCOME' | 'TRANSFER' | string;
  category?: string;
  description?: string;
  senderOrRecipient?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RecurringTransactionRequest {
  name: string;
  accountId: number | string;
  destinationAccountId?: number | string | null;
  amount: number;
  type: 'EXPENSE' | 'INCOME' | 'TRANSFER';
  category?: string;
  description?: string;
  senderOrRecipient?: string;
}

export interface TicketPaymentRequest {
  accountId: string | number;
  amountReceived: number;
  paymentDate?: string;
  notes?: string;
}

// Interfaces de deudores
export interface Debtor {
  id: string | number;
  name: string;
  contactInfo?: string;
  totalDebt?: string | number;
  createdAt?: string;
  updatedAt?: string;
}

// Interfaces de tickets de deuda
export interface TicketItem {
  id?: string | number;
  concept: string;
  amount: string | number;
  transactionId?: string | number | null;
}

export type TicketKind = 'STANDARD' | 'INSTALLMENT';

export interface DebtTicketPayment {
  id: string | number;
  ticketId: string | number;
  accountId?: string | number | null;
  accountName?: string | null;
  amount: string | number;
  paymentDate: string;
  notes?: string | null;
  transactionId?: string | number | null;
}

export interface InstallmentPaymentRequest {
  accountId: string | number;
  amount: number;
  paymentDate?: string;
  notes?: string;
}

/** Payload de creación/edición de tickets. debtorId o newDebtorName son obligatorios. */
export interface DebtTicketPayload {
  debtorId?: string | number | null;
  newDebtorName?: string;
  newDebtorContact?: string;
  ticketType?: TicketKind;
  description: string;
  items: TicketItem[];
}

export interface DebtTicket {
  id: string | number;
  /** STANDARD = pago único; INSTALLMENT = a abonos (no cuenta en el dinero libre). */
  ticketType?: TicketKind;
  paidAmount?: string | number | null;
  remainingAmount?: string | number | null;
  payments?: DebtTicketPayment[];
  debtorId: string | number;
  debtorName?: string;
  description: string;
  status?: 'PENDING' | 'PAID' | 'CANCELLED';
  isPaid?: boolean;
  totalAmount?: string | number;
  items: TicketItem[];
  issueDate?: string;
  createdAt?: string;
  updatedAt?: string;
}

// Interfaces de efectivo (cash inventory)
export interface CurrencyBill {
  denomination: number;
  quantity: number;
}

export interface CashInventory {
  id: string;
  userId: string;
  bills: CurrencyBill[];
  totalAmount: string | number;
  currency: string;
  lastUpdated: string;
}

// Interfaces de snapshots (balance histórico)
export type SnapshotType = 'GLOBAL' | 'ACCOUNT' | 'CREDIT_CARD' | 'CASH' | 'DEBTOR' | 'INVESTMENT' | 'REWARDS';
export type SnapshotFrequency = 'FIFTEEN_DAYS' | 'MONTHLY';

export interface BalanceSnapshot {
  id: string | number;
  accountId?: string | number | null;
  accountName?: string;
  accountDeleted?: boolean;
  snapshotAmount: string | number;
  snapshotDate: string;
  frequency?: SnapshotFrequency;
  snapshotType?: SnapshotType;
  notes?: string | null;
  autoGenerated?: boolean;
}

// Interfaces de auditoría
export interface AuditLog {
  id: string;
  userId: string;
  action: AuditActionType;
  entityType: string;
  entityId: string;
  changes?: Record<string, any>;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
}

// Interfaces de respuestas paginadas
export interface PaginatedResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  pageNumber: number;
  pageSize: number;
  isFirst: boolean;
  isLast: boolean;
}

// Interfaces de errores
export interface ApiError {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
}

export interface ValidationError {
  field: string;
  message: string;
}

// Interfaces de Inversiones
export interface InvestmentHolding {
  id: number;
  accountId: number;
  accountName?: string;
  accountCurrency?: string;
  symbol: string;
  name: string;
  quantity: number;
  buyPrice: number;
  totalInvested: number;
  currency: string;
  assetType?: string;
  buyDate: string;
  notes?: string;

  // Cálculos y datos de mercado en vivo
  currentPrice?: number;
  currentValue?: number;
  gainLoss?: number;
  gainLossPercent?: number;
  dailyChangePercent?: number;
  currentValueInAccountCurrency?: number;
  totalInvestedInAccountCurrency?: number;
  gainLossInAccountCurrency?: number;
  usdToMxnRate?: number;
  buyPriceMxn?: number;
  totalInvestedMxn?: number;
  currentPriceMxn?: number;
  currentValueMxn?: number;
  gainLossMxn?: number;
  sparklineMxn?: number[];
  isQuoteLive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface InvestmentHoldingRequest {
  accountId: number | string;
  symbol: string;
  name?: string;
  quantity: number;
  buyPrice: number;
  currency?: string;
  assetType?: string;
  buyDate?: string;
  notes?: string;
  deductFromCash?: boolean;
}

export interface StockQuote {
  symbol: string;
  shortName?: string;
  regularMarketPrice: number;
  previousClose?: number;
  change?: number;
  changePercent?: number;
  dayHigh?: number;
  dayLow?: number;
  currency?: string;
  exchangeName?: string;
  sparkline?: number[];
  isLive: boolean;
  fetchedAt?: string;
}

export interface AssetAllocation {
  name: string;
  symbol: string;
  type: string;
  valueMxn: number;
  percentage: number;
  color: string;
}

export interface BrokerSummary {
  accountId: number;
  accountName: string;
  currency: string;
  cashAvailable: number;
  investedValue: number;
  totalCost: number;
  totalPortfolioValue: number;
  gainLoss: number;
  gainLossPercent: number;
  holdingsCount: number;
  holdings: InvestmentHolding[];
}

export interface PortfolioSummary {
  totalPortfolioValueMxn: number;
  totalCashAvailableMxn: number;
  totalAssetsValueMxn: number;
  totalCostBasisMxn: number;
  totalGainLossMxn: number;
  totalGainLossPercent: number;
  usdToMxnRate: number;
  lastUpdated: string;
  brokers: BrokerSummary[];
  allocation: AssetAllocation[];
}

// Compras a meses (MSI / con intereses) en tarjetas de crédito
export interface InstallmentScheduleItem {
  number: number;
  cutOffDate: string; // YYYY-MM-DD
  amount: string | number;
  billed: boolean;
}

export interface InstallmentPlan {
  id: string | number;
  creditAccountId: string | number;
  creditAccountName: string;
  description: string;
  principal: string | number;
  months: number;
  interestRate: string | number;
  interestFree: boolean;
  monthlyPayment: string | number;
  totalAmount: string | number;
  totalInterest: string | number;
  purchaseDate: string;
  transactionId?: string | number | null;
  active: boolean;
  settledAt?: string | null;
  installmentsBilled: number;
  billedAmount: string | number;
  remainingAmount: string | number;
  nextCutOffDate?: string | null;
  nextInstallmentAmount?: string | number | null;
  schedule: InstallmentScheduleItem[];
}

export interface InstallmentPlanRequest {
  creditAccountId: string | number;
  description: string;
  principal: number;
  months: number;
  interestRate?: number;
  category?: string;
  purchaseDate?: string;
}
