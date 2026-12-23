import * as asyncStorage from '#platform/server/asyncStorage';
import * as db from '#server/db';
import { loadMappings } from '#server/db/mappings';
import { runHandler, runMutator } from '#server/mutators';
import { post } from '#server/post';
import { findBill } from '#shared/card-bills';
import * as monthUtils from '#shared/months';

import { app } from './app';

vi.mock('#server/post', () => ({ post: vi.fn() }));

const { emptyDatabase } = global as typeof globalThis & {
  emptyDatabase: () => () => Promise<void>;
};

const getCards = app.handlers['cards-get'];
const refresh = app.handlers['cards-refresh'];
const saveSettings = app.handlers['cards-save-settings'];

// Tests run on 2017-01-01.
const PAST_DUE = '2016-12-12';
const NEXT_DUE = '2017-01-12';

function reply(data: unknown) {
  vi.mocked(post).mockImplementation(async (_url, body) =>
    (body as { accountId: string }).accountId === 'bank-card'
      ? data
      : { bills: [], card: null },
  );
}

const PLUGGY_CARD = {
  bills: [
    {
      id: 'b1',
      dueDate: PAST_DUE,
      closingDate: '2016-12-05',
      totalAmount: 100.5,
      minimumPaymentAmount: 15,
    },
    {
      id: 'b2',
      dueDate: NEXT_DUE,
      closingDate: '2017-01-05',
      totalAmount: 20,
      minimumPaymentAmount: null,
    },
  ],
  card: { brand: 'VISA', level: 'GOLD', creditLimit: 5000 },
};

beforeEach(async () => {
  await emptyDatabase()();
  await loadMappings();
  vi.mocked(asyncStorage.getItem).mockResolvedValue('token');

  await runMutator(async () => {
    for (const [id, bankId] of [
      ['checking', 'bank-checking'],
      ['card', 'bank-card'],
    ]) {
      await db.insertAccount({
        id,
        name: id,
        account_id: bankId,
        account_sync_source: 'pluggyai',
      });
      await db.insertPayee({ name: '', transfer_acct: id });
    }
  });
});

it('assumes the tests run on a fixed day', () => {
  expect(monthUtils.currentDay()).toBe('2017-01-01');
});

describe('cards-refresh', () => {
  it('keeps what the bank reports for cards only', async () => {
    reply(PLUGGY_CARD);

    expect(await refresh()).toEqual({ errors: [] });

    const cards = await getCards();
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({
      accountId: 'card',
      brand: 'VISA',
      creditLimit: 500000,
      dueDay: 12,
    });
    expect(findBill(cards[0], '2016-12')).toMatchObject({
      total: 10050,
      minimumPayment: 1500,
      closingDate: '2016-12-05',
    });
    // The bank's total for a bill still open is left out.
    expect(findBill(cards[0], '2017-01')?.total).toBe(0);
  });

  it('writes nothing when nothing changed', async () => {
    reply(PLUGGY_CARD);
    await refresh();
    const count = () =>
      db.first<{ n: number }>('SELECT COUNT(*) AS n FROM messages_crdt');
    const before = await count();
    await refresh();

    expect(await count()).toEqual(before);
  });

  it('keeps the last copy when the bank cannot be reached', async () => {
    reply(PLUGGY_CARD);
    await refresh();
    vi.mocked(post).mockRejectedValue(new Error('offline'));

    const { errors } = await refresh();

    expect(errors).toContainEqual({ accountId: 'card', error: 'offline' });
    expect((await getCards())[0].brand).toBe('VISA');
  });
});

describe('cards-get', () => {
  it('reads the bill and installment off the synced data of a split', async () => {
    reply(PLUGGY_CARD);
    await refresh();
    await runMutator(async () => {
      await db.insertTransaction({
        id: 'parent',
        account: 'card',
        // The bill is due before this date says it should be.
        date: '2016-12-20',
        amount: -10050,
        is_parent: true,
        raw_synced_data: JSON.stringify({
          notes: 'SHOP 01/02',
          'creditCardMetadata.billId': 'b1',
          'creditCardMetadata.installmentNumber': 1,
          'creditCardMetadata.totalInstallments': 2,
        }),
      });
      await db.insertTransaction({
        id: 'parent/child',
        account: 'card',
        date: '2016-12-20',
        amount: -10050,
        is_child: true,
        parent_id: 'parent',
      });
    });

    const [card] = await getCards();

    expect(findBill(card, '2016-12')).toMatchObject({
      transactionIds: ['parent'],
      installments: 10050,
      unexplained: 0,
    });
    expect(card.plans).toMatchObject([
      { description: 'SHOP', total: 2, lastMonth: '2017-01' },
    ]);
  });

  it('treats an account with card settings as a card', async () => {
    await runHandler(saveSettings, {
      id: 'checking',
      settings: { closingDay: 20, dueDay: 28, creditLimit: 100000 },
    });

    expect(await getCards()).toMatchObject([
      { accountId: 'checking', closingDay: 20, dueDay: 28, owed: 0 },
    ]);
  });
});
