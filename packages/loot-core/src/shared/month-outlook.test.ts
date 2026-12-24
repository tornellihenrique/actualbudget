import type { OutlookScheduled, OutlookTransaction } from '#types/models';

import { getCardSummary } from './card-bills';
import { getMonthOutlook } from './month-outlook';
import type { OutlookInput } from './month-outlook';

const TODAY = '2026-12-10';
const BANK = 'bank';
const CARD = 'card';

let nextId = 0;

function entry(
  date: string,
  amount: number,
  categoryId: string | null,
  extra: Partial<OutlookTransaction> = {},
): OutlookTransaction {
  return {
    id: `t${nextId++}`,
    date,
    amount,
    categoryId,
    accountId: BANK,
    transferAccountId: null,
    isStartingBalance: false,
    ...extra,
  };
}

function getCard(transactions: OutlookTransaction[]) {
  return getCardSummary(
    {
      accountId: CARD,
      name: 'Card',
      settings: { closingDay: 5, dueDay: 12 },
      reported: null,
      transactions: transactions
        .filter(({ accountId }) => accountId === CARD)
        .map(transaction => ({
          ...transaction,
          description: '',
          isTransfer: transaction.transferAccountId != null,
          billId: null,
          billMonth: null,
          installment: null,
        })),
    },
    TODAY,
  );
}

/** Three months of the same income, rent and card spending. */
const HISTORY = [
  entry('2026-08-20', 100000, null, { isStartingBalance: true }),
  ...['2026-09', '2026-10', '2026-11'].flatMap(month => [
    entry(`${month}-06`, 500000, 'salary'),
    entry(`${month}-10`, -200000, 'rent'),
    entry(`${month}-20`, -100000, 'food', { accountId: CARD }),
  ]),
  ...['2026-11-12', '2026-10-12'].flatMap(date => [
    entry(date, -100000, null, { transferAccountId: CARD }),
    entry(date, 100000, null, { accountId: CARD, transferAccountId: BANK }),
  ]),
];

function getOutlook({
  transactions = [],
  scheduled = [],
  budgets = [],
  ...input
}: Partial<Omit<OutlookInput, 'budgets'>> & {
  budgets?: [string, Record<string, number>][];
} = {}) {
  const all = [...HISTORY, ...transactions];
  return getMonthOutlook({
    today: TODAY,
    month: '2026-12',
    monthsBack: 12,
    monthsAhead: 2,
    accounts: [
      { id: BANK, name: 'Bank', isCard: false, isSynced: false },
      { id: CARD, name: 'Card', isCard: true, isSynced: false },
    ],
    categories: [
      { id: 'salary', isIncome: true },
      { id: 'rent', isIncome: false },
      { id: 'food', isIncome: false },
    ].map(category => ({
      ...category,
      name: category.id,
      groupId: 'group',
      groupName: 'Group',
    })),
    transactions: all,
    scheduled,
    budgets: new Map(
      budgets.map(([month, budget]) => [
        month,
        new Map(Object.entries(budget)),
      ]),
    ),
    cards: [getCard(all)],
    ...input,
  });
}

function getMonth(outlook: ReturnType<typeof getOutlook>, month: string) {
  return outlook.months.find(other => other.month === month)!;
}

const BUDGET = { salary: 500000, rent: 200000, food: 80000 };

