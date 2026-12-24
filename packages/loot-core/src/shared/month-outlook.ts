import type {
  CardSummary,
  MonthOutlook,
  OutlookCategory,
  OutlookCategoryInput,
  OutlookMonth,
  OutlookPace,
  OutlookScheduled,
  OutlookTransaction,
} from '#types/models';

import * as monthUtils from './months';
import {
  buildLedger,
  getCashFlow,
  getSpendingEntries,
  getStaleAccounts,
} from './outlook-ledger';
import type {
  LedgerEntry,
  OutlookAccount,
  OutlookLedger,
} from './outlook-ledger';
import {
  createBillTracker,
  getExtraFromBudget,
  getExtraFromEstimate,
  getKnownByCategory,
  projectMonth,
  sumBy,
  sumMap,
  toKnownSchedule,
  toOutlookBills,
  UNPLANNED,
} from './outlook-projection';
import type {
  BillTracker,
  ExtraSpending,
  KnownSpending,
  RestOfMonth,
  ScenarioMonth,
} from './outlook-projection';
import {
  buildSpendingHistory,
  END_OF_MONTH,
  estimateSpending,
  getAccountShares,
  getForecastMargin,
  getTypicalSpending,
  NO_CATEGORY,
} from './spending-forecast';
import type { SpendingEntry, SpendingHistory } from './spending-forecast';
import type { IntegerAmount } from './util';

/** Going over the budget by less than this is noise, not a warning. */
const OVER_RATIO = 1.02;
const AT_RISK_RATIO = 1.05;
const AT_RISK_MIN = 1000;

export type { OutlookAccount };

type BudgetByCategory = ReadonlyMap<string, IntegerAmount>;

export type OutlookInput = {
  today: string;
  /** The month to detail by category. */
  month: string;
  monthsBack: number;
  monthsAhead: number;
  /** The accounts on the budget, closed ones included. */
  accounts: readonly OutlookAccount[];
  categories: readonly OutlookCategoryInput[];
  transactions: readonly OutlookTransaction[];
  budgets: ReadonlyMap<string, BudgetByCategory>;
  /** Unpaid occurrences from this month on, card bill payments left out. */
  scheduled: readonly OutlookScheduled[];
  cards: readonly CardSummary[];
};

type MonthBudget = {
  from: string | null;
  income: BudgetByCategory;
  spending: BudgetByCategory;
};

/** Everything about one month the categories table needs. */
type MonthDetail = {
  budget: MonthBudget;
  /** Spent or received so far, by category. Both are positive. */
  actual: ReadonlyMap<string, number>;
  known: ReadonlyMap<string, number>;
  extra: ExtraSpending | null;
};

function toTotals<T>(
  items: readonly T[],
  getKey: (item: T) => string,
  getValue: (item: T) => number,
) {
  const result = new Map<string, number>();
  for (const item of items) {
    const key = getKey(item);
    result.set(key, (result.get(key) ?? 0) + getValue(item));
  }
  return result;
}

function createBudgetLookup({ budgets, categories }: OutlookInput) {
  const incomeIds = new Set(
    categories.filter(category => category.isIncome).map(({ id }) => id),
  );
  const months = [...budgets]
    .filter(([, budget]) => [...budget.values()].some(amount => amount !== 0))
    .map(([month]) => month)
    .sort();

  return (month: string): MonthBudget => {
    const from = months.filter(other => other <= month).at(-1);
    const entries = [...((from && budgets.get(from)) || [])];
    return {
      from: from ?? null,
      income: new Map(entries.filter(([id]) => incomeIds.has(id))),
      spending: new Map(entries.filter(([id]) => !incomeIds.has(id))),
    };
  };
}

const NO_BUDGET: MonthBudget = {
  from: null,
  income: new Map(),
  spending: new Map(),
};

