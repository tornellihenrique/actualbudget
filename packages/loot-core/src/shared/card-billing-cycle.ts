import type { CardSettings, ReportedCardBill } from '#types/models';

import * as monthUtils from './months';

const DEFAULT_DUE_DAY = 10;
const DEFAULT_CLOSING_OFFSET = 7;
const MIN_CLOSING_OFFSET = 4;
const MAX_CLOSING_OFFSET = 20;
const CYCLES_TO_LEARN_FROM = 6;
const MIN_CYCLES_TO_LEARN_FROM = 2;

export type BilledPurchase = { month: string; date: string };

export type BillingCycle = {
  dueDay: number;
  closingDay: number;
  getDueDate: (month: string) => string;
  /** First day whose purchases go to the bill after `month`'s. */
  getClosingDate: (month: string) => string;
  /** The due month of the bill a purchase made on `date` goes to. */
  getBillMonth: (date: string) => string;
};

function dayInMonth(month: string, day: number) {
  const lastDay = monthUtils.getDay(monthUtils.lastDayOfMonth(month));
  return `${month}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
}

function getMedian(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function getMostCommon(values: number[]) {
  const counts = new Map<number, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0];
}

/**
 * How many days before the due date the bill closes, learned from which bill
 * the bank put the owner's purchases on.
 */
function learnClosingOffset(
  purchases: readonly BilledPurchase[],
  getDueDate: (month: string) => string,
) {
  const firstPurchase = new Map<string, string>();
  const lastPurchase = new Map<string, string>();
  for (const { month, date } of purchases) {
    if (date < (firstPurchase.get(month) ?? '9999')) {
      firstPurchase.set(month, date);
    }
    if (date > (lastPurchase.get(month) ?? '')) {
      lastPurchase.set(month, date);
    }
  }

  const offsets = [...lastPurchase]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .flatMap(([month, last]) => {
      const next = firstPurchase.get(monthUtils.addMonths(month, 1));
      if (!next || next <= last) {
        return [];
      }
      const offset = monthUtils.differenceInCalendarDays(
        getDueDate(month),
        next,
      );
      return offset >= MIN_CLOSING_OFFSET && offset <= MAX_CLOSING_OFFSET
        ? [offset]
        : [];
    })
    .slice(0, CYCLES_TO_LEARN_FROM);

  return offsets.length >= MIN_CYCLES_TO_LEARN_FROM ? getMedian(offsets) : null;
}

export function getBillingCycle({
  settings,
  reportedBills,
  purchases,
}: {
  settings: CardSettings;
  reportedBills: readonly ReportedCardBill[];
  purchases: readonly BilledPurchase[];
}): BillingCycle {
  const reported = new Map(
    reportedBills.map(bill => [monthUtils.getMonth(bill.dueDate), bill]),
  );
  const recentDueDays = reportedBills
    .slice(-CYCLES_TO_LEARN_FROM * 2)
    .map(bill => monthUtils.getDay(bill.dueDate));
  const dueDay =
    settings.dueDay ?? getMostCommon(recentDueDays) ?? DEFAULT_DUE_DAY;

  function getDueDate(month: string) {
    return reported.get(month)?.dueDate ?? dayInMonth(month, dueDay);
  }

  const offset =
    learnClosingOffset(purchases, getDueDate) ?? DEFAULT_CLOSING_OFFSET;

  function getClosingDate(month: string) {
    const dueDate = getDueDate(month);
    if (settings.closingDay != null) {
      const sameMonth = dayInMonth(month, settings.closingDay);
      return sameMonth < dueDate
        ? sameMonth
        : dayInMonth(monthUtils.prevMonth(month), settings.closingDay);
    }
    return (
      reported.get(month)?.closingDate ?? monthUtils.subDays(dueDate, offset)
    );
  }

  function getBillMonth(date: string) {
    const month = monthUtils.getMonth(date);
    return (
      [month, monthUtils.addMonths(month, 1)].find(
        candidate => date < getClosingDate(candidate),
      ) ?? monthUtils.addMonths(month, 2)
    );
  }

  return {
    dueDay,
    closingDay:
      settings.closingDay ??
      monthUtils.getDay(
        monthUtils.subDays(dayInMonth('2026-07', dueDay), offset),
      ),
    getDueDate,
    getClosingDate,
    getBillMonth,
  };
}
