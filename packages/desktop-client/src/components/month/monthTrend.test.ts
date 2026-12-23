import type {
  OutlookMonth,
  OutlookScenario,
} from '@actual-app/core/types/models';

import { getMonthsWithin, getTrendPoints } from './monthTrend';

function scenario(closingBalance: number): OutlookScenario {
  return { income: 0, spending: 0, saved: 0, cardBills: 0, closingBalance };
}

function makeMonth(
  month: string,
  kind: OutlookMonth['kind'],
  closing: number,
  planned: number | null = null,
): OutlookMonth {
  return {
    month,
    kind,
    budgetFrom: null,
    incomeBudgeted: 0,
    spendingBudgeted: 0,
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
    projected: scenario(closing),
    planned: planned == null ? null : scenario(planned),
    margin: kind === 'past' ? null : { closingBalance: 10, spending: 10 },
    bills: [],
  };
}

const MONTHS = [
  makeMonth('2026-10', 'past', 100),
  makeMonth('2026-11', 'past', 200),
  makeMonth('2026-12', 'current', 150, 180),
  makeMonth('2027-01', 'future', 120, 210),
];

it('joins the lines at the end of the last month that is over', () => {
  expect(getTrendPoints(MONTHS)).toEqual([
    {
      month: '2026-10',
      actual: 100,
      projected: null,
      range: null,
      planned: null,
    },
    {
      month: '2026-11',
      actual: 200,
      projected: 200,
      range: [200, 200],
      planned: 200,
    },
    {
      month: '2026-12',
      actual: null,
      projected: 150,
      range: [140, 160],
      planned: 180,
    },
    {
      month: '2027-01',
      actual: null,
      projected: 120,
      range: [110, 130],
      planned: 210,
    },
  ]);
});

it('keeps the months around the current one', () => {
  const months = getMonthsWithin(MONTHS, 1).map(({ month }) => month);

  expect(months).toEqual(['2026-11', '2026-12', '2027-01']);
});