function getPastMonth(
  month: string,
  input: OutlookInput,
  ledger: OutlookLedger,
  budget: MonthBudget,
): { outlook: OutlookMonth; detail: MonthDetail } {
  const entries = ledger.entries.filter(entry => entry.month === month);
  const actual = getActuals(entries);
  const income = sumEntries(entries, 'income');
  const spending = -sumEntries(entries, 'spending');
  const cash = getCashFlow(
    ledger,
    monthUtils.firstDayOfMonth(month),
    monthUtils.lastDayOfMonth(month),
  );

  return {
    outlook: {
      month,
      kind: 'past',
      budgetFrom: null,
      incomeBudgeted: sumMap(budget.income),
      spendingBudgeted: sumMap(budget.spending),
      cash,
      projected: {
        income,
        spending,
        saved: income - spending,
        cardBills: cash.cardBillsPaid,
        closingBalance: cash.current,
      },
      atPace: null,
      planned: null,
      margin: null,
      bills: toOutlookBills(month, input.cards, null, null),
    },
    detail: { budget, actual, known: new Map(), extra: null },
  };
}

function sumEntries(
  entries: readonly LedgerEntry[],
  kind: LedgerEntry['kind'],
) {
  return sumBy(
    entries.filter(entry => entry.kind === kind),
    entry => entry.amount,
  );
}

function getActuals(entries: readonly LedgerEntry[]) {
  return toTotals(
    entries.filter(({ kind }) => kind === 'income' || kind === 'spending'),
    entry => entry.categoryId ?? NO_CATEGORY,
    entry => (entry.kind === 'income' ? entry.amount : -entry.amount),
  );
}

function getRestOfMonth(
  month: string,
  input: OutlookInput,
  ledger: OutlookLedger,
  budget: MonthBudget,
): RestOfMonth & { actual: ReadonlyMap<string, number> } {
  const { today, categories, cards } = input;
  const isCurrent = month === monthUtils.getMonth(today);
  const incomeIds = new Set(
    categories.filter(category => category.isIncome).map(({ id }) => id),
  );
  const monthStart = monthUtils.firstDayOfMonth(month);
  const entries = ledger.entries.filter(entry => entry.month === month);
  const past = entries.filter(entry => entry.date <= today);
  const scheduled = input.scheduled.filter(
    ({ date }) => monthUtils.getMonth(date) === month,
  );
  const isIncome = ({ categoryId, amount }: OutlookScheduled) =>
    categoryId ? incomeIds.has(categoryId) : amount > 0;

  const known: KnownSpending[] = [
    ...entries
      .filter(entry => entry.kind === 'spending' && entry.date > today)
      .map((entry): KnownSpending => ({
        categoryId: entry.categoryId ?? NO_CATEGORY,
        accountId: entry.accountId,
        date: entry.date,
        amount: -entry.amount,
        source: 'transaction',
      })),
    ...scheduled.filter(item => !isIncome(item)).map(toKnownSchedule),
  ];

  const actual = getActuals(past);
  const incomeKnown = toTotals(
    [
      ...entries.filter(({ kind, date }) => kind === 'income' && date > today),
      ...scheduled.filter(isIncome),
    ],
    ({ categoryId }) => categoryId ?? NO_CATEGORY,
    ({ amount }) => amount,
  );
  const incomeExpected = sumBy(
    [...new Set([...budget.income.keys(), ...incomeKnown.keys()])],
    id =>
      Math.max(
        (budget.income.get(id) ?? 0) - (actual.get(id) ?? 0),
        incomeKnown.get(id) ?? 0,
        0,
      ),
  );

  return {
    month,
    startDay: isCurrent
      ? monthUtils.getDay(today) + 1
      : monthUtils.getDay(monthStart),
    actual,
    spent: new Map([...actual].filter(([id]) => !incomeIds.has(id))),
    known,
    incomeReceived: sumEntries(past, 'income'),
    incomeExpected,
    cash: getCashFlow(ledger, monthStart, isCurrent ? today : monthStart),
    unmatchedPayments: isCurrent
      ? sumBy(cards, card =>
          sumBy(card.unmatchedPayments, ({ date, amount }) =>
            date >= monthStart && date <= today ? amount : 0,
          ),
        )
      : 0,
  };
}

/** One way the months ahead could go, carried from each into the next. */
type OutlookPath = { tracker: BillTracker; opening: IntegerAmount };

function createPath(cards: readonly CardSummary[]): OutlookPath {
  return { tracker: createBillTracker(cards), opening: 0 };
}

/** The current month as it is expected to end, to learn from for later ones. */
function completeMonth(
  { month, known }: RestOfMonth,
  extra: ExtraSpending,
): SpendingEntry[] {
  return [
    ...known.flatMap(({ source, categoryId, accountId, amount }) =>
      source === 'schedule' && accountId
        ? [{ month, day: END_OF_MONTH, categoryId, accountId, amount }]
        : [],
    ),
    ...[...extra].flatMap(([categoryId, byAccount]) =>
      categoryId === UNPLANNED
        ? []
        : [...byAccount].map(([accountId, amount]) => ({
            month,
            day: END_OF_MONTH,
            categoryId,
            accountId,
            amount,
          })),
    ),
  ];
}

