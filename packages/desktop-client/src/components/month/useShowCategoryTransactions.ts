import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import type { CategoryEntity } from '@actual-app/core/types/models';

import { useNavigate } from '#hooks/useNavigate';

/** Opens what was spent on a category in a month. */
export function useShowCategoryTransactions(month: string) {
  const navigate = useNavigate();
  const { isNarrowWidth } = useResponsive();

  return (categoryId: CategoryEntity['id']) => {
    if (isNarrowWidth) {
      void navigate(`/categories/${categoryId}?month=${month}`);
      return;
    }
    void navigate('/accounts', {
      state: {
        goBack: true,
        filterConditions: [
          { field: 'category', op: 'is', value: categoryId, type: 'id' },
          {
            field: 'date',
            op: 'is',
            value: month,
            options: { month: true },
            type: 'date',
          },
        ],
        categoryId,
      },
    });
  };
}
