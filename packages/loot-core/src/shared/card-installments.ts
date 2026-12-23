import type { CardInstallmentPlan, CardTransaction } from '#types/models';

import * as monthUtils from './months';

/** Banks put the rounding on the first installment. */
const AMOUNT_TOLERANCE = 100;

type BilledTransaction = { transaction: CardTransaction; month: string };

function cleanDescription(description: string) {
  return description
    .replace(/\s*\d{1,2}\/\d{1,2}\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function byNumber(a: { number: number }, b: { number: number }) {
  return a.number - b.number;
}

/** Groups the installments of each purchase, whichever bills they are on. */
export function getInstallmentPlans(
  accountId: string,
  purchases: readonly BilledTransaction[],
  openMonth: string,
): CardInstallmentPlan[] {
  type Draft = Omit<
    CardInstallmentPlan,
    'firstMonth' | 'lastMonth' | 'remainingCount' | 'remainingAmount'
  > & { key: string };
  const drafts: Draft[] = [];

  for (const { transaction, month } of purchases) {
    const { installment } = transaction;
    if (!installment || transaction.amount >= 0) {
      continue;
    }

    const amount = -transaction.amount;
    const description = cleanDescription(transaction.description);
    const firstMonth = monthUtils.subMonths(month, installment.number - 1);
    const key = [description.toLowerCase(), installment.total, firstMonth].join(
      '|',
    );
    const entry = {
      transactionId: transaction.id,
      month,
      number: installment.number,
      amount,
    };

    const existing = drafts.find(
      draft =>
        draft.key === key &&
        Math.abs(draft.entries[0].amount - amount) <= AMOUNT_TOLERANCE &&
        !draft.entries.some(other => other.number === entry.number),
    );
    if (existing) {
      existing.entries.push(entry);
      existing.categoryId ??= transaction.categoryId;
    } else {
      drafts.push({
        key,
        id: transaction.id,
        accountId,
        description,
        categoryId: transaction.categoryId,
        total: installment.total,
        entries: [entry],
      });
    }
  }

  return drafts
    .map(({ key: _key, ...draft }) => {
      const entries = [...draft.entries].sort(byNumber);
      const remaining = entries.filter(entry => entry.month >= openMonth);
      const last = entries[entries.length - 1];
      return {
        ...draft,
        entries,
        firstMonth: monthUtils.subMonths(
          entries[0].month,
          entries[0].number - 1,
        ),
        lastMonth: monthUtils.addMonths(last.month, draft.total - last.number),
        remainingCount: remaining.length,
        remainingAmount: remaining.reduce((sum, e) => sum + e.amount, 0),
      };
    })
    .sort(
      (a, b) =>
        a.lastMonth.localeCompare(b.lastMonth) ||
        a.description.localeCompare(b.description),
    );
}
