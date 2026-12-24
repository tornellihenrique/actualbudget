import type { IntegerAmount } from '#shared/util';

import type { AccountEntity } from './account';
import type { CardBillStatus } from './cards';
import type { CategoryEntity } from './category';
import type { CategoryGroupEntity } from './category-group';
import type { TransactionEntity } from './transaction';

/** A transaction as the outlook sees it: negative amounts are money out. */
export type OutlookTransaction = {
  id: TransactionEntity['id'];
  date: string;
  amount: IntegerAmount;
  accountId: AccountEntity['id'];
  categoryId: CategoryEntity['id'] | null;
  transferAccountId: AccountEntity['id'] | null;
  isStartingBalance: boolean;
};

export type OutlookCategoryInput = {
  id: CategoryEntity['id'];
  name: string;
  groupId: CategoryGroupEntity['id'];
  groupName: string;
  isIncome: boolean;
};

/** An unpaid schedule occurrence. Negative amounts are money out. */
export type OutlookScheduled = {
  date: string;
  amount: IntegerAmount;
  accountId: AccountEntity['id'] | null;
  categoryId: CategoryEntity['id'] | null;
};

/** How a month ends under one set of assumptions. Spending is positive. */
export type OutlookScenario = {
  income: IntegerAmount;
  spending: IntegerAmount;
  saved: IntegerAmount;
  /** Card bills due in the month. */
  cardBills: IntegerAmount;
  /** Money in the bank accounts at the end of the month's last day. */
  closingBalance: IntegerAmount;
};

export type OutlookBill = {
  accountId: AccountEntity['id'];
  month: string;
  status: CardBillStatus;
  dueDate: string;
  /** What is on the bill already. */
  known: IntegerAmount;
  paid: IntegerAmount;
  /** Where the bill should end up. */
  projected: IntegerAmount;
  /** Where it should end up if the budget is followed. */
  planned: IntegerAmount;
};

/** How the bank balance gets from the first to the last day of the month. */
export type OutlookCashFlow = {
  opening: IntegerAmount;
  incomeReceived: IntegerAmount;
  incomeExpected: IntegerAmount;
  bankSpent: IntegerAmount;
  /** Bills scheduled to leave the bank and not paid yet. */
  bankScheduled: IntegerAmount;
  /** Everyday spending from the bank still to come, by estimate. */
  bankEstimated: IntegerAmount;
  cardBillsPaid: IntegerAmount;
  cardBillsDue: IntegerAmount;
  otherTransfers: IntegerAmount;
  /** The balance now: today's for the current month, else the closing one. */
  current: IntegerAmount;
};

export type OutlookMonth = {
  month: string;
  kind: 'past' | 'current' | 'future';
  /** Another month whose budget stands in for this one's missing budget. */
  budgetFrom: string | null;
  incomeBudgeted: IntegerAmount;
  spendingBudgeted: IntegerAmount;
  cash: OutlookCashFlow;
  /**
   * What happened, or what to expect: the recent pace for the current month,
   * and the budget, where there is one, for the months after it.
   */
  projected: OutlookScenario;
  /** What the recent pace leads to. Null for past months. */
  atPace: OutlookScenario | null;
  /**
   * What following the budget leads to, from today on or, in later months,
   * from where this one is heading. Null for past months.
   */
  planned: OutlookScenario | null;
  /**
   * How far off the recent pace was in 8 of 10 past months. Null where it
   * leaves out unbudgeted spending, which those months had.
   */
  margin: { closingBalance: IntegerAmount; spending: IntegerAmount } | null;
  bills: OutlookBill[];
};

export type OutlookPace = 'over' | 'at-risk' | 'on-track' | 'unbudgeted';

export type OutlookCategory = {
  id: CategoryEntity['id'] | null;
  name: string;
  groupId: CategoryGroupEntity['id'] | null;
  groupName: string;
  isIncome: boolean;
  budgeted: IntegerAmount;
  /** Spent up to today; for income, received. */
  spent: IntegerAmount;
  /** Dated or scheduled for the rest of the month. */
  committed: IntegerAmount;
  projected: IntegerAmount;
  /** Recent monthly average, or null with no history. */
  typical: IntegerAmount | null;
  pace: OutlookPace;
};

export type StaleAccount = {
  accountId: AccountEntity['id'];
  name: string;
  lastTransactionDate: string;
};

export type MonthOutlook = {
  today: string;
  month: string;
  /** Oldest first, without gaps. */
  months: OutlookMonth[];
  /** The categories of `month`. */
  categories: OutlookCategory[];
  /** Expected spending of `month` outside the budgeted categories. */
  unplanned: IntegerAmount;
  /** Budget left for everyday spending, and what that is per day. */
  allowance: {
    left: IntegerAmount;
    perDay: IntegerAmount;
    days: number;
  } | null;
  /** Accounts whose bank connection seems to have stopped. */
  staleAccounts: StaleAccount[];
};