describe('getMonthOutlook', () => {
  it('starts at the first full month and has no gaps', () => {
    expect(getOutlook().months.map(({ month, kind }) => [month, kind])).toEqual(
      [
        ['2026-09', 'past'],
        ['2026-10', 'past'],
        ['2026-11', 'past'],
        ['2026-12', 'current'],
        ['2027-01', 'future'],
        ['2027-02', 'future'],
      ],
    );
  });

  it('closes each month where the next one opens', () => {
    const { months } = getOutlook({ budgets: [['2026-12', BUDGET]] });

    months.slice(1).forEach((month, i) => {
      expect(month.cash.opening).toBe(months[i].projected.closingBalance);
    });
  });

  it('counts card spending when it is bought and its bill when it is due', () => {
    const november = getMonth(getOutlook(), '2026-11');

    expect(november.projected).toEqual({
      income: 500000,
      spending: 300000,
      saved: 200000,
      cardBills: 100000,
      // 1,000 + 3 x (5,000 - 2,000) - 2 paid bills of 1,000
      closingBalance: 800000,
    });
    expect(november.cash.otherTransfers).toBe(0);
  });

  it('follows the budget from today to the last day of the month', () => {
    const december = getMonth(
      getOutlook({
        budgets: [['2026-12', BUDGET]],
        transactions: [
          entry('2026-12-06', 500000, 'salary'),
          entry('2026-12-08', -30000, 'food', { accountId: CARD }),
        ],
      }),
      '2026-12',
    );

    expect(december.planned).toEqual({
      income: 500000,
      spending: 280000,
      saved: 220000,
      cardBills: 100000,
      // Rent and November's bill leave the bank; December's food does not.
      closingBalance: 800000 + 500000 - 200000 - 100000,
    });
  });

  it('puts card spending on the bill that is due the month after', () => {
    const outlook = getOutlook({
      budgets: [['2026-12', BUDGET]],
      transactions: [entry('2026-12-08', -30000, 'food', { accountId: CARD })],
    });
    const [bill] = getMonth(outlook, '2027-01').bills;

    expect(bill).toMatchObject({ known: 30000, status: 'open' });
    // December's food as it is heading, plus the budget of January 1st to 4th.
    const december = getMonth(outlook, '2026-12').projected.spending;
    expect(bill.planned).toBeCloseTo(december + (80000 * 4) / 31, -1);
  });

  it('follows the budget after this month, from where this one is heading', () => {
    const { months } = getOutlook({
      budgets: [['2026-12', BUDGET]],
      transactions: [entry('2026-12-08', -300000, 'food', { accountId: CARD })],
    });
    const [december, january, february] = months.slice(-3);

    expect(december.projected).toEqual(december.atPace);
    expect(january.projected).toEqual(january.planned);
    expect(january.projected.spending).toBe(280000);
    expect(january.cash.opening).toBe(december.projected.closingBalance);
    expect(january.bills[0].projected).toBeGreaterThanOrEqual(300000);
    expect(february.projected.saved).toBe(220000);
  });

  it('does not repeat a one-off in later months the budget leaves it out of', () => {
    const trips = ['2026-09-15', '2026-10-15', '2026-11-15'].map(date =>
      entry(date, -400000, 'trip'),
    );
    const withBudget = getOutlook({
      budgets: [['2026-12', BUDGET]],
      transactions: trips,
    });
    const january = getMonth(withBudget, '2027-01');

    expect(january.atPace?.spending).toBeLessThan(400000);
    expect(january.margin).toBeNull();
    expect(withBudget.unplanned).toBeGreaterThan(0);

    const withoutBudget = getOutlook({ transactions: trips });
    expect(
      getMonth(withoutBudget, '2027-01').projected.spending,
    ).toBeGreaterThan(600000);
  });

  it('does not count a scheduled bill on top of the budget for it', () => {
    const rent: OutlookScheduled = {
      date: '2026-12-15',
      amount: -200000,
      accountId: BANK,
      categoryId: 'rent',
    };
    const outlook = getOutlook({
      budgets: [['2026-12', BUDGET]],
      scheduled: [rent],
    });
    const december = getMonth(outlook, '2026-12');

    expect(december.cash.bankScheduled).toBe(200000);
    expect(december.planned?.spending).toBe(280000);
    expect(outlook.allowance).toMatchObject({ left: 80000, days: 22 });
  });

  it('expects budgeted income once, however it is scheduled', () => {
    const december = getMonth(
      getOutlook({
        budgets: [['2026-12', BUDGET]],
        scheduled: [
          {
            date: '2026-12-20',
            amount: 500000,
            accountId: BANK,
            categoryId: 'salary',
          },
        ],
      }),
      '2026-12',
    );

    expect(december.cash.incomeExpected).toBe(500000);
  });

  it('uses the last budget for months without one', () => {
    const january = getMonth(
      getOutlook({ budgets: [['2026-12', BUDGET]] }),
      '2027-01',
    );

    expect(january.budgetFrom).toBe('2026-12');
    expect(january.spendingBudgeted).toBe(280000);
  });

  it('has no plan to follow without any budget', () => {
    const outlook = getOutlook();

    expect(getMonth(outlook, '2026-12').planned).toBeNull();
    expect(outlook.allowance).toBeNull();
  });

  it('takes a card payment the bank has not shown yet off the balance', () => {
    const transactions = [
      entry('2026-12-09', 100000, null, { accountId: CARD }),
    ];
    const card = {
      ...getCard([...HISTORY, ...transactions]),
      unmatchedPayments: [
        { id: transactions[0].id, date: '2026-12-09', amount: 100000 },
      ],
    };
    const december = getMonth(
      getOutlook({ transactions, cards: [card] }),
      '2026-12',
    );

    expect(december.cash.cardBillsDue).toBeGreaterThanOrEqual(100000);
    expect(december.projected.spending).toBeGreaterThan(0);
  });

  it('says which categories are over or heading over the budget', () => {
    const { categories } = getOutlook({
      budgets: [['2026-12', { ...BUDGET, food: 20000 }]],
      transactions: [
        entry('2026-12-02', -30000, 'food', { accountId: CARD }),
        entry('2026-12-02', -200000, 'rent'),
      ],
    });

    expect(categories.map(({ id, pace }) => [id, pace])).toEqual([
      ['salary', 'on-track'],
      ['rent', 'on-track'],
      ['food', 'over'],
    ]);
  });
});

describe('stale accounts', () => {
  const accounts = [{ id: BANK, name: 'Bank', isCard: false, isSynced: true }];
  function daily(from: number, to: number) {
    return Array.from({ length: to - from + 1 }, (_, i) =>
      entry(`2026-11-${String(from + i).padStart(2, '0')}`, -100, 'food'),
    );
  }

  it('notices a bank that went quiet', () => {
    const { staleAccounts } = getOutlook({
      accounts,
      cards: [],
      transactions: daily(12, 30),
    });

    expect(staleAccounts).toEqual([
      { accountId: BANK, name: 'Bank', lastTransactionDate: '2026-11-30' },
    ]);
  });

  it('says nothing of an account that is still active', () => {
    const { staleAccounts } = getOutlook({
      accounts,
      cards: [],
      transactions: [...daily(12, 30), entry('2026-12-09', -100, 'food')],
    });

    expect(staleAccounts).toEqual([]);
  });
});
