import type {
  CardBillStatus,
  CardSummary,
  OutlookBill,
  ScheduleEntity,
  TransactionEntity,
} from '#types/models';

import * as monthUtils from './months';
import {
  extractScheduleConds,
  getOccurrencesBetween,
  getScheduledAmount,
  getStatus,
} from './schedules';
import type { ScheduleStatusType } from './schedules';

export type BillStatus = Exclude<ScheduleStatusType, 'completed'>;

export type BillSchedule = Pick<
  ScheduleEntity,
  | 'id'
  | 'name'
  | 'next_date'
  | 'completed'
  | 'custom_upcoming_length'
  | '_account'
  | '_payee'
  | '_amount'
  | '_amountOp'
  | '_date'
  | '_conditions'
>;

export type BillTransaction = Pick<
  TransactionEntity,
  'schedule' | 'date' | 'amount' | 'account'
>;

export type BillOccurrence = {
  id: string;
  /** Null for a card bill, which has `cardAccountId` instead. */
  scheduleId: string | null;
  cardAccountId: string | null;
  name: string;
  date: string;
  amount: number;
  isIncome: boolean;
  isEstimate: boolean;
  status: BillStatus;
};

export type BillTotals = {
  expensesPending: number;
  expensesPaid: number;
  incomePending: number;
  incomePaid: number;
  missedCount: number;
};

type DateRange = {
  start: string;
  end: string;
};

const NEIGHBOR_LOOKAROUND_DAYS = 62;
const FALLBACK_HALF_WINDOW_DAYS = 15;
const ESTIMATE_SAMPLE_SIZE = 3;

const STATUS_ORDER: Record<BillStatus, number> = {
  missed: 0,
  due: 1,
  upcoming: 2,
  scheduled: 3,
  paid: 4,
};

export function getBillTransactionsRange(month: string): DateRange {
  return {
    start: monthUtils.subDays(
      monthUtils.firstDayOfMonth(month),
      NEIGHBOR_LOOKAROUND_DAYS * 2,
    ),
    end: monthUtils.addDays(
      monthUtils.lastDayOfMonth(month),
      NEIGHBOR_LOOKAROUND_DAYS,
    ),
  };
}

export function getOccurrenceDates(
  schedule: Pick<BillSchedule, '_conditions'>,
  { start, end }: DateRange,
): string[] {
  const dateCond = extractScheduleConds(schedule._conditions ?? []).date;
  if (!dateCond) {
    return [];
  }

  return [
    ...new Set(
      getOccurrencesBetween(dateCond, start, monthUtils.addDays(end, 1)),
    ),
  ].sort();
}

function midpoint(from: string, to: string): string {
  const days = monthUtils.differenceInCalendarDays(to, from);
  return monthUtils.addDays(from, Math.floor(days / 2));
}

function getMatchWindow(
  date: string,
  previous: string | undefined,
  next: string | undefined,
): DateRange {
  return {
    start: previous
      ? monthUtils.addDays(midpoint(previous, date), 1)
      : monthUtils.subDays(date, FALLBACK_HALF_WINDOW_DAYS),
    end: next
      ? midpoint(date, next)
      : monthUtils.addDays(date, FALLBACK_HALF_WINDOW_DAYS),
  };
}

function estimateAmount(
  schedule: BillSchedule,
  transactions: BillTransaction[],
  before: string,
): { amount: number; isEstimate: boolean } {
  if (schedule._amountOp !== 'isbetween') {
    return { amount: getScheduledAmount(schedule._amount), isEstimate: false };
  }

  const recent = transactions
    .filter(transaction => transaction.date < before)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, ESTIMATE_SAMPLE_SIZE);

  if (recent.length === 0) {
    return { amount: getScheduledAmount(schedule._amount), isEstimate: true };
  }

  const total = recent.reduce(
    (sum, transaction) => sum + transaction.amount,
    0,
  );
  return { amount: Math.round(total / recent.length), isEstimate: true };
}

