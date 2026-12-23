import type { CardBill, CardSummary } from '@actual-app/core/types/models';

import { getUpcomingBills } from './upcomingBills';

function makeCard(accountId: string, totals: Record<string, number>) {
  const bills = Object.entries(totals).map(
    ([month, total]) =>
      ({
        accountId,
        month,
        total,
        dueDate: `${month}-10`,
        closingDate: `${month}-03`,
        status: 'future',
        paid: 0,
        remaining: total,
        minimumPayment: null,
        installments: total,
        unexplained: 0,
        transactionIds: [],
        paymentIds: [],
      }) satisfies CardBill,
  );
  return {
    accountId,
    name: accountId,
    brand: null,
    level: null,
    settings: {},
    creditLimit: null,
    owed: 0,
    availableLimit: null,
    closingDay: 3,
    dueDay: 10,
    bills,
    plans: [],
    unmatchedPayments: [],
  } satisfies CardSummary;
}

it('lines up the bills of every card by month', () => {
  const { months, rows, totals } = getUpcomingBills(
    [
      makeCard('a', { '2026-11': 900, '2026-12': 100, '2027-02': 50 }),
      makeCard('b', { '2027-01': 30, '2027-02': 20 }),
    ],
    '2026-12',
  );

  expect(months.slice(0, 3)).toEqual(['2026-12', '2027-01', '2027-02']);
  expect(months).toHaveLength(6);
  expect(rows.map(({ bills }) => bills.map(bill => bill?.total))).toEqual([
    [100, undefined, 50, undefined, undefined, undefined],
    [undefined, 30, 20, undefined, undefined, undefined],
  ]);
  expect(totals).toEqual([100, 30, 70, 0, 0, 0]);
});

it('reaches the last installment, up to a year ahead', () => {
  const { months } = getUpcomingBills(
    [makeCard('a', { '2027-08': 10 })],
    '2026-12',
  );
  const { months: longest } = getUpcomingBills(
    [makeCard('a', { '2029-08': 10 })],
    '2026-12',
  );

  expect(months.at(-1)).toBe('2027-08');
  expect(longest).toHaveLength(12);
});
