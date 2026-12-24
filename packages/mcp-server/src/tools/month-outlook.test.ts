import { describeOutlookMonth } from './month-outlook';

vi.mock('@actual-app/api', () => ({
  utils: { integerToAmount: (cents: number) => cents / 100 },
}));

type OutlookMonth = Parameters<typeof describeOutlookMonth>[0];

const scenario = {
  income: 1580000,
  spending: 2093000,
  saved: -513000,
  cardBills: 531700,
  closingBalance: 563100,
};
const described = {
  income: 15800,
  spending: 20930,
  saved: -5130,
  card_bills: 5317,
  closing_balance: 5631,
};
const month: OutlookMonth = {
  month: '2026-12',
  kind: 'current',
  budgetFrom: null,
  incomeBudgeted: 1580000,
  spendingBudgeted: 1854600,
  cash: {
    opening: 0,
    incomeReceived: 0,
    incomeExpected: 0,
    bankSpent: 0,
    bankScheduled: 0,
    bankEstimated: 0,
    cardBillsPaid: 0,
    cardBillsDue: 0,
    otherTransfers: 0,
    current: 0,
  },
  projected: scenario,
  atPace: scenario,
  planned: scenario,
  margin: { closingBalance: 270700, spending: 150000 },
  bills: [],
};

describe('describeOutlookMonth', () => {
  it('gives both forecasts of a month that is not over', () => {
    expect(describeOutlookMonth(month)).toEqual({
      month: '2026-12',
      kind: 'current',
      at_recent_pace: {
        ...described,
        closing_balance_margin: 2707,
        spending_margin: 1500,
      },
      following_the_budget: described,
      income_budgeted: 15800,
      spending_budgeted: 18546,
    });
  });

  it('gives only what happened in a past month', () => {
    const past = describeOutlookMonth({
      ...month,
      kind: 'past',
      atPace: null,
      planned: null,
      margin: null,
    });

    expect(past).toMatchObject({ actual: described });
    expect(past).not.toHaveProperty('at_recent_pace');
    expect(past).not.toHaveProperty('following_the_budget');
  });
});