function getPace(
  isIncome: boolean,
  budgeted: number,
  sure: number,
  projected: number,
): OutlookPace {
  if (isIncome) {
    return 'on-track';
  }
  if (budgeted <= 0) {
    return sure > 0 ? 'unbudgeted' : 'on-track';
  }
  if (sure > budgeted * OVER_RATIO) {
    return 'over';
  }
  return projected > budgeted * AT_RISK_RATIO &&
    projected - budgeted > AT_RISK_MIN
    ? 'at-risk'
    : 'on-track';
}

function describeCategories(
  { budget, actual, known, extra }: MonthDetail,
  { categories }: OutlookInput,
  history: SpendingHistory,
): OutlookCategory[] {
  const uncategorized: Omit<OutlookCategoryInput, 'groupId'> & {
    groupId: null;
  } = {
    id: NO_CATEGORY,
    name: '',
    groupId: null,
    groupName: '',
    isIncome: false,
  };

  return [...categories, uncategorized].flatMap(category => {
    const { id, isIncome } = category;
    const budgeted = (isIncome ? budget.income : budget.spending).get(id) ?? 0;
    const spent = actual.get(id) ?? 0;
    const committed =
      isIncome && extra
        ? Math.max(budgeted - spent, known.get(id) ?? 0, 0)
        : (known.get(id) ?? 0);
    const projected = Math.round(
      spent + committed + (isIncome ? 0 : sumMap(extra?.get(id))),
    );
    if (!budgeted && !spent && !projected) {
      return [];
    }

    return [
      {
        ...category,
        id: id === NO_CATEGORY ? null : id,
        budgeted,
        spent,
        committed,
        projected,
        typical: isIncome ? null : getTypicalSpending(history, id),
        pace: getPace(isIncome, budgeted, spent + committed, projected),
      },
    ];
  });
}

function getAllowance(
  rest: RestOfMonth,
  budgetExtra: ExtraSpending,
): MonthOutlook['allowance'] {
  const lastDay = monthUtils.getDay(monthUtils.lastDayOfMonth(rest.month));
  // Today still counts as a day to spend on.
  const days = lastDay - rest.startDay + 2;
  const left = Math.round(sumBy([...budgetExtra.values()], sumMap));
  return { left, days, perDay: Math.round(left / days) };
}

/**
 * The months around today, seen as money in the bank at the end of each one:
 * what happened, where this month is heading at the recent pace, and what the
 * budget makes of the ones after it.
 */
