import * as asyncStorage from '#platform/server/asyncStorage';
import * as db from '#server/db';
import { runMutator } from '#server/mutators';
import { post } from '#server/post';
import { getPrefs } from '#server/prefs';
import { getServer } from '#server/server-config';
import { getBillingCycle } from '#shared/card-billing-cycle';
import * as monthUtils from '#shared/months';
import { amountToInteger } from '#shared/util';
import type {
  AccountEntity,
  CardSettings,
  ReportedCard,
  ReportedCardBill,
} from '#types/models';
import type { SyncedPrefs } from '#types/prefs';

const REQUEST_TIMEOUT_MS = 60_000;
const BILL_HISTORY_MONTHS = 24;

type PluggyBill = {
  id: string;
  dueDate: string;
  closingDate?: string | null;
  totalAmount: number;
  minimumPaymentAmount: number | null;
};

type PluggyCard = {
  brand: string | null;
  level: string | null;
  creditLimit: number | null;
};

type PluggyResponse = {
  bills?: PluggyBill[];
  card?: PluggyCard | null;
  error?: string;
};

async function readPref<T>(id: keyof SyncedPrefs): Promise<T | null> {
  const row = await db.first<Pick<db.DbPreference, 'value'>>(
    'SELECT value FROM preferences WHERE id = ?',
    [id],
  );
  if (!row?.value) {
    return null;
  }
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return null;
  }
}

export async function getReportedCard(id: AccountEntity['id']) {
  return readPref<ReportedCard>(`card-reported-${id}`);
}

export async function getCardSettings(id: AccountEntity['id']) {
  return readPref<CardSettings>(`card-settings-${id}`);
}

export async function saveCardSettings(
  id: AccountEntity['id'],
  settings: CardSettings,
) {
  await db.update('preferences', {
    id: `card-settings-${id}`,
    value: JSON.stringify(settings),
  });
}

function toCents(amount: number | null | undefined) {
  return amount == null ? null : amountToInteger(amount);
}

function toReportedCard(
  bills: PluggyBill[],
  card: PluggyCard | null | undefined,
  settings: CardSettings,
): ReportedCard {
  const today = monthUtils.currentDay();
  const since = monthUtils.subMonths(today, BILL_HISTORY_MONTHS);
  const recent = bills
    .filter(bill => bill.dueDate >= since)
    .map((bill): ReportedCardBill => ({
      id: bill.id,
      dueDate: bill.dueDate,
      closingDate: bill.closingDate ?? null,
      total: amountToInteger(bill.totalAmount),
      minimumPayment: toCents(bill.minimumPaymentAmount),
    }));
  const cycle = getBillingCycle({
    settings,
    reportedBills: recent,
    purchases: [],
  });

  return {
    brand: card?.brand ?? null,
    level: card?.level ?? null,
    creditLimit: toCents(card?.creditLimit),
    bills: recent.map(bill => {
      const month = monthUtils.getMonth(bill.dueDate);
      return today < cycle.getClosingDate(month)
        ? { ...bill, total: null, minimumPayment: null }
        : bill;
    }),
  };
}

async function fetchPluggyCard(accountId: string): Promise<PluggyResponse> {
  const userToken = await asyncStorage.getItem('user-token');
  const serverConfig = getServer();
  if (!userToken || !serverConfig) {
    return { error: userToken ? 'no-server' : 'unauthorized' };
  }

  const fileId = getPrefs()?.cloudFileId;
  return post(
    serverConfig.PLUGGYAI_SERVER + '/bills',
    { accountId },
    {
      'X-ACTUAL-TOKEN': userToken,
      ...(fileId ? { 'X-Actual-File-Id': fileId } : {}),
    },
    REQUEST_TIMEOUT_MS,
  );
}

async function refreshReportedCard(
  id: AccountEntity['id'],
  bankAccountId: string,
) {
  const { bills, card, error } = await fetchPluggyCard(bankAccountId);
  if (error || !bills) {
    throw new Error(error ?? 'no-bills');
  }
  // Accounts that aren't cards have neither.
  if (bills.length === 0 && !card) {
    return;
  }

  const value = JSON.stringify(
    toReportedCard(bills, card, (await getCardSettings(id)) ?? {}),
  );
  if (value !== JSON.stringify(await getReportedCard(id))) {
    await runMutator(() =>
      db.update('preferences', { id: `card-reported-${id}`, value }),
    );
  }
}

export type CardRefreshError = { accountId: string; error: string };

/**
 * Keeps what the bank says about each card's bills in the budget, so that it
 * is there offline and on every device. Failures leave the last copy in place.
 */
export async function refreshReportedCards(
  ids?: AccountEntity['id'][],
): Promise<CardRefreshError[]> {
  // DbAccount types account_sync_source without 'pluggyai'.
  const accounts = await db.all<{ id: string; account_id: string | null }>(
    `SELECT id, account_id FROM accounts
     WHERE account_sync_source = 'pluggyai' AND tombstone = 0 AND closed = 0`,
  );
  const errors: CardRefreshError[] = [];

  for (const { id, account_id: bankAccountId } of accounts) {
    if (!bankAccountId || (ids && !ids.includes(id))) {
      continue;
    }
    try {
      await refreshReportedCard(id, bankAccountId);
    } catch (error) {
      errors.push({
        accountId: id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return errors;
}
