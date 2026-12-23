import type { IntegerAmount } from '#shared/util';

import type { AccountEntity } from './account';
import type { CategoryEntity } from './category';
import type { TransactionEntity } from './transaction';

/** What the owner sets by hand for a card. Anything unset is worked out. */
export type CardSettings = {
  /** First day of the month whose purchases go to the next bill. */
  closingDay?: number;
  dueDay?: number;
  creditLimit?: IntegerAmount;
};

/** A bill as the bank last reported it. */
export type ReportedCardBill = {
  id: string;
  dueDate: string;
  closingDate: string | null;
  /** Null while the bill is still taking purchases: banks report it late. */
  total: IntegerAmount | null;
  minimumPayment: IntegerAmount | null;
};

export type ReportedCard = {
  brand: string | null;
  level: string | null;
  creditLimit: IntegerAmount | null;
  bills: ReportedCardBill[];
};

export type CardTransaction = {
  id: TransactionEntity['id'];
  date: string;
  amount: IntegerAmount;
  categoryId: CategoryEntity['id'] | null;
  description: string;
  isTransfer: boolean;
  isStartingBalance: boolean;
  /** The bank's id for the bill the transaction is on. */
  billId: string | null;
  /** The month (YYYY-MM) the bank expects the transaction to be billed in. */
  billMonth: string | null;
  installment: { number: number; total: number } | null;
};

/**
 * - `open`: still taking purchases
 * - `closed`: waiting for payment
 * - `overdue`: past due and not fully paid
 * - `rolled-over`: never fully paid, and a later bill has closed since
 * - `future`: only holds what is already committed, like installments
 */
export type CardBillStatus =
  | 'paid'
  | 'closed'
  | 'overdue'
  | 'rolled-over'
  | 'open'
  | 'future';

/** One card bill (fatura). Amounts are positive when owed. */
export type CardBill = {
  accountId: AccountEntity['id'];
  /** The month the bill is due in. */
  month: string;
  dueDate: string;
  closingDate: string;
  status: CardBillStatus;
  total: IntegerAmount;
  paid: IntegerAmount;
  remaining: IntegerAmount;
  minimumPayment: IntegerAmount | null;
  installments: IntegerAmount;
  /** What the bank's total has that the synced purchases don't explain. */
  unexplained: IntegerAmount;
  transactionIds: TransactionEntity['id'][];
  paymentIds: TransactionEntity['id'][];
};

export type CardInstallmentPlan = {
  id: string;
  accountId: AccountEntity['id'];
  description: string;
  categoryId: CategoryEntity['id'] | null;
  total: number;
  firstMonth: string;
  lastMonth: string;
  /** Known installments, by the month of the bill each one is on. */
  entries: {
    transactionId: TransactionEntity['id'];
    month: string;
    number: number;
    amount: IntegerAmount;
  }[];
  /** Installments on bills that have not closed yet. */
  remainingCount: number;
  remainingAmount: IntegerAmount;
};

export type CardSummary = {
  accountId: AccountEntity['id'];
  name: string;
  brand: string | null;
  level: string | null;
  settings: CardSettings;
  creditLimit: IntegerAmount | null;
  /** Everything owed on the card, future installments included. */
  owed: IntegerAmount;
  availableLimit: IntegerAmount | null;
  closingDay: number;
  dueDay: number;
  /** Oldest first and without gaps. */
  bills: CardBill[];
  plans: CardInstallmentPlan[];
  /** Payments on the card with no matching withdrawal from a bank account. */
  unmatchedPayments: {
    id: TransactionEntity['id'];
    date: string;
    amount: IntegerAmount;
  }[];
};
