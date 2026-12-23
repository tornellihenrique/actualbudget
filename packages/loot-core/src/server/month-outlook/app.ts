import { createApp } from '#server/app';
import { getCards } from '#server/cards/card-data';
import {
  compareOccurrences,
  getCardBillOccurrences,
} from '#shared/bill-occurrences';
import type { BillOccurrence } from '#shared/bill-occurrences';
import { getMonthOutlook } from '#shared/month-outlook';
import * as monthUtils from '#shared/months';
import type { CardSummary, MonthOutlook } from '#types/models';

import {
  getOutlookAccounts,
  getOutlookBudgets,
  getOutlookCategories,
  getOutlookSchedules,
  getOutlookTransactions,
} from './outlook-data';

const DEFAULT_MONTHS_BACK = 12;
const DEFAULT_MONTHS_AHEAD = 6;

export type MonthOutlookRequest = {
  /** The month to detail. Defaults to the current one. */
  month?: string;
  monthsBack?: number;
  monthsAhead?: number;
};

export type MonthOutlookResult = MonthOutlook & {
  cards: CardSummary[];
  /** The month's scheduled bills and income, and its card bills. */
  occurrences: BillOccurrence[];
};

export type MonthOutlookHandlers = {
  'month-outlook': typeof getOutlook;
};

async function getOutlook({
  month,
  monthsBack = DEFAULT_MONTHS_BACK,
  monthsAhead = DEFAULT_MONTHS_AHEAD,
}: MonthOutlookRequest = {}): Promise<MonthOutlookResult> {
  const today = monthUtils.currentDay();
  const currentMonth = monthUtils.getMonth(today);
  const focusMonth = month ?? currentMonth;
  const cards = await getCards(today);
  // Reach the asked month even when it is out of the usual range.
  const back = Math.max(
    monthsBack,
    monthUtils.differenceInCalendarMonths(currentMonth, focusMonth),
  );
  const ahead = Math.max(
    monthsAhead,
    monthUtils.differenceInCalendarMonths(focusMonth, currentMonth),
  );
  const { occurrences, scheduled } = await getOutlookSchedules({
    focusMonth,
    months: monthUtils.rangeInclusive(
      currentMonth,
      monthUtils.addMonths(currentMonth, ahead),
    ),
    cards,
  });

  const outlook = getMonthOutlook({
    today,
    month: focusMonth,
    monthsBack: back,
    monthsAhead: ahead,
    accounts: await getOutlookAccounts(cards),
    categories: await getOutlookCategories(),
    transactions: await getOutlookTransactions(),
    budgets: await getOutlookBudgets(),
    scheduled,
    cards,
  });
  const bills =
    outlook.months.find(other => other.month === focusMonth)?.bills ?? [];

  return {
    ...outlook,
    cards,
    occurrences: [
      ...occurrences,
      ...getCardBillOccurrences(bills, cards, today),
    ].sort(compareOccurrences),
  };
}

export const app = createApp<MonthOutlookHandlers>();
app.method('month-outlook', getOutlook);
