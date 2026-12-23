import { aqlQuery } from '#server/aql';
import * as db from '#server/db';
import { getCardSummary } from '#shared/card-bills';
import * as monthUtils from '#shared/months';
import { q } from '#shared/query';
import type {
  AccountEntity,
  CardSummary,
  CardTransaction,
} from '#types/models';

import { getCardSettings, getReportedCard } from './reported-cards';

const METADATA_PREFIX = 'creditCardMetadata.';

type CardTransactionRow = {
  id: string;
  date: string;
  amount: number;
  category: string | null;
  notes: string | null;
  imported_payee: string | null;
  starting_balance_flag: boolean;
  raw_synced_data: string | null;
  'payee.name': string | null;
  'payee.transfer_acct': string | null;
};

function parseSyncedData(value: string | null): Record<string, unknown> {
  if (!value) {
    return {};
  }
  try {
    return JSON.parse(value) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function asString(value: unknown) {
  return typeof value === 'string' && value !== '' ? value : null;
}

function toCardTransaction(row: CardTransactionRow): CardTransaction {
  const synced = parseSyncedData(row.raw_synced_data);
  const number = synced[`${METADATA_PREFIX}installmentNumber`];
  const total = synced[`${METADATA_PREFIX}totalInstallments`];

  return {
    id: row.id,
    date: row.date,
    amount: row.amount,
    categoryId: row.category,
    // The bank's own text: notes and payees may have been edited since.
    description:
      asString(synced.notes) ??
      row.imported_payee ??
      row.notes ??
      row['payee.name'] ??
      '',
    isTransfer: row['payee.transfer_acct'] != null,
    isStartingBalance: row.starting_balance_flag,
    billId: asString(synced[`${METADATA_PREFIX}billId`]),
    billMonth: asString(synced[`${METADATA_PREFIX}billForecastDate`]),
    installment:
      typeof number === 'number' && typeof total === 'number'
        ? { number, total }
        : null,
  };
}

async function getCardTransactions(accountId: string) {
  const { data }: { data: CardTransactionRow[] } = await aqlQuery(
    q('transactions')
      .filter({ account: accountId })
      // A split's bill is on its parent.
      .options({ splits: 'none' })
      .select([
        'id',
        'date',
        'amount',
        'category',
        'notes',
        'imported_payee',
        'starting_balance_flag',
        'raw_synced_data',
        'payee.name',
        'payee.transfer_acct',
      ]),
  );
  return data.map(toCardTransaction);
}

/** Cards are the accounts the bank, or the owner, gave card details for. */
async function getCardAccounts() {
  return db.all<Pick<AccountEntity, 'id' | 'name'>>(
    `SELECT a.id, a.name FROM accounts a
     WHERE a.tombstone = 0 AND a.closed = 0 AND (
       EXISTS (
         SELECT 1 FROM preferences p
         WHERE p.id IN ('card-reported-' || a.id, 'card-settings-' || a.id)
           AND p.value IS NOT NULL
       ) OR EXISTS (
         SELECT 1 FROM transactions t
         WHERE t.acct = a.id AND t.tombstone = 0
           AND t.raw_synced_data LIKE '%"${METADATA_PREFIX}%'
       )
     )
     ORDER BY a.offbudget, a.sort_order, a.name`,
  );
}

export async function getCards(
  today = monthUtils.currentDay(),
): Promise<CardSummary[]> {
  const accounts = await getCardAccounts();
  return Promise.all(
    accounts.map(async ({ id, name }) =>
      getCardSummary(
        {
          accountId: id,
          name,
          settings: (await getCardSettings(id)) ?? {},
          reported: await getReportedCard(id),
          transactions: await getCardTransactions(id),
        },
        today,
      ),
    ),
  );
}
