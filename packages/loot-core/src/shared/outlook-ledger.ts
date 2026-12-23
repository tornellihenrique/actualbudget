import type {
  CardSummary,
  OutlookCashFlow,
  OutlookCategoryInput,
  OutlookTransaction,
} from '#types/models';

import * as monthUtils from './months';
import { NO_CATEGORY } from './spending-forecast';
import type { SpendingEntry } from './spending-forecast';
import type { IntegerAmount } from './util';

export type OutlookAccount = {
  id: string;
  name: string;
  isCard: boolean;
  /** Whether a bank connection brings in its transactions. */
  isSynced: boolean;
};

type LedgerKind = 'income' | 'spending' | 'card-payment' | 'internal';

export type LedgerEntry = OutlookTransaction & {
  kind: LedgerKind;
  month: string;
  isCard: boolean;
};

export type OutlookLedger = {
  entries: LedgerEntry[];
  /** The first month the budget covers from start to end. */
  firstFullMonth: string;
  getBankBalance: (before: string) => IntegerAmount;
};

function add(total: number, { amount }: { amount: number }) {
  return total + amount;
}

export function buildLedger({
  transactions,
  accounts,
  categories,
  cards,
  today,
}: {
  transactions: readonly OutlookTransaction[];
  accounts: readonly OutlookAccount[];
  categories: readonly OutlookCategoryInput[];
  cards: readonly Pick<CardSummary, 'unmatchedPayments'>[];
  today: string;
}): OutlookLedger {
  const cardById = new Map(
    accounts.map(account => [account.id, account.isCard]),
  );
  const incomeCategories = new Set(
    categories.filter(category => category.isIncome).map(({ id }) => id),
  );

  const unmatchedPayments = new Set(
    cards.flatMap(card => card.unmatchedPayments.map(({ id }) => id)),
  );

  function getKind(transaction: OutlookTransaction): LedgerKind {
    const { transferAccountId, categoryId, isStartingBalance } = transaction;
    if (isStartingBalance || unmatchedPayments.has(transaction.id)) {
      return 'internal';
    }
    // A transfer to an account outside the budget is spending.
    if (transferAccountId && cardById.has(transferAccountId)) {
      return cardById.get(transferAccountId) &&
        !cardById.get(transaction.accountId)
        ? 'card-payment'
        : 'internal';
    }
    return categoryId && incomeCategories.has(categoryId)
      ? 'income'
      : 'spending';
  }

  const entries = transactions
    .filter(transaction => cardById.has(transaction.accountId))
    .map(transaction => ({
      ...transaction,
      kind: getKind(transaction),
      month: monthUtils.getMonth(transaction.date),
      isCard: cardById.get(transaction.accountId) ?? false,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const firstDate = entries[0]?.date ?? today;
  const firstMonth = monthUtils.getMonth(firstDate);
  // Installments can be dated before the account was added, so the starting
  // balance is the better sign of when the history begins.
  const start = entries.find(entry => entry.isStartingBalance)?.date;
  const startMonth = start ? monthUtils.getMonth(start) : firstMonth;

  return {
    entries,
    firstFullMonth: monthUtils.nextMonth(startMonth),
    getBankBalance: before =>
      entries
        .filter(entry => !entry.isCard && entry.date < before)
        .reduce(add, 0),
  };
}

export function getSpendingEntries(
  entries: readonly LedgerEntry[],
): SpendingEntry[] {
  return entries
    .filter(entry => entry.kind === 'spending')
    .map(({ month, date, amount, accountId, categoryId }) => ({
      month,
      day: monthUtils.getDay(date),
      amount: -amount,
      accountId,
      categoryId: categoryId ?? NO_CATEGORY,
    }));
}

/** What moved through the bank accounts between two days, both included. */
export function getCashFlow(
  ledger: OutlookLedger,
  start: string,
  end: string,
): OutlookCashFlow {
  const entries = ledger.entries.filter(
    entry => !entry.isCard && entry.date >= start && entry.date <= end,
  );
  function total(kind: LedgerKind) {
    return entries.filter(entry => entry.kind === kind).reduce(add, 0);
  }

  const opening = ledger.getBankBalance(start);
  const current = opening + entries.reduce(add, 0);
  const incomeReceived = total('income');
  const bankSpent = -total('spending');
  const cardBillsPaid = -total('card-payment');

  return {
    opening,
    incomeReceived,
    incomeExpected: 0,
    bankSpent,
    bankScheduled: 0,
    bankEstimated: 0,
    cardBillsPaid,
    cardBillsDue: 0,
    otherTransfers:
      current - opening - incomeReceived + bankSpent + cardBillsPaid,
    current,
  };
}

const STALE_LOOKBACK_DAYS = 90;
const STALE_MIN_ACTIVE_DAYS = 10;
const STALE_MIN_GAP_DAYS = 5;
const STALE_GAP_RATIO = 2;

/** The gap between days with activity that 9 in 10 gaps don't go over. */
function getUsualGap(days: string[]) {
  const gaps = days
    .slice(1)
    .map((day, i) => monthUtils.differenceInCalendarDays(day, days[i]))
    .sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length * 0.9)] ?? 0;
}

/**
 * Accounts quiet for much longer than usual, which is how an expired bank
 * connection looks: syncing works but brings nothing new.
 */
export function getStaleAccounts(
  { entries }: OutlookLedger,
  accounts: readonly OutlookAccount[],
  today: string,
) {
  const since = monthUtils.subDays(today, STALE_LOOKBACK_DAYS);

  return accounts
    .filter(account => account.isSynced)
    .flatMap(account => {
      const days = [
        ...new Set(
          entries
            .filter(
              ({ accountId, date }) =>
                accountId === account.id && date >= since && date <= today,
            )
            .map(({ date }) => date),
        ),
      ];
      if (days.length < STALE_MIN_ACTIVE_DAYS) {
        return [];
      }
      const last = days[days.length - 1];
      const longestUsual = Math.max(
        STALE_MIN_GAP_DAYS,
        getUsualGap(days) * STALE_GAP_RATIO,
      );
      return monthUtils.differenceInCalendarDays(today, last) > longestUsual
        ? [
            {
              accountId: account.id,
              name: account.name,
              lastTransactionDate: last,
            },
          ]
        : [];
    });
}
