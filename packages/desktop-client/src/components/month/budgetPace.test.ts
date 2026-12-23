import type { OutlookCategory } from '@actual-app/core/types/models';

import { getPaceBar, getPaceCategories } from './budgetPace';

function makeCategory(category: Partial<OutlookCategory>): OutlookCategory {
  return {
    id: 'food',
    name: 'Food',
    groupId: 'group',
    groupName: 'Group',
    isIncome: false,
    budgeted: 1000,
    spent: 500,
    committed: 0,
    projected: 900,
    typical: null,
    pace: 'on-track',
    ...category,
  };
}

describe('getPaceCategories', () => {
  it('puts what is over budget first, by how much', () => {
    const categories = getPaceCategories([
      makeCategory({ id: 'fine' }),
      makeCategory({ id: 'over', pace: 'over', projected: 1100 }),
      makeCategory({ id: 'risk', pace: 'at-risk', projected: 5000 }),
      makeCategory({ id: 'far-over', pace: 'over', projected: 3000 }),
    ]);

    expect(categories.map(({ id }) => id)).toEqual([
      'far-over',
      'over',
      'risk',
      'fine',
    ]);
  });

  it('leaves out income and categories not in use', () => {
    expect(
      getPaceCategories([
        makeCategory({ isIncome: true }),
        makeCategory({ budgeted: 0, spent: 0, projected: 0 }),
      ]),
    ).toEqual([]);
  });
});

describe('getPaceBar', () => {
  it('fills up to the budget while under it', () => {
    expect(getPaceBar(makeCategory({}))).toEqual({
      spent: 0.5,
      projected: 0.9,
      budget: 1,
    });
  });

  it('shows where the budget was when over it', () => {
    expect(getPaceBar(makeCategory({ spent: 1500, projected: 2000 }))).toEqual({
      spent: 0.75,
      projected: 1,
      budget: 0.5,
    });
  });

  it('has no negative parts when more was refunded than spent', () => {
    expect(getPaceBar(makeCategory({ spent: -200, projected: -200 }))).toEqual({
      spent: 0,
      projected: 0,
      budget: 1,
    });
  });
});
