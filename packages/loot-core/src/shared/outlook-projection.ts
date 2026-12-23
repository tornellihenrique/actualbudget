import type {
  CardSummary,
  OutlookBill,
  OutlookCashFlow,
  OutlookScenario,
  OutlookScheduled,
} from '#types/models';

import { findBill, getBillMonth } from './card-bills';
import * as monthUtils from './months';
import { NO_CATEGORY } from './spending-forecast';
import type { SpendingEstimate } from './spending-forecast';
import type { IntegerAmount } from './util';

type AmountMap = ReadonlyMap<string, number>;

/** What is certain about the rest of a month. Money out is positive. */
export type KnownSpending = {
  categoryId: string;
  /** Null when a schedule names no account, which counts as the bank. */
  accountId: string | null;
  date: string;
  amount: IntegerAmount;
  source: 'transaction' | 'schedule';
};

export type RestOfMonth = {
  month: string;
  /** First day of the month still to come. */
  startDay: number;
  /** Spent so far, by category. */
  spent: AmountMap;
  known: readonly KnownSpending[];
  incomeReceived: IntegerAmount;
  incomeExpected: IntegerAmount;
  cash: OutlookCashFlow;
  /** Card payments the bank accounts don't show yet. */
  unmatchedPayments: IntegerAmount;
};

/** Spending still to come beyond what is known, by category and account. */
export type ExtraSpending = Map<string, Map<string, number>>;

export type ScenarioMonth = {
  scenario: OutlookScenario;
  cash: OutlookCashFlow;
  bills: Map<string, IntegerAmount>;
};

export function sumMap(map: AmountMap | undefined) {
  let total = 0;
  for (const value of map?.values() ?? []) {
    total += value;
  }
  return total;
}

export function sumBy<T>(items: readonly T[], getValue: (item: T) => number) {
  return items.reduce((total, item) => total + getValue(item), 0);
}

export function getKnownByCategory(known: readonly KnownSpending[]) {
  const result = new Map<string, number>();
  for (const { categoryId, amount } of known) {
    result.set(categoryId, (result.get(categoryId) ?? 0) + amount);
  }
  return result;
}

function distribute(amount: number, shares: AmountMap, fallback: string) {
  const positive = [...shares].filter(([, value]) => value > 0);
  const total = positive.reduce((acc, [, value]) => acc + value, 0);
  return total > 0
    ? new Map(positive.map(([id, value]) => [id, (amount * value) / total]))
    : new Map([[fallback, amount]]);
}

/** At the recent pace: the estimate, less the part already known about. */
export function getExtraFromEstimate(
  { known }: Pick<RestOfMonth, 'known'>,
  estimate: SpendingEstimate,
  bankAccountId: string,
): ExtraSpending {
  const knownByCategory = getKnownByCategory(known);
  const extra: ExtraSpending = new Map();

  for (const [categoryId, byAccount] of estimate.categories) {
    const expected = sumMap(byAccount);
    const rest = expected - (knownByCategory.get(categoryId) ?? 0);
    if (rest > 0) {
      extra.set(categoryId, distribute(rest, byAccount, bankAccountId));
    }
  }

  // Unplanned spending has no category of its own to be compared with, so
  // whatever is known in the categories left out counts against it.
  const knownElsewhere = [...knownByCategory]
    .filter(([categoryId]) => !estimate.categories.has(categoryId))
    .reduce((total, [, amount]) => total + Math.max(amount, 0), 0);
  const unplanned = sumMap(estimate.unplanned) - knownElsewhere;
  if (unplanned > 0) {
    extra.set(
      UNPLANNED,
      distribute(unplanned, estimate.unplanned, bankAccountId),
    );
  }
  return extra;
}

export const UNPLANNED = 'unplanned';

/** Following the budget: exactly what is left of each category's budget. */
export function getExtraFromBudget(
  { known, spent }: Pick<RestOfMonth, 'known' | 'spent'>,
  budget: AmountMap,
  shares: ReadonlyMap<string, AmountMap>,
  bankAccountId: string,
): ExtraSpending {
  const knownByCategory = getKnownByCategory(known);
  const extra: ExtraSpending = new Map();

  for (const [categoryId, budgeted] of budget) {
    const rest =
      budgeted -
      (spent.get(categoryId) ?? 0) -
      (knownByCategory.get(categoryId) ?? 0);
    if (rest > 0) {
      extra.set(
        categoryId,
        distribute(rest, shares.get(categoryId) ?? new Map(), bankAccountId),
      );
    }
  }
  return extra;
}

export type BillTracker = {
  addPurchases: (rest: RestOfMonth, extra: ExtraSpending) => void;
  /** Purchases still to come that go on a card's bill. */
  getUpcoming: (accountId: string, month: string) => number;
};

