import type { OutlookMonth } from '@actual-app/core/types/models';

export type TrendPoint = {
  month: string;
  /** What was in the bank at the end of a month that is over. */
  actual: number | null;
  projected: number | null;
  /** The likely range of the projection. */
  range: [number, number] | null;
  planned: number | null;
};

/** The money in the bank at the end of each month, one line per scenario. */
export function getTrendPoints(months: readonly OutlookMonth[]): TrendPoint[] {
  const lastPast = months.filter(({ kind }) => kind === 'past').at(-1);

  return months.map(outlook => {
    const { month, kind, projected, planned, margin } = outlook;
    const balance = projected.closingBalance;

    if (kind === 'past') {
      // The other lines start where the past ends.
      const start = outlook === lastPast ? balance : null;
      return {
        month,
        actual: balance,
        projected: start,
        range: start == null ? null : [start, start],
        planned: start,
      };
    }
    const spread = margin?.closingBalance ?? 0;
    return {
      month,
      actual: null,
      projected: balance,
      range: [balance - spread, balance + spread],
      planned: planned?.closingBalance ?? null,
    };
  });
}

/** Months within `reach` of the current one, whichever way. */
export function getMonthsWithin(
  months: readonly OutlookMonth[],
  reach: number,
) {
  const current = months.findIndex(({ kind }) => kind === 'current');
  return months.slice(Math.max(current - reach, 0), current + reach + 1);
}