export function getMonthOutlook(input: OutlookInput): MonthOutlook {
  const { today, month: focusMonth, accounts, cards } = input;
  const currentMonth = monthUtils.getMonth(today);
  const ledger = buildLedger(input);
  const getBudget = createBudgetLookup(input);
  const staleAccounts = getStaleAccounts(ledger, accounts, today);
  const details = new Map<string, MonthDetail>();

  const firstMonth = [
    ledger.firstFullMonth,
    monthUtils.subMonths(currentMonth, input.monthsBack),
  ].reduce((a, b) => (a > b ? a : b));
  const pastMonths =
    firstMonth < currentMonth ? monthUtils.range(firstMonth, currentMonth) : [];
  const past = pastMonths.map(month => {
    const budget = getBudget(month);
    const { outlook, detail } = getPastMonth(
      month,
      input,
      ledger,
      budget.from === month ? budget : NO_BUDGET,
    );
    details.set(month, detail);
    return outlook;
  });

  const spending = getSpendingEntries(ledger.entries);
  const historyMonths =
    ledger.firstFullMonth < currentMonth
      ? monthUtils.range(ledger.firstFullMonth, currentMonth)
      : [];
  const history = buildSpendingHistory(spending, historyMonths);
  const shares = getAccountShares(history);
  const bankAccountId =
    accounts.find(account => !account.isCard)?.id ?? NO_CATEGORY;

  const lastDates = new Map(
    staleAccounts.map(account => [
      account.accountId,
      account.lastTransactionDate,
    ]),
  );
  const isMonthOver = today === monthUtils.lastDayOfMonth(today);
  function knownThroughToday(accountId: string) {
    const date = lastDates.get(accountId) ?? today;
    if (date < monthUtils.firstDayOfMonth(today)) {
      return 0;
    }
    return isMonthOver && date === today
      ? END_OF_MONTH
      : monthUtils.getDay(date);
  }

  const cardIds = new Set(cards.map(card => card.accountId));
  const isBank = (accountId: string) => !cardIds.has(accountId);
  const restMargin = getForecastMargin(history, knownThroughToday);
  const bankMargin = getForecastMargin(history, knownThroughToday, isBank);
  const monthMargin = getForecastMargin(history, () => 0);

  const pacePath = createPath(cards);
  const budgetPath = createPath(cards);
  let learned = history;
  let unplanned = 0;
  let allowance: MonthOutlook['allowance'] = null;

  const ahead = monthUtils
    .rangeInclusive(
      currentMonth,
      monthUtils.addMonths(currentMonth, input.monthsAhead),
    )
    .map((month, index): OutlookMonth => {
      const isCurrent = index === 0;
      const budget = getBudget(month);
      const rest = getRestOfMonth(month, input, ledger, budget);
      const hasBudget = budget.from != null;
      const countsUnplanned = isCurrent || !hasBudget;
      const estimate = estimateSpending({
        history: learned,
        knownThrough: isCurrent ? knownThroughToday : () => 0,
        budget: hasBudget ? budget.spending : null,
      });
      const paceExtra = getExtraFromEstimate(
        rest,
        // A later month's budget already says which one-offs to expect. Past
        // ones, like a trip or a loan, would otherwise repeat every month.
        countsUnplanned ? estimate : { ...estimate, unplanned: new Map() },
        bankAccountId,
      );
      const budgetExtra = getExtraFromBudget(
        rest,
        budget.spending,
        shares,
        bankAccountId,
      );

      function advance(path: OutlookPath, extra: ExtraSpending) {
        path.tracker.addPurchases(rest, extra);
        const result = projectMonth({
          rest,
          extra,
          opening: path.opening,
          cards,
          tracker: path.tracker,
          isCurrent,
        });
        path.opening = result.scenario.closingBalance;
        return result;
      }
      const atPace = advance(pacePath, paceExtra);
      let planned: ScenarioMonth | null = null;
      if (isCurrent) {
        planned = hasBudget ? advance(createPath(cards), budgetExtra) : null;
        // Later months follow the budget from where this one is heading.
        advance(budgetPath, paceExtra);
      } else if (hasBudget) {
        planned = advance(budgetPath, budgetExtra);
      }
      const expected = isCurrent ? atPace : (planned ?? atPace);

      if (isCurrent) {
        allowance = hasBudget ? getAllowance(rest, budgetExtra) : null;
        learned = buildSpendingHistory(
          [...spending, ...completeMonth(rest, paceExtra)],
          [...historyMonths, month],
        );
      }
      if (month === focusMonth) {
        unplanned = Math.round(sumMap(paceExtra.get(UNPLANNED)));
      }
      details.set(month, {
        budget,
        actual: rest.actual,
        known: getKnownByCategory(rest.known),
        extra: paceExtra,
      });

      return {
        month,
        kind: isCurrent ? 'current' : 'future',
        budgetFrom: budget.from === month ? null : budget.from,
        incomeBudgeted: sumMap(budget.income),
        spendingBudgeted: sumMap(budget.spending),
        cash: expected.cash,
        projected: expected.scenario,
        atPace: atPace.scenario,
        planned: planned?.scenario ?? null,
        margin:
          !countsUnplanned ||
          restMargin == null ||
          bankMargin == null ||
          monthMargin == null
            ? null
            : {
                spending: isCurrent ? restMargin : monthMargin,
                closingBalance: Math.round(
                  Math.hypot(bankMargin, monthMargin * Math.sqrt(index)),
                ),
              },
        bills: toOutlookBills(
          month,
          cards,
          expected.bills,
          planned?.bills ?? null,
        ),
      };
    });

  const detail = details.get(focusMonth);
  return {
    today,
    month: focusMonth,
    months: [...past, ...ahead],
    categories: detail ? describeCategories(detail, input, history) : [],
    unplanned,
    allowance,
    staleAccounts,
  };
}
