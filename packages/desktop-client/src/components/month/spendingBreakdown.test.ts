import type { OutlookCategory } from '@actual-app/core/types/models';

import { getSpendingBreakdown, getSpendingScale } from './spendingBreakdown';

function makeCategory(category: Partial<OutlookCategory>): OutlookCategory {
  return {
    id: 'food',
    name: 'Food',
    groupId: 'home',
    groupName: 'Home',
    isIncome: false,
    budgeted: 0,
    spent: 0,
    committed: 0,
    projected: 0,
    typical: null,
    pace: 'on-track',
    ...category,
  };
}

const categories = [
  makeCategory({ id: 'food', name: 'Food', spent: 300, typical: 500 }),
  makeCategory({ id: 'rent', name: 'Rent', spent: 200, typical: 200 }),
  makeCategory({
    id: 'trip',
    name: 'Trip',
    groupId: 'leisure',
    groupName: 'Leisure',
    spent: 400,
  }),
  makeCategory({
    id: null,
    name: '',
    groupId: null,
    groupName: '',
    spent: 100,
  }),
  makeCategory({ id: 'salary', isIncome: true, spent: 9999 }),
  makeCategory({ id: 'unused', budgeted: 100 }),
];

describe('getSpendingBreakdown', () => {
  it('ranks what was spent on, leaving out income and unused categories', () => {
    const { items, total } = getSpendingBreakdown(categories, 'category');

    expect(total).toBe(1000);
    expect(items.map(({ id, share }) => [id, share])).toEqual([
      ['trip', 0.4],
      ['food', 0.3],
      ['rent', 0.2],
      [null, 0.1],
    ]);
  });

  it('adds categories up by group', () => {
    const { items, total } = getSpendingBreakdown(categories, 'group');

    expect(total).toBe(1000);
    expect(
      items.map(({ name, spent, typical }) => [name, spent, typical]),
    ).toEqual([
      ['Home', 500, 700],
      ['Leisure', 400, null],
      ['', 100, null],
    ]);
  });

  it('takes refunds off the total without giving them a share', () => {
    const { items, total } = getSpendingBreakdown(
      [
        makeCategory({ id: 'food', spent: 300 }),
        makeCategory({ id: 'refund', spent: -100 }),
      ],
      'category',
    );

    expect(total).toBe(200);
    expect(items.at(-1)).toMatchObject({ id: 'refund', share: null });
  });
});

it('scales bars to the largest amount shown', () => {
  const { items } = getSpendingBreakdown(categories, 'category');

  expect(getSpendingScale(items)).toBe(500);
});
