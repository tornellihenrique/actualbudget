import * as monthUtils from '@actual-app/core/shared/months';
import type { CardBill, CardSummary } from '@actual-app/core/types/models';

const MIN_MONTHS = 6;
const MAX_MONTHS = 12;

export type UpcomingBills = {
  months: string[];
  rows: { card: CardSummary; bills: (CardBill | null)[] }[];
  totals: number[];
};

/** Each card's bills from this month until its last installment. */
export function getUpcomingBills(
  cards: readonly CardSummary[],
  currentMonth: string,
): UpcomingBills {
  const lastBillMonth = cards
    .flatMap(card => card.bills.map(bill => bill.month))
    .reduce((last, month) => (month > last ? month : last), currentMonth);
  const reach = monthUtils.differenceInCalendarMonths(
    lastBillMonth,
    currentMonth,
  );
  const count = Math.min(Math.max(reach + 1, MIN_MONTHS), MAX_MONTHS);
  const months = Array.from({ length: count }, (_, index) =>
    monthUtils.addMonths(currentMonth, index),
  );
  const rows = cards.map(card => ({
    card,
    bills: months.map(
      month => card.bills.find(bill => bill.month === month) ?? null,
    ),
  }));

  return {
    months,
    rows,
    totals: months.map((_, index) =>
      rows.reduce((sum, { bills }) => sum + (bills[index]?.total ?? 0), 0),
    ),
  };
}
