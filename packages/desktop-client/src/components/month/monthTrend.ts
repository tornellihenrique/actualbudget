import type { OutlookMonth } from '@actual-app/core/types/models';

export type TrendPoint = {
  month: string;
  /** What was in the bank at the end of a month that is over. */
  actual: number | null;
  projected: number | null;
  /** The likely range of the projection. */
  range: [number, number] | null;
  /** The recent pace, once the projection follows the budget instead. */
  atPace: number | null;
  isBudgeted: boolean;
};

/** Whether what to expect of the month comes from its budget. */
export function isBudgetProjection({ kind, planned }: OutlookMonth) {
  return kind === 'future' && planned != null;
}

/** The money in the bank at the end of each month, one line per scenario. */
export function getTrendPoints(months: readonly OutlookMonth[]): TrendPoint[] {
  const lastPast = months.filter(({ kind }) => kind === 'past').at(-1);
  const hasBudget = months.some(isBudgetProjection);

  return months.map(outlook => {
    const { month, kind, projected, atPace, margin } = outlook;
    const balance = projected.closingBalance;

    if (kind === 'past') {
      // The other lines start where the past ends.
      const start = outlook === lastPast ? balance : null;
      return {
        month,
        actual: balance,
        projected: start,
        range: start == null ? null : [start, start],
        atPace: null,
        isBudgeted: false,
      };
    }
    return {
      month,
      actual: null,
      projected: balance,
      range: margin && [
        balance - margin.closingBalance,
        balance + margin.closingBalance,
      ],
      atPace: hasBudget ? (atPace?.closingBalance ?? null) : null,
      isBudgeted: isBudgetProjection(outlook),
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
