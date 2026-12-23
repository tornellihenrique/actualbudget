import type {
  CardBill,
  CardBillStatus,
  CardInstallmentPlan,
  CardSettings,
  CardSummary,
  CardTransaction,
  ReportedCard,
  ReportedCardBill,
} from '#types/models';

import { getBillingCycle } from './card-billing-cycle';
import type { BillingCycle } from './card-billing-cycle';
import { getInstallmentPlans } from './card-installments';
import * as monthUtils from './months';
import { groupBy } from './util';

/** Banks round, so a few cents left over is a paid bill. */
const PAID_TOLERANCE = 100;
/** How far the learned closing date can be from the real one. */
const CLOSING_DATE_SLACK = 1;
const PAYMENT_PATTERN = /pagamento|pagto|pgto|payment/i;

export type CardInput = {
  accountId: string;
  name: string;
  settings: CardSettings;
  reported: ReportedCard | null;
  transactions: readonly CardTransaction[];
};

type Ledger = {
  cycle: BillingCycle;
  purchases: { transaction: CardTransaction; month: string }[];
  payments: CardTransaction[];
};

export function isCardPayment(transaction: CardTransaction) {
  return (
    transaction.amount > 0 &&
    (transaction.isTransfer ||
      (transaction.categoryId == null &&
        PAYMENT_PATTERN.test(transaction.description)))
  );
}

function buildLedger(
  transactions: readonly CardTransaction[],
  settings: CardSettings,
  reportedBills: readonly ReportedCardBill[],
): Ledger {
  const billMonthsById = new Map(
    reportedBills.map(bill => [bill.id, monthUtils.getMonth(bill.dueDate)]),
  );
  const payments: CardTransaction[] = [];
  const purchases: CardTransaction[] = [];
  for (const transaction of transactions) {
    if (transaction.isStartingBalance) {
      continue;
    }
    (isCardPayment(transaction) ? payments : purchases).push(transaction);
  }

  const cycle = getBillingCycle({
    settings,
    reportedBills,
    purchases: purchases.flatMap(purchase => {
      const month =
        billMonthsById.get(purchase.billId ?? '') ?? purchase.billMonth;
      return month && !purchase.installment && purchase.amount < 0
        ? [{ month, date: purchase.date }]
        : [];
    }),
  });

  function getMonth({ billId, billMonth, installment, date }: CardTransaction) {
    const known = billMonthsById.get(billId ?? '');
    if (known) {
      return known;
    }
    // Banks have also filled this in with the month of the purchase, so it
    // only counts for a bill that was still open on the day.
    if (
      billMonth &&
      (installment ||
        date <=
          monthUtils.addDays(
            cycle.getClosingDate(billMonth),
            CLOSING_DATE_SLACK,
          ))
    ) {
      return billMonth;
    }
    return cycle.getBillMonth(date);
  }

  return {
    cycle,
    payments: payments.sort((a, b) => a.date.localeCompare(b.date)),
    purchases: purchases.map(transaction => ({
      transaction,
      month: getMonth(transaction),
    })),
  };
}

type Draft = Omit<CardBill, 'status' | 'paid' | 'remaining' | 'paymentIds'>;

function draftBills(
  accountId: string,
  { purchases, cycle }: Ledger,
  reportedBills: readonly ReportedCardBill[],
  today: string,
): Draft[] {
  const reported = new Map(
    reportedBills.map(bill => [monthUtils.getMonth(bill.dueDate), bill]),
  );
  const openMonth = cycle.getBillMonth(today);
  const months = [
    openMonth,
    ...reported.keys(),
    ...purchases.map(purchase => purchase.month),
  ].sort();
  const byMonth = groupBy(purchases, 'month');

  return monthUtils
    .rangeInclusive(months[0], months[months.length - 1])
    .map(month => {
      const own = byMonth.get(month) ?? [];
      const computed = own.reduce((sum, p) => sum - p.transaction.amount, 0);
      const bill = reported.get(month);
      const isClosed = month < openMonth;
      const total = (isClosed ? bill?.total : null) ?? computed;

      return {
        accountId,
        month,
        dueDate: cycle.getDueDate(month),
        closingDate: cycle.getClosingDate(month),
        total,
        minimumPayment: isClosed ? (bill?.minimumPayment ?? null) : null,
        installments: own.reduce(
          (sum, { transaction }) =>
            transaction.installment ? sum - transaction.amount : sum,
          0,
        ),
        unexplained: total - computed,
        transactionIds: own.map(p => p.transaction.id),
      };
    });
}

/**
 * A payment settles the last bill that had closed by then. Whatever it pays
 * beyond that goes to the bill after it, which covers paying ahead.
 */
