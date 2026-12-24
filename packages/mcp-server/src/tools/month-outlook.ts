import { z } from 'zod';

import type { Lib } from '#budget';

import type { ToolRegistrar } from './context';
import { jsonResult, toAmount } from './format';

const DEFAULT_MONTHS_EACH_WAY = 3;
const MAX_MONTHS_EACH_WAY = 24;

export function loadMonthOutlook(
  lib: Lib,
  request: { month?: string; monthsBack: number; monthsAhead: number },
) {
  return lib.send('month-outlook', request);
}

type MonthOutlook = Awaited<ReturnType<typeof loadMonthOutlook>>;
type OutlookMonth = MonthOutlook['months'][number];
type OutlookScenario = OutlookMonth['projected'];
type OutlookCategory = MonthOutlook['categories'][number];

function describeScenario(scenario: OutlookScenario) {
  return {
    income: toAmount(scenario.income),
    spending: toAmount(scenario.spending),
    saved: toAmount(scenario.saved),
    card_bills: toAmount(scenario.cardBills),
    closing_balance: toAmount(scenario.closingBalance),
  };
}

export function describeOutlookMonth(month: OutlookMonth) {
  return {
    month: month.month,
    kind: month.kind,
    ...(month.kind === 'past'
      ? { actual: describeScenario(month.projected) }
      : {}),
    ...(month.atPace
      ? {
          at_recent_pace: {
            ...describeScenario(month.atPace),
            ...(month.margin
              ? {
                  closing_balance_margin: toAmount(month.margin.closingBalance),
                  spending_margin: toAmount(month.margin.spending),
                }
              : {}),
          },
        }
      : {}),
    ...(month.planned
      ? { following_the_budget: describeScenario(month.planned) }
      : {}),
    income_budgeted: toAmount(month.incomeBudgeted),
    spending_budgeted: toAmount(month.spendingBudgeted),
    ...(month.budgetFrom ? { budget_assumed_from: month.budgetFrom } : {}),
  };
}

function describeCashFlow({ cash }: OutlookMonth) {
  return {
    opening: toAmount(cash.opening),
    income_received: toAmount(cash.incomeReceived),
    income_expected: toAmount(cash.incomeExpected),
    paid_from_the_bank: toAmount(cash.bankSpent),
    scheduled_bills_unpaid: toAmount(cash.bankScheduled),
    everyday_spending_expected: toAmount(cash.bankEstimated),
    card_bills_paid: toAmount(cash.cardBillsPaid),
    card_bills_due: toAmount(cash.cardBillsDue),
    other_transfers: toAmount(cash.otherTransfers),
    balance_now: toAmount(cash.current),
  };
}

function describeCategory(category: OutlookCategory) {
  return {
    category: category.name || 'Uncategorized',
    ...(category.groupName ? { group: category.groupName } : {}),
    budgeted: toAmount(category.budgeted),
    spent: toAmount(category.spent),
    projected: toAmount(category.projected),
    recent_average:
      category.typical == null ? null : toAmount(category.typical),
    pace: category.pace,
  };
}

/** The money a month ends with, in the few figures worth quoting. */
export function summarizeOutlook(outlook: MonthOutlook) {
  const month = outlook.months.find(({ month }) => month === outlook.month);
  return {
    ...(month ? describeOutlookMonth(month) : {}),
    ...(outlook.allowance && month?.kind === 'current'
      ? {
          left_to_spend: {
            total: toAmount(outlook.allowance.left),
            per_day: toAmount(outlook.allowance.perDay),
            days: outlook.allowance.days,
          },
        }
      : {}),
  };
}

export function describeStaleAccounts({ staleAccounts }: MonthOutlook) {
  return staleAccounts.map(({ name, lastTransactionDate }) => ({
    account: name,
    last_transaction: lastTransactionDate,
  }));
}

export const registerMonthOutlookTools: ToolRegistrar = (server, ctx) => {
  const range = z.number().int().min(0).max(MAX_MONTHS_EACH_WAY).optional();

  server.registerTool(
    'get_month_outlook',
    {
      title: 'How the month ends',
      description:
        "Use this for how much money there will be at the end of a month, whether spending is on pace, how much can still be spent, and months ahead or back. Money is counted in the bank accounts only: a card purchase leaves the bank when its bill is paid. Every month runs from its first to its last day. Two forecasts: at_recent_pace follows the last months' spending, scheduled bills and card bills, with a margin that held in 8 of 10 past months; following_the_budget assumes the budget is respected, from today on or, in later months, from where the current one is heading. Quote at_recent_pace for the current month and following_the_budget for later ones, which is what the app shows; at_recent_pace leaves one-offs outside the budget out of later months. Spending and bills are positive here. Lists each category's pace, the month's bills and income with their status, and accounts whose bank connection seems to have stopped, which make the month incomplete.",
      inputSchema: {
        month: z
          .string()
          .regex(/^\d{4}-\d{2}$/)
          .optional()
          .describe('YYYY-MM to detail; defaults to the current month'),
        months_back: range.describe(
          `Past months to compare; defaults to ${DEFAULT_MONTHS_EACH_WAY}`,
        ),
        months_ahead: range.describe(
          `Future months to project; defaults to ${DEFAULT_MONTHS_EACH_WAY}`,
        ),
      },
      annotations: { readOnlyHint: true },
    },
    ({
      month,
      months_back: monthsBack = DEFAULT_MONTHS_EACH_WAY,
      months_ahead: monthsAhead = DEFAULT_MONTHS_EACH_WAY,
    }) =>
      ctx.session.read(async lib => {
        const outlook = await loadMonthOutlook(lib, {
          month,
          monthsBack,
          monthsAhead,
        });
        const detailed = outlook.months.find(
          other => other.month === outlook.month,
        );
        return jsonResult({
          today: outlook.today,
          ...summarizeOutlook(outlook),
          ...(detailed ? { bank_balance: describeCashFlow(detailed) } : {}),
          accounts_not_syncing: describeStaleAccounts(outlook),
          categories: outlook.categories
            .filter(({ isIncome }) => !isIncome)
            .map(describeCategory),
          expected_outside_the_budget: toAmount(outlook.unplanned),
          bills_and_income: outlook.occurrences.map(occurrence => ({
            name: occurrence.name,
            date: occurrence.date,
            amount: toAmount(occurrence.amount),
            status: occurrence.status,
            ...(occurrence.isEstimate ? { estimate: true } : {}),
            ...(occurrence.cardAccountId ? { card_bill: true } : {}),
          })),
          other_months: outlook.months
            .filter(other => other.month !== outlook.month)
            .map(describeOutlookMonth),
        });
      }),
  );
};
