import { z } from 'zod';

import type { Lib } from '#budget';

import type { ToolRegistrar } from './context';
import { currentDay, jsonResult, toAmount } from './format';
import { loadLookups } from './lookups';

const DEFAULT_PAST_BILLS = 3;

function loadCards(lib: Lib) {
  return lib.send('cards-get');
}

export type CardSummary = Awaited<ReturnType<typeof loadCards>>[number];
export type CardBill = CardSummary['bills'][number];
type CardInstallmentPlan = CardSummary['plans'][number];

function isAwaitingPayment({ status }: Pick<CardBill, 'status'>) {
  return status === 'closed' || status === 'overdue';
}

/**
 * The current bill is the one waiting for payment, otherwise the one still
 * taking purchases; the next bill is the one after it. Bills come oldest first.
 */
export function selectCardBills(bills: readonly CardBill[]) {
  const current =
    bills.find(isAwaitingPayment) ?? bills.find(bill => bill.status === 'open');
  const next = current && bills.find(bill => bill.month > current.month);
  return { current, next };
}

export function describeCardBill(bill: CardBill | undefined) {
  if (!bill) return null;
  return {
    month: bill.month,
    status: bill.status,
    due_date: bill.dueDate,
    closing_date: bill.closingDate,
    total: toAmount(bill.total),
    minimum: bill.minimumPayment == null ? null : toAmount(bill.minimumPayment),
    paid: toAmount(bill.paid),
    remaining: toAmount(bill.remaining),
    in_installments: toAmount(bill.installments),
    ...(bill.unexplained !== 0
      ? { missing_from_synced_purchases: toAmount(bill.unexplained) }
      : {}),
  };
}

function describePlan(plan: CardInstallmentPlan) {
  return {
    description: plan.description,
    installments: plan.total,
    remaining_count: plan.remainingCount,
    remaining_amount: toAmount(plan.remainingAmount),
    first_bill: plan.firstMonth,
    last_bill: plan.lastMonth,
  };
}

export function describeCard(card: CardSummary, pastBills: number) {
  const { current, next } = selectCardBills(card.bills);
  const currentIndex = current ? card.bills.indexOf(current) : -1;
  const past = card.bills.slice(0, Math.max(currentIndex, 0));
  const later = next ? card.bills.slice(card.bills.indexOf(next) + 1) : [];

  return {
    account: card.name,
    closing_day: card.closingDay,
    due_day: card.dueDay,
    ...(card.creditLimit == null
      ? {}
      : { credit_limit: toAmount(card.creditLimit) }),
    ...(card.availableLimit == null
      ? {}
      : { available_limit: toAmount(card.availableLimit) }),
    owed_including_future_installments: toAmount(card.owed),
    current: describeCardBill(current),
    next: describeCardBill(next),
    later: later.map(describeCardBill),
    past: pastBills > 0 ? past.slice(-pastBills).map(describeCardBill) : [],
    installments: card.plans
      .filter(plan => plan.remainingCount > 0)
      .map(describePlan),
    ...(card.unmatchedPayments.length > 0
      ? {
          payments_without_a_bank_withdrawal: card.unmatchedPayments.map(
            ({ id, date, amount }) => ({ id, date, amount: toAmount(amount) }),
          ),
        }
      : {}),
  };
}

export const registerCardBillTools: ToolRegistrar = (server, ctx) => {
  server.registerTool(
    'get_card_bills',
    {
      title: 'Credit card bills',
      description:
        'The bills (faturas) of every credit card, by the month they are due: the current one (waiting for payment, otherwise the one still taking purchases), the next, the later ones with the installments already committed, and the last few past ones. Also the limit and the installment purchases still being billed. Status is open (still taking purchases), closed (waiting for payment), overdue, paid, rolled-over or future. Closed totals are what the bank reports; open and future ones add up the purchases so far. Card accounts hold every future installment, so use these bills and never the account balance to say what is owed now.',
      inputSchema: {
        account: z.string().optional().describe('Card account name or id'),
        past_bills: z
          .number()
          .int()
          .min(0)
          .max(24)
          .optional()
          .describe(`Past bills to list; defaults to ${DEFAULT_PAST_BILLS}`),
      },
      annotations: { readOnlyHint: true },
    },
    ({ account, past_bills: pastBills = DEFAULT_PAST_BILLS }) =>
      ctx.session.read(async lib => {
        const accountId = account
          ? (await loadLookups()).accountId(account)
          : undefined;
        const cards = (await loadCards(lib)).filter(
          card => !accountId || card.accountId === accountId,
        );
        return jsonResult({
          today: currentDay(),
          cards: cards.map(card => describeCard(card, pastBills)),
        });
      }),
  );
};
