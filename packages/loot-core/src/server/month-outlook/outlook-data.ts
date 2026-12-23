import { aqlQuery } from '#server/aql';
import { getBudgetTable } from '#server/budget/actions';
import * as db from '#server/db';
import { runRules } from '#server/transactions/transaction-rules';
import {
  getBillTransactionsRange,
  getMonthBillOccurrences,
} from '#shared/bill-occurrences';
import type {
  BillOccurrence,
  BillSchedule,
  BillTransaction,
} from '#shared/bill-occurrences';
import type { OutlookAccount } from '#shared/month-outlook';
import * as monthUtils from '#shared/months';
import { q } from '#shared/query';
import {
  DEFAULT_UPCOMING_SCHEDULE_DAYS,
  getScheduledAmount,
} from '#shared/schedules';
import type {
  CardSummary,
  OutlookCategoryInput,
  OutlookScheduled,
  OutlookTransaction,
} from '#types/models';

export async function getOutlookAccounts(
  cards: readonly CardSummary[],
): Promise<OutlookAccount[]> {
  const cardIds = new Set(cards.map(card => card.accountId));
  const accounts = await db.all<{
    id: string;
    name: string;
    closed: 0 | 1;
    account_sync_source: string | null;
  }>(
    `SELECT id, name, closed, account_sync_source FROM accounts
     WHERE tombstone = 0 AND offbudget = 0
     ORDER BY closed, sort_order, name`,
  );
  return accounts.map(account => ({
    id: account.id,
    name: account.name,
    isCard: cardIds.has(account.id),
    isSynced: account.closed === 0 && account.account_sync_source != null,
  }));
}

export async function getOutlookCategories(): Promise<OutlookCategoryInput[]> {
  const categories = await db.all<{
    id: string;
    name: string;
    group_id: string;
    group_name: string;
    is_income: 0 | 1;
  }>(
    `SELECT c.id, c.name, g.id AS group_id, g.name AS group_name, c.is_income
     FROM categories c JOIN category_groups g ON g.id = c.cat_group
     WHERE c.tombstone = 0 AND g.tombstone = 0
     ORDER BY g.is_income, g.sort_order, g.id, c.sort_order, c.id`,
  );
  return categories.map(category => ({
    id: category.id,
    name: category.name,
    groupId: category.group_id,
    groupName: category.group_name,
    isIncome: category.is_income === 1,
  }));
}

type OutlookTransactionRow = {
  id: string;
  date: string;
  amount: number;
  account: string;
  category: string | null;
  starting_balance_flag: boolean;
  'payee.transfer_acct': string | null;
};

export async function getOutlookTransactions(): Promise<OutlookTransaction[]> {
  const { data }: { data: OutlookTransactionRow[] } = await aqlQuery(
    q('transactions')
      .filter({ 'account.offbudget': false })
      .select([
        'id',
        'date',
        'amount',
        'account',
        'category',
        'starting_balance_flag',
        'payee.transfer_acct',
      ]),
  );
  return data.map(row => ({
    id: row.id,
    date: row.date,
    amount: row.amount,
    accountId: row.account,
    categoryId: row.category,
    transferAccountId: row['payee.transfer_acct'],
    isStartingBalance: row.starting_balance_flag,
  }));
}

export async function getOutlookBudgets() {
  const rows = await db.all<{
    month: number;
    category: string;
    amount: number | null;
  }>(`SELECT month, category, amount FROM ${getBudgetTable()}`);
  const budgets = new Map<string, Map<string, number>>();
  for (const { month, category, amount } of rows) {
    const key = db.fromDateRepr(month * 100 + 1).slice(0, 7);
    const budget = budgets.get(key) ?? new Map<string, number>();
    budget.set(category, amount ?? 0);
    budgets.set(key, budget);
  }
  return budgets;
}

export type OutlookSchedules = {
  /** Every occurrence of the focused month, card bill payments left out. */
  occurrences: BillOccurrence[];
  scheduled: OutlookScheduled[];
};

