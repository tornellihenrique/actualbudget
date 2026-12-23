import type { CardTransaction, ReportedCardBill } from '#types/models';

import {
  findBill,
  getActivePlans,
  getBillMonth,
  getCardSummary,
  getCurrentBill,
  getOpenBill,
} from './card-bills';
import type { CardInput } from './card-bills';

const TODAY = '2026-12-23';

let nextId = 0;

function purchase(
  date: string,
  amount: number,
  extra: Partial<CardTransaction> = {},
): CardTransaction {
  return {
    id: `t${nextId++}`,
    date,
    amount: -amount,
    categoryId: 'food',
    description: 'STORE',
    isTransfer: false,
    isStartingBalance: false,
    billId: null,
    billMonth: null,
    installment: null,
    ...extra,
  };
}

function payment(date: string, amount: number, extra = {}) {
  return purchase(date, -amount, {
    categoryId: null,
    description: 'PAGAMENTO ON LINE',
    isTransfer: true,
    ...extra,
  });
}

function reportedBill(
  dueDate: string,
  total: number | null,
  extra: Partial<ReportedCardBill> = {},
): ReportedCardBill {
  return {
    id: `bill-${dueDate.slice(0, 7)}`,
    dueDate,
    closingDate: null,
    total,
    minimumPayment: null,
    ...extra,
  };
}

function getSummary(
  transactions: CardTransaction[],
  {
    bills = [],
    ...input
  }: Partial<CardInput> & { bills?: ReportedCardBill[] } = {},
) {
  return getCardSummary(
    {
      accountId: 'card',
      name: 'Card',
      settings: {},
      reported: { brand: null, level: null, creditLimit: null, bills },
      transactions,
      ...input,
    },
    TODAY,
  );
}

describe('getCardSummary', () => {
  it('puts purchases on bills by the closing day when the bank says nothing', () => {
    const card = getSummary(
      [
        purchase('2026-12-04', 1000),
        purchase('2026-12-05', 2000),
        purchase('2026-12-20', 3000),
      ],
      { settings: { closingDay: 5, dueDay: 12 } },
    );

    expect(findBill(card, '2026-12')).toMatchObject({
      total: 1000,
      closingDate: '2026-12-05',
      dueDate: '2026-12-12',
    });
    expect(getOpenBill(card)).toMatchObject({ month: '2027-01', total: 5000 });
  });

  it('closes in the month before when the due day comes first', () => {
    const card = getSummary(
      [purchase('2026-11-24', 1000), purchase('2026-11-25', 2000)],
      { settings: { closingDay: 25, dueDay: 3 } },
    );

    expect(findBill(card, '2026-12')?.total).toBe(1000);
    expect(findBill(card, '2027-01')?.total).toBe(2000);
  });

  it('trusts the bill the bank put a purchase on over its date', () => {
    const card = getSummary(
      [
        // The stored date is wrong; the bill is not.
        purchase('2028-01-15', 58075, {
          billId: 'bill-2027-05',
          installment: { number: 10, total: 10 },
        }),
      ],
      { bills: [reportedBill('2027-05-12', null)] },
    );

    expect(findBill(card, '2027-05')).toMatchObject({
      total: 58075,
      installments: 58075,
      status: 'future',
    });
  });

  it('ignores a forecast month whose bill had closed before the purchase', () => {
    const card = getSummary(
      [
        purchase('2026-07-20', 1000, { billMonth: '2026-07' }),
        purchase('2026-07-02', 2000, { billMonth: '2026-07' }),
      ],
      { settings: { closingDay: 3, dueDay: 10 } },
    );

    expect(findBill(card, '2026-07')?.total).toBe(2000);
    expect(findBill(card, '2026-08')?.total).toBe(1000);
  });

  it('learns the closing day from the bills purchases were on', () => {
    const card = getSummary(
      [
        purchase('2026-10-01', 100, { billMonth: '2026-10' }),
        purchase('2026-10-03', 100, { billMonth: '2026-11' }),
        purchase('2026-11-02', 100, { billMonth: '2026-11' }),
        purchase('2026-11-03', 100, { billMonth: '2026-12' }),
        purchase('2026-12-02', 100, { billMonth: '2026-12' }),
        purchase('2026-12-03', 100, { billMonth: '2027-01' }),
      ],
      { bills: [reportedBill('2026-11-10', 200)] },
    );

    expect(card.dueDay).toBe(10);
    expect(card.closingDay).toBe(3);
  });

  it("uses the bank's total for closed bills and says what it can't explain", () => {
    const card = getSummary([purchase('2026-11-20', 9000)], {
      settings: { closingDay: 5 },
      bills: [reportedBill('2026-12-12', 10000, { minimumPayment: 1500 })],
    });

    expect(findBill(card, '2026-12')).toMatchObject({
      total: 10000,
      unexplained: 1000,
      minimumPayment: 1500,
    });
  });

  it('counts the open bill from the purchases, not from a late bank total', () => {
    const card = getSummary([purchase('2026-12-20', 9000)], {
      settings: { closingDay: 5 },
      bills: [reportedBill('2027-01-12', 5000)],
    });

    expect(getOpenBill(card)?.total).toBe(9000);
  });

  it('leaves the starting balance out of the bills', () => {
    const card = getSummary([
      purchase('2026-12-20', 1000),
      purchase('2026-12-15', 99999, { isStartingBalance: true }),
    ]);

    expect(card.owed).toBe(1000);
  });

  it('takes refunds off the bill', () => {
    const card = getSummary([
      purchase('2026-12-20', 1000),
      purchase('2026-12-21', -400),
    ]);

    expect(getOpenBill(card)?.total).toBe(600);
  });
});

