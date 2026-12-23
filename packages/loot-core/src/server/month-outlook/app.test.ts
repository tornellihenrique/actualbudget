import * as db from '#server/db';
import { loadMappings } from '#server/db/mappings';
import {
  createSchedule as createScheduleBase,
  app as schedulesApp,
} from '#server/schedules/app';
import { loadRules } from '#server/transactions/transaction-rules';
import type { RuleConditionEntity } from '#types/models';

import { app } from './app';

const { emptyDatabase } = global as typeof globalThis & {
  emptyDatabase: () => () => Promise<void>;
};
const createSchedule = createScheduleBase as (args: {
  schedule?: { name?: string };
  conditions: RuleConditionEntity[];
}) => Promise<string>;

const getOutlook = app.handlers['month-outlook'];

function monthlySchedule(
  name: string,
  day: string,
  amount: number,
  payee: string,
) {
  return createSchedule({
    schedule: { name },
    conditions: [
      { op: 'is', field: 'account', value: 'checking' },
      { op: 'is', field: 'payee', value: payee },
      { op: 'is', field: 'amount', value: amount },
      {
        op: 'is',
        field: 'date',
        value: { start: `2016-11-${day}`, frequency: 'monthly' },
      },
    ] satisfies RuleConditionEntity[],
  });
}

beforeEach(async () => {
  await emptyDatabase()();
  await loadMappings();
  await loadRules();
  // Keeps track of each schedule's payee, account and amount.
  schedulesApp.startServices();

  await db.insertAccount({ id: 'checking', name: 'Checking' });
  await db.insertAccount({ id: 'card', name: 'Card' });
  await db.insertAccount({ id: 'savings', name: 'Savings', offbudget: 1 });
  await db.update('preferences', {
    id: 'card-settings-card',
    value: JSON.stringify({ closingDay: 5, dueDay: 12 }),
  });
  await db.insertPayee({ id: 'to-card', name: '', transfer_acct: 'card' });
  await db.insertPayee({ id: 'clinic', name: 'Clinic' });
  await db.insertCategoryGroup({ id: 'bills', name: 'Bills' });
  for (const id of ['health', 'family']) {
    await db.insertCategory({ id, name: id, cat_group: 'bills' });
  }
  await db.insertTransaction({
    account: 'checking',
    date: '2016-10-15',
    amount: 100000,
    starting_balance_flag: true,
  });
});

afterEach(() => schedulesApp.stopServices());

describe('month-outlook', () => {
  it('details the current month by default, from budget accounts only', async () => {
    await db.insertTransaction({
      account: 'savings',
      date: '2016-12-01',
      amount: 999999,
    });

    const outlook = await getOutlook();

    expect(outlook.month).toBe('2017-01');
    expect(
      outlook.months.find(({ kind }) => kind === 'current')?.cash.current,
    ).toBe(100000);
    expect(outlook.cards.map(({ accountId }) => accountId)).toEqual(['card']);
  });

  it('reaches months out of the usual range when asked for one', async () => {
    const { months } = await getOutlook({
      month: '2017-10',
      monthsAhead: 2,
    });

    expect(months.at(-1)?.month).toBe('2017-10');
  });

  it('leaves card bill payments to the cards', async () => {
    await monthlySchedule('Card bill', '12', -5000, 'to-card');
    await monthlySchedule('Clinic', '20', -3000, 'clinic');

    const { occurrences, months } = await getOutlook();

    expect(occurrences.map(({ name }) => name)).toEqual(['Clinic']);
    expect(
      months.find(({ kind }) => kind === 'current')?.cash.bankScheduled,
    ).toBe(3000);
  });

  it('splits a schedule between categories as it was last split', async () => {
    const schedule = await monthlySchedule('Clinic', '20', -3000, 'clinic');
    await db.insertTransaction({
      id: 'parent',
      account: 'checking',
      date: '2016-12-20',
      amount: -3000,
      schedule,
      is_parent: true,
    });
    for (const [category, amount] of [
      ['health', -2000],
      ['family', -1000],
    ] as const) {
      await db.insertTransaction({
        id: `parent/${category}`,
        account: 'checking',
        date: '2016-12-20',
        amount,
        category,
        is_child: true,
        parent_id: 'parent',
      });
    }

    const { categories } = await getOutlook({ month: '2017-01' });

    expect(
      categories.map(({ id, committed }) => [id, committed]).sort(),
    ).toEqual([
      ['family', 1000],
      ['health', 2000],
    ]);
  });
});
