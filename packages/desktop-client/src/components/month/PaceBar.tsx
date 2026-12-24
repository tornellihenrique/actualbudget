import { theme } from '@actual-app/components/theme';
import type { OutlookCategory } from '@actual-app/core/types/models';

import { getPaceBar } from './budgetPace';
import { MeterBar } from './MeterBar';

/** Spent, still expected and budgeted, on the same scale. */
export function PaceBar({ category }: { category: OutlookCategory }) {
  const bar = getPaceBar(category);
  const isOver = category.pace === 'over' || category.pace === 'at-risk';

  return (
    <MeterBar
      fills={[
        { width: bar.projected, opacity: 0.4 },
        { width: bar.spent, opacity: 1 },
      ]}
      marker={bar.budget}
      color={isOver ? theme.reportsRed : theme.reportsBlue}
    />
  );
}