describe('payments', () => {
  const settings = { closingDay: 5, dueDay: 12 };
  const purchases = [
    purchase('2026-10-20', 1000),
    purchase('2026-11-20', 2000),
    purchase('2026-12-20', 3000),
  ];

  it('settles the last closed bill', () => {
    const card = getSummary(
      [...purchases, payment('2026-11-10', 1000), payment('2026-12-11', 2000)],
      { settings },
    );

    expect(card.bills.map(({ month, status }) => [month, status])).toEqual([
      ['2026-11', 'paid'],
      ['2026-12', 'paid'],
      ['2027-01', 'open'],
    ]);
    expect(getCurrentBill(card)?.month).toBe('2027-01');
    expect(card.owed).toBe(3000);
  });

  it('asks for what is left of a partly paid bill', () => {
    const card = getSummary(
      [...purchases, payment('2026-11-10', 1000), payment('2026-12-11', 500)],
      { settings },
    );

    expect(getCurrentBill(card)).toMatchObject({
      month: '2026-12',
      status: 'overdue',
      paid: 500,
      remaining: 1500,
    });
  });

  it('rolls an old unpaid bill over instead of asking for it forever', () => {
    const card = getSummary([...purchases, payment('2026-12-11', 2000)], {
      settings,
    });

    expect(findBill(card, '2026-11')).toMatchObject({
      status: 'rolled-over',
      remaining: 0,
    });
    expect(findBill(card, '2026-12')?.status).toBe('paid');
  });

  it('puts what is paid ahead on the open bill', () => {
    const card = getSummary(
      [...purchases, payment('2026-11-10', 1000), payment('2026-12-21', 2500)],
      { settings },
    );

    expect(findBill(card, '2026-12')?.status).toBe('paid');
    expect(getOpenBill(card)).toMatchObject({ paid: 500, remaining: 2500 });
  });

  it('counts bills from before the account was added as paid', () => {
    const card = getSummary(
      [purchase('2026-11-15', 1, { isStartingBalance: true }), ...purchases],
      { settings, bills: [reportedBill('2026-09-12', 7000)] },
    );

    expect(findBill(card, '2026-09')).toMatchObject({
      status: 'paid',
      paid: 7000,
    });
  });

  it('recognizes a payment not linked to a bank account', () => {
    const card = getSummary(
      [...purchases, payment('2026-12-11', 2000, { isTransfer: false })],
      { settings },
    );

    expect(findBill(card, '2026-12')?.status).toBe('paid');
    expect(card.unmatchedPayments).toMatchObject([
      { date: '2026-12-11', amount: 2000 },
    ]);
  });
});

describe('installment plans', () => {
  function installments(count: number, firstMonth: number, amount: number) {
    return Array.from({ length: count }, (_, i) =>
      purchase(`2026-${String(firstMonth + i).padStart(2, '0')}-10`, amount, {
        description: `SHOP  0${i + 1}/0${count}`,
        installment: { number: i + 1, total: count },
      }),
    );
  }

  it('groups the installments of a purchase and counts what is left', () => {
    const card = getSummary(installments(4, 9, 5000), {
      settings: { closingDay: 5, dueDay: 12 },
    });

    expect(card.plans).toHaveLength(1);
    expect(card.plans[0]).toMatchObject({
      description: 'SHOP',
      total: 4,
      firstMonth: '2026-10',
      lastMonth: '2027-01',
      remainingCount: 1,
      remainingAmount: 5000,
    });
  });

  it('tells apart two purchases at the same shop on the same day', () => {
    const card = getSummary([
      ...installments(2, 11, 10000),
      ...installments(2, 11, 20648),
    ]);

    expect(card.plans).toHaveLength(2);
    expect(getActivePlans(card)).toHaveLength(2);
  });
});

describe('getBillMonth', () => {
  it('goes on past the last known bill', () => {
    const card = getSummary([purchase('2026-12-20', 1000)], {
      settings: { closingDay: 5, dueDay: 12 },
    });

    expect(getBillMonth(card, '2026-12-23')).toBe('2027-01');
    expect(getBillMonth(card, '2027-06-04')).toBe('2027-06');
    expect(getBillMonth(card, '2027-06-05')).toBe('2027-07');
  });
});