/** Unpaid occurrences of each month, with the category they will get. */
export async function getOutlookSchedules({
  focusMonth,
  months,
  cards,
}: {
  focusMonth: string;
  months: readonly string[];
  cards: readonly CardSummary[];
}): Promise<OutlookSchedules> {
  const { data: allSchedules }: { data: BillSchedule[] } = await aqlQuery(
    q('schedules').select('*'),
  );
  const schedules = await leaveOutCardPayments(allSchedules, cards);
  const upcomingLength = await getUpcomingLength();
  const allMonths = [...new Set([...months, focusMonth])].sort();
  const { data: transactions }: { data: ScheduleTransaction[] } =
    await aqlQuery(
      q('transactions')
        .filter({
          schedule: { $oneof: schedules.map(schedule => schedule.id) },
          $and: [
            { date: { $gte: getBillTransactionsRange(allMonths[0]).start } },
            { date: { $lte: getBillTransactionsRange(allMonths.at(-1)!).end } },
          ],
        })
        .options({ splits: 'grouped' })
        .select(['schedule', 'date', 'amount', 'account', 'category']),
    );

  function getOccurrences(month: string) {
    return getMonthBillOccurrences({
      schedules,
      transactions,
      month,
      upcomingLength,
    });
  }

  const splits = await getScheduleSplits(schedules, transactions);
  const accountBySchedule = new Map(
    schedules.map(schedule => [schedule.id, schedule._account ?? null]),
  );

  return {
    occurrences: getOccurrences(focusMonth),
    scheduled: months.flatMap(month =>
      getOccurrences(month)
        .filter(occurrence => occurrence.status !== 'paid')
        .flatMap(({ scheduleId, date, amount }) =>
          scheduleId
            ? (splits.get(scheduleId) ?? []).map(({ categoryId, share }) => ({
                date,
                amount: Math.round(amount * share),
                accountId: accountBySchedule.get(scheduleId) ?? null,
                categoryId,
              }))
            : [],
        ),
    ),
  };
}

type CategorizedAmount = { category?: string | null; amount: number };

type ScheduleTransaction = BillTransaction &
  CategorizedAmount & { subtransactions?: CategorizedAmount[] };

async function leaveOutCardPayments(
  schedules: BillSchedule[],
  cards: readonly CardSummary[],
) {
  const cardIds = new Set(cards.map(card => card.accountId));
  const payees = await db.all<Pick<db.DbPayee, 'id' | 'transfer_acct'>>(
    'SELECT id, transfer_acct FROM payees WHERE transfer_acct IS NOT NULL',
  );
  const cardPayees = new Set(
    payees
      .filter(payee => payee.transfer_acct && cardIds.has(payee.transfer_acct))
      .map(payee => payee.id),
  );
  return schedules.filter(({ _payee }) => !_payee || !cardPayees.has(_payee));
}

async function getUpcomingLength() {
  const row = await db.first<Pick<db.DbPreference, 'value'>>(
    `SELECT value FROM preferences
     WHERE id = 'upcomingScheduledTransactionLength'`,
  );
  return row?.value ?? DEFAULT_UPCOMING_SCHEDULE_DAYS;
}

/** The part of a schedule's amount that goes to one category. */
type ScheduleSplit = { categoryId: string | null; share: number };

function getSplits({
  amount,
  category,
  subtransactions = [],
}: CategorizedAmount & {
  subtransactions?: CategorizedAmount[];
}): ScheduleSplit[] {
  return subtransactions.length > 0 && amount !== 0
    ? subtransactions.map(sub => ({
        categoryId: sub.category ?? null,
        share: sub.amount / amount,
      }))
    : [{ categoryId: category ?? null, share: 1 }];
}

/** How each schedule was last categorized, else how its rules would do it. */
async function getScheduleSplits(
  schedules: readonly BillSchedule[],
  transactions: readonly ScheduleTransaction[],
) {
  const splits = new Map<string, ScheduleSplit[]>();
  const oldestFirst = [...transactions].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  for (const transaction of oldestFirst) {
    const own = getSplits(transaction);
    if (transaction.schedule && own.some(split => split.categoryId)) {
      splits.set(transaction.schedule, own);
    }
  }

  for (const schedule of schedules) {
    if (splits.has(schedule.id)) {
      continue;
    }
    splits.set(
      schedule.id,
      getSplits(
        await runRules({
          account: schedule._account,
          payee: schedule._payee,
          amount: getScheduledAmount(schedule._amount),
          date: schedule.next_date ?? monthUtils.currentDay(),
          schedule: schedule.id,
          notes: schedule.name,
          cleared: false,
        }),
      ),
    );
  }
  return splits;
}