function getScheduleOccurrences({
  schedule,
  transactions,
  month,
  upcomingLength,
}: {
  schedule: BillSchedule;
  transactions: BillTransaction[];
  month: string;
  upcomingLength: string;
}): BillOccurrence[] {
  const monthStart = monthUtils.firstDayOfMonth(month);
  const monthEnd = monthUtils.lastDayOfMonth(month);
  const dates = getOccurrenceDates(schedule, {
    start: monthUtils.subDays(monthStart, NEIGHBOR_LOOKAROUND_DAYS),
    end: monthUtils.addDays(monthEnd, NEIGHBOR_LOOKAROUND_DAYS),
  });

  const ownTransactions = schedule._account
    ? transactions.filter(
        transaction => transaction.account === schedule._account,
      )
    : transactions;

  return dates.flatMap((date, index) => {
    if (date < monthStart || date > monthEnd) {
      return [];
    }

    const window = getMatchWindow(date, dates[index - 1], dates[index + 1]);
    const matched = ownTransactions.filter(
      transaction =>
        transaction.date >= window.start && transaction.date <= window.end,
    );
    const isPaid = matched.length > 0;

    if (!isPaid && (schedule.completed || date < schedule.next_date)) {
      return [];
    }

    const status = getStatus(
      date,
      false,
      isPaid,
      schedule.custom_upcoming_length ?? upcomingLength,
    );
    if (status === 'completed') {
      return [];
    }

    const expected = estimateAmount(schedule, ownTransactions, window.start);
    const amount = isPaid
      ? matched.reduce((sum, transaction) => sum + transaction.amount, 0)
      : expected.amount;

    return [
      {
        id: `${schedule.id}-${date}`,
        scheduleId: schedule.id,
        cardAccountId: null,
        name: schedule.name ?? '',
        date,
        amount,
        isIncome: expected.amount > 0,
        isEstimate: !isPaid && expected.isEstimate,
        status,
      },
    ];
  });
}

export function getMonthBillOccurrences({
  schedules,
  transactions,
  month,
  upcomingLength,
}: {
  schedules: readonly BillSchedule[];
  transactions: readonly BillTransaction[];
  month: string;
  upcomingLength: string;
}): BillOccurrence[] {
  const transactionsBySchedule = new Map<string, BillTransaction[]>();
  for (const transaction of transactions) {
    if (!transaction.schedule) {
      continue;
    }
    const list = transactionsBySchedule.get(transaction.schedule) ?? [];
    list.push(transaction);
    transactionsBySchedule.set(transaction.schedule, list);
  }

  return schedules
    .flatMap(schedule =>
      getScheduleOccurrences({
        schedule,
        transactions: transactionsBySchedule.get(schedule.id) ?? [],
        month,
        upcomingLength,
      }),
    )
    .sort(compareOccurrences);
}

/** What still needs attention first, then by date. */
export function compareOccurrences(a: BillOccurrence, b: BillOccurrence) {
  return (
    STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
    a.date.localeCompare(b.date) ||
    a.name.localeCompare(b.name)
  );
}

const CARD_BILL_STATUS: Record<CardBillStatus, BillStatus> = {
  paid: 'paid',
  'rolled-over': 'paid',
  overdue: 'missed',
  closed: 'upcoming',
  open: 'scheduled',
  future: 'scheduled',
};

/** What was settled of a bill that is over, or what is left to pay of it. */
function getCardBillAmount({ status, projected, paid }: OutlookBill) {
  switch (status) {
    case 'paid':
      return projected;
    case 'rolled-over':
      return paid;
    default:
      return projected - paid;
  }
}

/** The card bills due in a month, next to the bills of the schedules. */
export function getCardBillOccurrences(
  bills: readonly OutlookBill[],
  cards: readonly Pick<CardSummary, 'accountId' | 'name'>[],
  today: string,
): BillOccurrence[] {
  const names = new Map(cards.map(card => [card.accountId, card.name]));
  return bills
    .filter(bill => getCardBillAmount(bill) > 0)
    .map(bill => ({
      id: `${bill.accountId}-${bill.month}`,
      scheduleId: null,
      cardAccountId: bill.accountId,
      name: names.get(bill.accountId) ?? '',
      date: bill.dueDate,
      amount: -getCardBillAmount(bill),
      isIncome: false,
      isEstimate: bill.status === 'open' || bill.status === 'future',
      status:
        bill.status === 'closed' && bill.dueDate === today
          ? 'due'
          : CARD_BILL_STATUS[bill.status],
    }));
}

export function getBillTotals(
  occurrences: readonly BillOccurrence[],
): BillTotals {
  return occurrences.reduce<BillTotals>(
    (totals, occurrence) => {
      const isPaid = occurrence.status === 'paid';
      const amount = Math.abs(occurrence.amount);

      if (occurrence.isIncome) {
        if (isPaid) {
          totals.incomePaid += amount;
        } else {
          totals.incomePending += amount;
        }
      } else if (isPaid) {
        totals.expensesPaid += amount;
      } else {
        totals.expensesPending += amount;
      }

      if (occurrence.status === 'missed') {
        totals.missedCount += 1;
      }

      return totals;
    },
    {
      expensesPending: 0,
      expensesPaid: 0,
      incomePending: 0,
      incomePaid: 0,
      missedCount: 0,
    },
  );
}
