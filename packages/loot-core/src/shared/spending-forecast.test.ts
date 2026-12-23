import {
  buildSpendingHistory,
  END_OF_MONTH,
  estimateSpending,
  getEstimateTotal,
  getForecastMargin,
  getTypicalSpending,
} from './spending-forecast';
import type { SpendingEntry } from './spending-forecast';

const MONTHS = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];

function monthly(
  categoryId: string,
  day: number,
  amounts: number[],
  accountId = 'bank',
): SpendingEntry[] {
  return amounts.map((amount, i) => ({
    month: MONTHS[i],
    day,
    amount,
    accountId,
    categoryId,
  }));
}

describe('estimateSpending', () => {
  it('expects only what usually comes after this day of the month', () => {
    const history = buildSpendingHistory(
      [
        ...monthly('rent', 10, [100, 100, 100, 100, 100]),
        ...monthly('food', 5, [40, 40, 40, 40, 40]),
        ...monthly('food', 25, [60, 60, 60, 60, 60]),
      ],
      MONTHS,
    );
    const estimate = estimateSpending({
      history,
      knownThrough: () => 20,
      budget: null,
    });

    expect(estimate.categories.get('rent')?.get('bank')).toBe(0);
    expect(estimate.categories.get('food')?.get('bank')).toBeCloseTo(60);
  });

  it('looks further back for an account that stopped syncing', () => {
    const history = buildSpendingHistory(
      [
        ...monthly('food', 15, [40, 40, 40, 40, 40], 'bank'),
        ...monthly('food', 15, [10, 10, 10, 10, 10], 'card'),
      ],
      MONTHS,
    );
    const estimate = estimateSpending({
      history,
      knownThrough: accountId => (accountId === 'bank' ? 10 : 20),
      budget: null,
    });

    expect(getEstimateTotal(estimate)).toBeCloseTo(40);
    expect(getEstimateTotal(estimate, id => id === 'card')).toBe(0);
  });

  it('counts recent months more', () => {
    const history = buildSpendingHistory(
      monthly('food', 15, [100, 100, 100, 100, 200]),
      MONTHS,
    );

    expect(getTypicalSpending(history, 'food')).toBeGreaterThan(120);
  });

  it('is pulled towards the budget', () => {
    const history = buildSpendingHistory(
      monthly('food', 15, [100, 100, 100, 100, 100]),
      MONTHS,
    );
    const estimate = estimateSpending({
      history,
      knownThrough: () => 0,
      budget: new Map([['food', 50]]),
    });
    const expected = getEstimateTotal(estimate);

    expect(expected).toBeGreaterThan(50);
    expect(expected).toBeLessThan(100);
  });

  it('pools what has no budget, so one big trip does not repeat', () => {
    const history = buildSpendingHistory(
      [
        ...monthly('trip', 15, [0, 0, 17000, 0, 0]),
        ...monthly('gifts', 15, [100, 300, 0, 200, 200]),
      ],
      MONTHS,
    );
    const estimate = estimateSpending({
      history,
      knownThrough: () => 0,
      budget: new Map([['food', 100]]),
    });

    expect(estimate.categories.size).toBe(0);
    expect(estimate.unplanned.get('bank')).toBeCloseTo(200);
  });
});

describe('getForecastMargin', () => {
  it('is zero for a perfectly regular history', () => {
    const history = buildSpendingHistory(
      monthly('rent', 10, [100, 100, 100, 100, 100]),
      MONTHS,
    );

    expect(getForecastMargin(history, () => 0)).toBe(0);
  });

  it('is how far off the estimate was in past months', () => {
    const history = buildSpendingHistory(
      monthly('food', 10, [100, 100, 100, 100, 250]),
      MONTHS,
    );

    expect(getForecastMargin(history, () => 0)).toBe(150);
    expect(getForecastMargin(history, () => END_OF_MONTH)).toBe(0);
  });

  it('is unknown without enough months', () => {
    const history = buildSpendingHistory([], MONTHS.slice(0, 3));

    expect(getForecastMargin(history, () => 0)).toBeNull();
  });
});
