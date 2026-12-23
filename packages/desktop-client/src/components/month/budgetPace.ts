import type { OutlookCategory } from '@actual-app/core/types/models';

const PACE_ORDER: Record<OutlookCategory['pace'], number> = {
  over: 0,
  'at-risk': 1,
  unbudgeted: 2,
  'on-track': 3,
};

/** How far the projection is from the budget; positive when over it. */
export function getOvershoot({ projected, budgeted }: OutlookCategory) {
  return projected - budgeted;
}

function hasActivity({ budgeted, spent, projected }: OutlookCategory) {
  return budgeted !== 0 || spent !== 0 || projected !== 0;
}

/** Spending categories in use, the ones that need attention first. */
export function getPaceCategories(categories: readonly OutlookCategory[]) {
  return categories
    .filter(category => !category.isIncome && hasActivity(category))
    .sort(
      (a, b) =>
        PACE_ORDER[a.pace] - PACE_ORDER[b.pace] ||
        getOvershoot(b) - getOvershoot(a) ||
        b.budgeted - a.budgeted,
    );
}

/** Where each part of a category's bar ends, as fractions of its width. */
export function getPaceBar({ spent, projected, budgeted }: OutlookCategory) {
  const scale = Math.max(spent, projected, budgeted);
  function toFraction(amount: number) {
    return scale > 0 ? Math.max(amount, 0) / scale : 0;
  }
  return {
    spent: toFraction(spent),
    projected: toFraction(Math.max(projected, spent)),
    budget: budgeted > 0 ? toFraction(budgeted) : null,
  };
}
