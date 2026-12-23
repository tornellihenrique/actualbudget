import type { IntegerAmount } from './util';

/** A month's weight halves for every this many months of age. */
const HALF_LIFE_MONTHS = 3;
const MAX_HISTORY_MONTHS = 12;
/** How many months of history a budgeted amount is worth. */
const BUDGET_WEIGHT_MONTHS = 2;
const MIN_BACKTEST_HISTORY = 3;
const MARGIN_QUANTILE = 0.8;
const ACTIVE_SHARE = 0.5;

export const NO_CATEGORY = '';
/** Past the end of any month: nothing is left to spend. */
export const END_OF_MONTH = 31;

export type SpendingEntry = {
  month: string;
  day: number;
  /** Positive when spent, negative when refunded. */
  amount: IntegerAmount;
  accountId: string;
  categoryId: string;
};

/** The last day of the month each account's transactions are known through. */
export type KnownThrough = (accountId: string) => number;

export type SpendingEstimate = {
  /** Still to be spent, by category and then by account. */
  categories: Map<string, Map<string, number>>;
  /**
   * The same for categories that come and go or have no budget, by account.
   * No single one of them can be predicted, but together they are a usual
   * part of a month.
   */
  unplanned: Map<string, number>;
};

type CellKey = `${string}|${string}|${string}`;
type Cell = { categoryId: string; accountId: string };

export type SpendingHistory = {
  months: string[];
  cells: Cell[];
  getSpending: (cell: Cell, month: string, afterDay: number) => number;
};

export function buildSpendingHistory(
  entries: readonly SpendingEntry[],
  months: readonly string[],
): SpendingHistory {
  const wanted = new Set(months);
  const byKey = new Map<CellKey, SpendingEntry[]>();
  const cells = new Map<string, Cell>();

  for (const entry of entries) {
    if (!wanted.has(entry.month)) {
      continue;
    }
    const { categoryId, accountId, month } = entry;
    cells.set(`${categoryId}|${accountId}`, { categoryId, accountId });
    const key: CellKey = `${categoryId}|${accountId}|${month}`;
    const existing = byKey.get(key);
    if (existing) {
      existing.push(entry);
    } else {
      byKey.set(key, [entry]);
    }
  }

  return {
    months: [...months].sort(),
    cells: [...cells.values()],
    getSpending: ({ categoryId, accountId }, month, afterDay) =>
      (byKey.get(`${categoryId}|${accountId}|${month}`) ?? []).reduce(
        (sum, entry) => (entry.day > afterDay ? sum + entry.amount : sum),
        0,
      ),
  };
}

function getWeights(count: number) {
  return Array.from(
    { length: count },
    (_, index) => 0.5 ** ((count - 1 - index) / HALF_LIFE_MONTHS),
  );
}

function sum(values: Iterable<number>) {
  let total = 0;
  for (const value of values) {
    total += value;
  }
  return total;
}

function getWeightedMean(values: number[], weights: number[]) {
  const total = sum(weights);
  return total > 0
    ? values.reduce((acc, value, i) => acc + value * weights[i], 0) / total
    : 0;
}

function getWeightedMedian(values: number[], weights: number[]) {
  const pairs = values
    .map((value, i) => ({ value, weight: weights[i] }))
    .sort((a, b) => a.value - b.value);
  const half = sum(weights) / 2;
  let seen = 0;
  for (const { value, weight } of pairs) {
    seen += weight;
    if (seen >= half) {
      return value;
    }
  }
  return 0;
}

function getQuantile(values: number[], quantile: number) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(quantile * sorted.length) - 1] ?? 0;
}

/** Whether a category is part of a usual month, going by its latest ones. */
function isActive(totals: number[]) {
  const recent = totals.slice(-6);
  const spentMonths = recent.filter(total => total !== 0).length;
  return (
    spentMonths >= Math.max(1, recent.length * ACTIVE_SHARE) &&
    recent.slice(-2).some(total => total !== 0)
  );
}

export type EstimateOptions = {
  history: SpendingHistory;
  /** Months to learn from, oldest first. Defaults to all in the history. */
  months?: readonly string[];
  knownThrough: KnownThrough;
  /** Budgeted spending by category. Null when the month has no budget. */
  budget: ReadonlyMap<string, IntegerAmount> | null;
};

/**
 * What is usually still spent after this day of the month: the average over
 * the past months, recent ones counting more, pulled towards the budget.
 */