/** Puts future card purchases on the bill each day's spending falls in. */
export function createBillTracker(cards: readonly CardSummary[]): BillTracker {
  const upcoming = new Map<string, number>();

  function addTo(card: CardSummary, date: string, amount: number) {
    const key = `${card.accountId}|${getBillMonth(card, date)}`;
    upcoming.set(key, (upcoming.get(key) ?? 0) + amount);
  }

  return {
    addPurchases({ month, startDay, known }, extra) {
      const lastDay = monthUtils.getDay(monthUtils.lastDayOfMonth(month));
      const firstDay = Math.min(startDay, lastDay);
      const days = lastDay - firstDay + 1;

      for (const card of cards) {
        for (const { accountId, date, amount, source } of known) {
          if (accountId === card.accountId && source === 'schedule') {
            addTo(card, date, amount);
          }
        }

        const total = [...extra.values()].reduce(
          (sum, byAccount) => sum + (byAccount.get(card.accountId) ?? 0),
          0,
        );
        for (let day = firstDay; day <= lastDay; day++) {
          const date = `${month}-${String(day).padStart(2, '0')}`;
          addTo(card, date, total / days);
        }
      }
    },
    getUpcoming: (accountId, month) =>
      upcoming.get(`${accountId}|${month}`) ?? 0,
  };
}

export function projectMonth({
  rest,
  extra,
  opening,
  cards,
  tracker,
  isCurrent,
}: {
  rest: RestOfMonth;
  extra: ExtraSpending;
  /** The balance the month starts from, for months that haven't started. */
  opening: IntegerAmount;
  cards: readonly CardSummary[];
  tracker: BillTracker;
  isCurrent: boolean;
}): ScenarioMonth {
  const cardIds = new Set(cards.map(card => card.accountId));
  const bankKnown = rest.known.filter(
    ({ accountId }) => accountId == null || !cardIds.has(accountId),
  );
  const bankScheduled = sumBy(bankKnown, ({ amount }) => amount);
  const bankEstimated = sumBy([...extra.values()], byAccount =>
    sumBy([...byAccount], ([accountId, amount]) =>
      cardIds.has(accountId) ? 0 : amount,
    ),
  );

  const bills = new Map<string, IntegerAmount>();
  let billsDue = 0;
  for (const card of cards) {
    const upcoming = tracker.getUpcoming(card.accountId, rest.month);
    const bill = findBill(card, rest.month);
    bills.set(card.accountId, Math.round((bill?.total ?? 0) + upcoming));
    billsDue += (bill?.remaining ?? 0) + upcoming;
    if (isCurrent) {
      billsDue += sumBy(card.bills, ({ month, remaining }) =>
        month < rest.month ? remaining : 0,
      );
    }
  }

  const spending =
    sumMap(rest.spent) +
    sumBy(rest.known, ({ amount }) => amount) +
    sumBy([...extra.values()], sumMap);
  const income = rest.incomeReceived + rest.incomeExpected;
  const cardBillsDue = Math.round(billsDue) + rest.unmatchedPayments;

  const cash: OutlookCashFlow = {
    ...rest.cash,
    ...(isCurrent ? {} : { opening, current: opening }),
    incomeExpected: rest.incomeExpected,
    bankScheduled: Math.round(bankScheduled),
    bankEstimated: Math.round(bankEstimated),
    cardBillsDue,
  };

  return {
    bills,
    cash,
    scenario: {
      income,
      spending: Math.round(spending),
      saved: income - Math.round(spending),
      cardBills: cash.cardBillsPaid + cardBillsDue,
      closingBalance:
        cash.current +
        cash.incomeExpected -
        cash.bankScheduled -
        cash.bankEstimated -
        cash.cardBillsDue,
    },
  };
}

export function toKnownSchedule({
  date,
  amount,
  accountId,
  categoryId,
}: OutlookScheduled): KnownSpending {
  return {
    date,
    accountId,
    amount: -amount,
    categoryId: categoryId ?? NO_CATEGORY,
    source: 'schedule',
  };
}

export function toOutlookBills(
  month: string,
  cards: readonly CardSummary[],
  projected: AmountMap | null,
  planned: AmountMap | null,
): OutlookBill[] {
  return cards.flatMap(card => {
    const bill = findBill(card, month);
    const known = bill?.total ?? 0;
    const result: OutlookBill = {
      accountId: card.accountId,
      month,
      status: bill?.status ?? 'future',
      dueDate:
        bill?.dueDate ?? `${month}-${String(card.dueDay).padStart(2, '0')}`,
      known,
      paid: bill?.paid ?? 0,
      projected: projected?.get(card.accountId) ?? known,
      planned: planned?.get(card.accountId) ?? known,
    };
    return result.known || result.projected || result.planned ? [result] : [];
  });
}