function allocatePayments(
  drafts: readonly Draft[],
  payments: readonly CardTransaction[],
) {
  const paid = drafts.map(() => 0);
  const paymentIds = drafts.map((): string[] => []);

  for (const payment of payments) {
    const next = drafts.findIndex(draft => payment.date < draft.closingDate);
    const lastClosed = next === -1 ? drafts.length - 1 : next - 1;
    let left = payment.amount;

    for (
      let index = Math.max(lastClosed, 0);
      index < drafts.length && left > 0;
      index++
    ) {
      const due = drafts[index].total - paid[index];
      const share = index > lastClosed ? left : Math.min(left, due);
      if (share <= 0) {
        continue;
      }
      paid[index] += share;
      paymentIds[index].push(payment.id);
      left -= share;
    }
  }

  return { paid, paymentIds };
}

function getBillStatus({
  draft,
  remaining,
  openMonth,
  firstKnownDate,
  today,
}: {
  draft: Draft;
  remaining: number;
  openMonth: string;
  firstKnownDate: string;
  today: string;
}): CardBillStatus {
  if (draft.month > openMonth) {
    return 'future';
  }
  if (draft.month === openMonth) {
    return 'open';
  }
  // The account was added after these were paid.
  if (draft.dueDate < firstKnownDate || remaining <= PAID_TOLERANCE) {
    return 'paid';
  }
  if (draft.month < monthUtils.prevMonth(openMonth)) {
    return 'rolled-over';
  }
  return draft.dueDate < today ? 'overdue' : 'closed';
}

/** When the account's own history starts; before it, bills count as paid. */
function getFirstKnownDate(
  transactions: readonly CardTransaction[],
  today: string,
) {
  const start = transactions.find(transaction => transaction.isStartingBalance);
  return (
    start?.date ??
    transactions.reduce(
      (first, { date }) => (date < first ? date : first),
      today,
    )
  );
}

export function getCardSummary(input: CardInput, today: string): CardSummary {
  const { accountId, name, settings, reported, transactions } = input;
  const reportedBills = [...(reported?.bills ?? [])].sort((a, b) =>
    a.dueDate.localeCompare(b.dueDate),
  );
  const ledger = buildLedger(transactions, settings, reportedBills);
  const { cycle, payments, purchases } = ledger;
  const openMonth = cycle.getBillMonth(today);
  const drafts = draftBills(accountId, ledger, reportedBills, today);
  const { paid, paymentIds } = allocatePayments(drafts, payments);
  const firstKnownDate = getFirstKnownDate(transactions, today);

  const bills = drafts.map((draft, index): CardBill => {
    const isBeforeHistory =
      draft.month < openMonth && draft.dueDate < firstKnownDate;
    const paidAmount = isBeforeHistory ? draft.total : paid[index];
    const remaining = draft.total - paidAmount;
    const status = getBillStatus({
      draft,
      remaining,
      openMonth,
      firstKnownDate,
      today,
    });
    return {
      ...draft,
      status,
      paid: paidAmount,
      // A bill that rolled over is owed through the bills after it.
      remaining:
        status === 'paid' || status === 'rolled-over'
          ? 0
          : Math.max(remaining, 0),
      paymentIds: paymentIds[index],
    };
  });

  const creditLimit = settings.creditLimit ?? reported?.creditLimit ?? null;
  const owed = bills.reduce((sum, bill) => sum + bill.remaining, 0);

  return {
    accountId,
    name,
    brand: reported?.brand ?? null,
    level: reported?.level ?? null,
    settings,
    creditLimit,
    owed,
    availableLimit: creditLimit == null ? null : creditLimit - owed,
    closingDay: cycle.closingDay,
    dueDay: cycle.dueDay,
    bills,
    plans: getInstallmentPlans(accountId, purchases, openMonth),
    unmatchedPayments: payments
      .filter(payment => !payment.isTransfer)
      .map(({ id, date, amount }) => ({ id, date, amount })),
  };
}

export function findBill(
  card: Pick<CardSummary, 'bills'>,
  month: string,
): CardBill | undefined {
  return card.bills.find(bill => bill.month === month);
}

export function getOpenBill(
  card: Pick<CardSummary, 'bills'>,
): CardBill | undefined {
  return card.bills.find(bill => bill.status === 'open');
}

/** The bill to act on: one waiting for payment, otherwise the open one. */
export function getCurrentBill(
  card: Pick<CardSummary, 'bills'>,
): CardBill | undefined {
  return (
    card.bills.find(
      bill => bill.status === 'overdue' || bill.status === 'closed',
    ) ?? getOpenBill(card)
  );
}

/** The month of the bill a purchase made on `date` is going to be on. */
export function getBillMonth(
  card: Pick<CardSummary, 'bills' | 'closingDay' | 'dueDay'>,
  date: string,
): string {
  const bill = card.bills.find(({ closingDate }) => date < closingDate);
  return (
    bill?.month ??
    getBillingCycle({
      settings: { closingDay: card.closingDay, dueDay: card.dueDay },
      reportedBills: [],
      purchases: [],
    }).getBillMonth(date)
  );
}

export function getActivePlans(
  card: Pick<CardSummary, 'plans'>,
): CardInstallmentPlan[] {
  return card.plans.filter(plan => plan.remainingCount > 0);
}
