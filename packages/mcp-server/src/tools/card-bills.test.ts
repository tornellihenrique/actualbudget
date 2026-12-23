import { describeCard, describeCardBill, selectCardBills } from './card-bills';
import type { CardBill, CardSummary } from './card-bills';

vi.mock('@actual-app/api', () => ({
  utils: { integerToAmount: (cents: number) => cents / 100 },
}));

function makeBill(month: string, bill: Partial<CardBill> = {}): CardBill {
  return {
    accountId: 'card',
    month,
    dueDate: `${month}-13`,
    closingDate: `${month}-06`,
    status: 'paid',
    total: 249448,
    paid: 249448,
    remaining: 0,
    minimumPayment: null,
    installments: 0,
    unexplained: 0,
    transactionIds: [],
    paymentIds: [],
    ...bill,
  };
}

const unpaid = { paid: 0, remaining: 249448 };
const bills = [
  makeBill('2026-08'),
  makeBill('2026-09'),
  makeBill('2026-10', { status: 'closed', ...unpaid }),
  makeBill('2026-11', { status: 'open', ...unpaid }),
  makeBill('2026-12', { status: 'future', ...unpaid }),
  makeBill('2027-01', { status: 'future', ...unpaid }),
];

describe('selectCardBills', () => {
  it('takes the bill waiting for payment as current', () => {
    const { current, next } = selectCardBills(bills);

    expect(current?.month).toBe('2026-10');
    expect(next?.month).toBe('2026-11');
  });

  it('falls back to the bill still taking purchases', () => {
    const { current, next } = selectCardBills(
      bills.filter(bill => bill.status !== 'closed'),
    );

    expect(current?.month).toBe('2026-11');
    expect(next?.month).toBe('2026-12');
  });
});

describe('describeCardBill', () => {
  it('reports what is left to pay', () => {
    expect(
      describeCardBill(
        makeBill('2026-10', {
          status: 'closed',
          minimumPayment: 37417,
          paid: 100000,
          remaining: 149448,
          installments: 58075,
        }),
      ),
    ).toEqual({
      month: '2026-10',
      status: 'closed',
      due_date: '2026-10-13',
      closing_date: '2026-10-06',
      total: 2494.48,
      minimum: 374.17,
      paid: 1000,
      remaining: 1494.48,
      in_installments: 580.75,
    });
  });
});

describe('describeCard', () => {
  const card: CardSummary = {
    accountId: 'card',
    name: 'Inter',
    brand: null,
    level: null,
    settings: {},
    creditLimit: 1000000,
    owed: 748344,
    availableLimit: 251656,
    closingDay: 6,
    dueDay: 13,
    bills,
    plans: [
      {
        id: 'done',
        accountId: 'card',
        description: 'Shoes',
        categoryId: null,
        total: 2,
        firstMonth: '2026-08',
        lastMonth: '2026-09',
        entries: [],
        remainingCount: 0,
        remainingAmount: 0,
      },
      {
        id: 'open',
        accountId: 'card',
        description: 'Laptop',
        categoryId: null,
        total: 10,
        firstMonth: '2026-04',
        lastMonth: '2027-01',
        entries: [],
        remainingCount: 3,
        remainingAmount: 174225,
      },
    ],
    unmatchedPayments: [],
  };

  it('splits the bills around the current one', () => {
    const described = describeCard(card, 1);

    expect(described.past.map(bill => bill?.month)).toEqual(['2026-09']);
    expect(described.current?.month).toBe('2026-10');
    expect(described.next?.month).toBe('2026-11');
    expect(described.later.map(bill => bill?.month)).toEqual([
      '2026-12',
      '2027-01',
    ]);
    expect(describeCard(card, 0).past).toEqual([]);
  });

  it('lists only the installments still being billed', () => {
    expect(describeCard(card, 0).installments).toEqual([
      {
        description: 'Laptop',
        installments: 10,
        remaining_count: 3,
        remaining_amount: 1742.25,
        first_bill: '2026-04',
        last_bill: '2027-01',
      },
    ]);
  });
});
