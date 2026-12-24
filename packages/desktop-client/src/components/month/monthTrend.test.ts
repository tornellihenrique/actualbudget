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
  { planned, atPace }: { planned?: number; atPace?: number } = {},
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
    atPace: atPace == null ? null : scenario(atPace),
    planned: planned == null ? null : scenario(planned),
    margin: kind === 'current' ? { closingBalance: 10, spending: 10 } : null,
    bills: [],
  };
}

const MONTHS = [
  makeMonth('2026-10', 'past', 100),
  makeMonth('2026-11', 'past', 200),
  makeMonth('2026-12', 'current', 150, { planned: 180, atPace: 150 }),
  makeMonth('2027-01', 'future', 210, { planned: 210, atPace: 120 }),
];

it('joins the lines at the end of the last month that is over', () => {
  expect(getTrendPoints(MONTHS)).toEqual([
    {
      month: '2026-10',
      actual: 100,
      projected: null,
      range: null,
      atPace: null,
      isBudgeted: false,
    },
    {
      month: '2026-11',
      actual: 200,
      projected: 200,
      range: [200, 200],
      atPace: null,
      isBudgeted: false,
    },
    {
      month: '2026-12',
      actual: null,
      projected: 150,
      range: [140, 160],
      atPace: 150,
      isBudgeted: false,
    },
    {
      month: '2027-01',
      actual: null,
      projected: 210,
      range: null,
      atPace: 120,
      isBudgeted: true,
    },
  ]);
});

it('leaves the recent pace out when nothing follows a budget', () => {
  const months = [
    makeMonth('2026-12', 'current', 150, { atPace: 150 }),
    makeMonth('2027-01', 'future', 120, { atPace: 120 }),
  ];

  expect(getTrendPoints(months).map(({ atPace }) => atPace)).toEqual([
    null,
    null,
  ]);
});

it('keeps the months around the current one', () => {
  const months = getMonthsWithin(MONTHS, 1).map(({ month }) => month);

  expect(months).toEqual(['2026-11', '2026-12', '2027-01']);
});
