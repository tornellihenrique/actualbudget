import type { Transaction } from 'pluggy-sdk';

const DAY_MS = 24 * 60 * 60 * 1000;

//useful to avoid add month to day 31, which would result in day 01 skipping to the next month
export function addMonthsClamped(date: Date, months: number) {
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

function getBaseDate(trans: Transaction) {
  return trans.creditCardMetadata?.purchaseDate || trans.date;
}

function getInstallmentNumber(trans: Transaction) {
  return trans.creditCardMetadata?.installmentNumber ?? null;
}

function isSameDay(a: Date, b: Date) {
  return Math.abs(a.getTime() - b.getTime()) < DAY_MS;
}

// Banks round the first installment differently, so amounts only nearly match.
function isSamePurchase(a: Transaction, b: Transaction) {
  return (
    a.creditCardMetadata?.totalInstallments ===
      b.creditCardMetadata?.totalInstallments &&
    getMerchantKey(a) === getMerchantKey(b) &&
    Math.abs(a.amount - b.amount) <= 1
  );
}

function getMerchantKey(trans: Transaction) {
  return (trans.descriptionRaw || trans.description || '')
    .replace(/\d+\/\d+\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Whether the bank already dates each installment on its own month. Most banks
 * repeat the purchase date on every installment, but some (Inter) don't, and
 * shifting those by the installment number would count the months twice. A bank
 * is consistent across an account, so the whole account is decided together.
 */
export function hasDatedInstallments(
  transactions: Transaction[],
  now = new Date(),
) {
  const installments = transactions.filter(
    trans => (getInstallmentNumber(trans) ?? 0) > 0,
  );
  let dated = 0;
  let repeated = 0;

  installments.forEach((trans, index) => {
    const number = getInstallmentNumber(trans)!;
    const base = getBaseDate(trans);

    if (base.getTime() > now.getTime() + DAY_MS) {
      dated++;
    }

    for (const other of installments.slice(index + 1)) {
      const gap = getInstallmentNumber(other)! - number;
      if (gap === 0 || !isSamePurchase(trans, other)) {
        continue;
      }
      if (isSameDay(getBaseDate(other), base)) {
        repeated++;
      } else if (isSameDay(getBaseDate(other), addMonthsClamped(base, gap))) {
        dated++;
      }
    }
  });

  return dated > repeated;
}

export function getTransactionDateCorrected(
  trans: Transaction,
  datedInstallments: boolean,
) {
  const installmentNumber = getInstallmentNumber(trans);
  if (installmentNumber == null) {
    return trans.date;
  }

  const base = getBaseDate(trans);
  return datedInstallments
    ? base
    : addMonthsClamped(base, installmentNumber - 1);
}