export function estimateSpending({
  history,
  months = history.months,
  knownThrough,
  budget,
}: EstimateOptions): SpendingEstimate {
  const used = months.slice(-MAX_HISTORY_MONTHS);
  const weights = getWeights(used.length);
  const categories = new Map<string, Map<string, number>>();
  const irregular: Cell[] = [];
  const byCategory = new Map<string, Cell[]>();

  for (const cell of history.cells) {
    const existing = byCategory.get(cell.categoryId);
    if (existing) {
      existing.push(cell);
    } else {
      byCategory.set(cell.categoryId, [cell]);
    }
  }

  for (const [categoryId, cells] of byCategory) {
    const totals = used.map(month =>
      sum(cells.map(cell => history.getSpending(cell, month, 0))),
    );
    const budgeted = budget?.get(categoryId) ?? 0;
    // Leaving a category out of the budget says not to count on it.
    if (budget ? budgeted <= 0 : !isActive(totals)) {
      irregular.push(...cells);
      continue;
    }

    const typical = getWeightedMean(totals, weights);
    const scale =
      budgeted > 0 && typical > 0
        ? getBlend(typical, sum(weights), budgeted) / typical
        : 1;
    categories.set(
      categoryId,
      new Map(
        cells.map(cell => [
          cell.accountId,
          scale *
            getWeightedMean(
              used.map(month =>
                history.getSpending(cell, month, knownThrough(cell.accountId)),
              ),
              weights,
            ),
        ]),
      ),
    );
  }

  return {
    categories,
    unplanned: estimateUnplanned(
      history,
      irregular,
      used,
      weights,
      knownThrough,
    ),
  };
}

function getBlend(typical: number, historyWeight: number, budgeted: number) {
  return (
    (typical * historyWeight + budgeted * BUDGET_WEIGHT_MONTHS) /
    (historyWeight + BUDGET_WEIGHT_MONTHS)
  );
}

function estimateUnplanned(
  history: SpendingHistory,
  cells: Cell[],
  months: readonly string[],
  weights: number[],
  knownThrough: KnownThrough,
) {
  const byAccount = new Map<string, number>();
  const monthTotals = months.map(month =>
    sum(
      cells.map(cell =>
        history.getSpending(cell, month, knownThrough(cell.accountId)),
      ),
    ),
  );
  const expected = Math.max(getWeightedMedian(monthTotals, weights), 0);

  for (const cell of cells) {
    const spent = getWeightedMean(
      months.map(month =>
        history.getSpending(cell, month, knownThrough(cell.accountId)),
      ),
      weights,
    );
    byAccount.set(
      cell.accountId,
      (byAccount.get(cell.accountId) ?? 0) + Math.max(spent, 0),
    );
  }
  const total = sum(byAccount.values());
  for (const [accountId, value] of byAccount) {
    byAccount.set(accountId, total > 0 ? (expected * value) / total : 0);
  }
  return byAccount;
}

export function getTypicalSpending(
  history: SpendingHistory,
  categoryId: string,
): IntegerAmount | null {
  const months = history.months.slice(-MAX_HISTORY_MONTHS);
  if (months.length === 0) {
    return null;
  }
  const cells = history.cells.filter(cell => cell.categoryId === categoryId);
  return Math.round(
    getWeightedMean(
      months.map(month =>
        sum(cells.map(cell => history.getSpending(cell, month, 0))),
      ),
      getWeights(months.length),
    ),
  );
}

/** How each category's spending splits between accounts. */
export function getAccountShares(
  history: SpendingHistory,
): Map<string, Map<string, number>> {
  const months = history.months.slice(-MAX_HISTORY_MONTHS);
  const weights = getWeights(months.length);
  const shares = new Map<string, Map<string, number>>();
  for (const cell of history.cells) {
    const byAccount = shares.get(cell.categoryId) ?? new Map<string, number>();
    byAccount.set(
      cell.accountId,
      getWeightedMean(
        months.map(month => history.getSpending(cell, month, 0)),
        weights,
      ),
    );
    shares.set(cell.categoryId, byAccount);
  }
  return shares;
}

export function getEstimateTotal(
  estimate: SpendingEstimate,
  accountFilter: (accountId: string) => boolean = () => true,
) {
  return sum(
    [...estimate.categories.values(), estimate.unplanned].flatMap(byAccount =>
      [...byAccount].flatMap(([accountId, value]) =>
        accountFilter(accountId) ? [value] : [],
      ),
    ),
  );
}

/**
 * Repeats the estimate for each past month using only the months before it,
 * and returns how far off it was in all but the worst 1 in 5.
 */
export function getForecastMargin(
  history: SpendingHistory,
  knownThrough: KnownThrough,
  accountFilter: (accountId: string) => boolean = () => true,
): IntegerAmount | null {
  const errors = history.months.slice(MIN_BACKTEST_HISTORY).map(month => {
    const estimate = estimateSpending({
      history,
      months: history.months.filter(other => other < month),
      knownThrough,
      budget: null,
    });
    const actual = sum(
      history.cells
        .filter(cell => accountFilter(cell.accountId))
        .map(cell =>
          history.getSpending(cell, month, knownThrough(cell.accountId)),
        ),
    );
    return Math.abs(getEstimateTotal(estimate, accountFilter) - actual);
  });
  return errors.length > 0
    ? Math.round(getQuantile(errors, MARGIN_QUANTILE))
    : null;
}
