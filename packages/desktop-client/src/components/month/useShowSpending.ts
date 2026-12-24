import { useResponsive } from '@actual-app/components/hooks/useResponsive';

import { useNavigate } from '#hooks/useNavigate';

import type { SpendingGrouping } from './spendingBreakdown';

const FILTER_FIELDS = {
  category: 'category',
  group: 'category_group',
} satisfies Record<SpendingGrouping, string>;

/** Opens the transactions of a category or group in a month. */
export function useShowSpending(month: string) {
  const navigate = useNavigate();
  const { isNarrowWidth } = useResponsive();

  return (grouping: SpendingGrouping, id: string | null) => {
    if (isNarrowWidth && grouping === 'category' && id != null) {
      void navigate(`/categories/${id}?month=${month}`);
      return;
    }
    void navigate('/accounts', {
      state: {
        goBack: true,
        filterConditions: [
          {
            // Only a missing category finds what is uncategorized.
            field: FILTER_FIELDS[id == null ? 'category' : grouping],
            op: 'is',
            value: id,
            type: 'id',
          },
          {
            field: 'date',
            op: 'is',
            value: month,
            options: { month: true },
            type: 'date',
          },
        ],
        categoryId: grouping === 'category' ? (id ?? undefined) : undefined,
      },
    });
  };
}
