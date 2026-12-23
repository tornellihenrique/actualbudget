import type { Transaction } from 'pluggy-sdk';

import {
  getTransactionDateCorrected,
  hasDatedInstallments,
} from './installment-dates';

const now = new Date('2026-12-23T12:00:00.000Z');

function installment({
  date,
  number,
  total,
  purchaseDate,
  description = 'PGZ FERRARIGA BARRETOS',
  amount = 580.75,
}: {
  date: string;
  number?: number;
  total?: number;
  purchaseDate?: string;
  description?: string;
  amount?: number;
}) {
  return {
    date: new Date(date),
    description,
    descriptionRaw: description,
    amount,
    creditCardMetadata: {
      installmentNumber: number,
      totalInstallments: total,
      purchaseDate: purchaseDate ? new Date(purchaseDate) : undefined,
    },
  } as Transaction;
}

function correctedDates(transactions: Transaction[]) {
  const dated = hasDatedInstallments(transactions, now);
  return transactions.map(trans =>
    getTransactionDateCorrected(trans, dated).toISOString().slice(0, 10),
  );
}

describe('installment dates', () => {
  it('spreads installments that repeat the purchase date', () => {
    expect(
      correctedDates([
        installment({
          date: '2026-05-03',
          number: 1,
          total: 2,
          purchaseDate: '2026-05-03',
          description: 'DIGIPIXOSASCOBRA  01/02',
        }),
        installment({
          date: '2026-07-10',
          number: 2,
          total: 2,
          purchaseDate: '2026-05-03',
          description: 'DIGIPIXOSASCOBRA  02/02',
        }),
      ]),
    ).toEqual(['2026-05-03', '2026-06-03']);
  });

  it('keeps the dates of a bank that dates each installment', () => {
    expect(
      correctedDates([
        installment({
          date: '2026-07-15',
          number: 1,
          total: 10,
          amount: 580.83,
          description: 'pgz ferrariga          Barretos',
        }),
        installment({ date: '2026-08-15', number: 2, total: 10 }),
        installment({ date: '2026-11-15', number: 5, total: 10 }),
      ]),
    ).toEqual(['2026-07-15', '2026-08-15', '2026-11-15']);
  });

  it('keeps those dates when the purchase date is the installment date', () => {
    expect(
      correctedDates([
        installment({
          date: '2026-05-20',
          number: 1,
          total: 2,
          purchaseDate: '2026-05-20',
        }),
        installment({
          date: '2026-06-20',
          number: 2,
          total: 2,
          purchaseDate: '2026-06-20',
        }),
      ]),
    ).toEqual(['2026-05-20', '2026-06-20']);
  });

  it('treats a future purchase date as an installment date', () => {
    expect(
      correctedDates([
        installment({ date: '2027-04-15', number: 10, total: 10 }),
      ]),
    ).toEqual(['2027-04-15']);
  });

  it('spreads a lone installment with no evidence of its own dates', () => {
    expect(
      correctedDates([
        installment({ date: '2026-10-31', number: 5, total: 6 }),
      ]),
    ).toEqual(['2027-02-28']);
  });

  it('does not mistake separate purchases for dated installments', () => {
    expect(
      correctedDates([
        installment({ date: '2026-06-17', number: 1, total: 2, amount: 100 }),
        installment({ date: '2026-07-17', number: 2, total: 2, amount: 206 }),
        installment({ date: '2026-06-17', number: 2, total: 2, amount: 100 }),
      ]),
    ).toEqual(['2026-06-17', '2026-08-17', '2026-07-17']);
  });

  it('leaves other transactions alone', () => {
    expect(correctedDates([installment({ date: '2026-12-01' })])).toEqual([
      '2026-12-01',
    ]);
  });
});
