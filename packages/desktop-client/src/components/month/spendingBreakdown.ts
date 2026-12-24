import type { OutlookCategory } from '@actual-app/core/types/models';

export type SpendingGrouping = 'category' | 'group';

export type SpendingItem = {
  grouping: SpendingGrouping;
  /** Null for uncategorized spending. */
  id: string | null;
  name: string;
  spent: number;
  /** Recent monthly average, or null with no history. */
  typical: number | null;
  /** Fraction of everything spent, or null for money that came back. */
  share: number | null;
};

export type SpendingBreakdown = {
  /** Largest first. */
  items: SpendingItem[];
  total: number;
};

/** What a month's money was spent on, by category or by group. */
export function getSpendingBreakdown(
  categories: readonly OutlookCategory[],
  grouping: SpendingGrouping,
): SpendingBreakdown {
  const spending = categories.filter(category => !category.isIncome);
  const total = spending.reduce((sum, { spent }) => sum + spent, 0);
  const items = new Map<string | null, Omit<SpendingItem, 'share'>>();

  for (const category of spending) {
    const id = grouping === 'group' ? category.groupId : category.id;
    const item = items.get(id);
    items.set(id, {
      grouping,
      id,
      name: grouping === 'group' ? category.groupName : category.name,
      spent: (item?.spent ?? 0) + category.spent,
      typical: addTypical(item?.typical ?? null, category.typical),
    });
  }

  return {
    total,
    items: [...items.values()]
      .filter(({ spent }) => spent !== 0)
      .map(item => ({
        ...item,
        share: item.spent > 0 && total > 0 ? item.spent / total : null,
      }))
      .sort((a, b) => b.spent - a.spent),
  };
}

function addTypical(a: number | null, b: number | null) {
  return a == null && b == null ? null : (a ?? 0) + (b ?? 0);
}

/** The amount that fills a whole bar, so that bars compare to each other. */
export function getSpendingScale(items: readonly SpendingItem[]) {
  return Math.max(
    ...items.map(item => Math.max(item.spent, item.typical ?? 0)),
  );
}
