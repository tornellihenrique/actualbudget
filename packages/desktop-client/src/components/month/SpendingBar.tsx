import { theme } from '@actual-app/components/theme';

import { MeterBar } from './MeterBar';
import type { SpendingItem } from './spendingBreakdown';

type SpendingBarProps = {
  item: SpendingItem;
  /** The amount that fills the whole bar. */
  scale: number;
};

/** What was spent and what usually is, comparable to the other items. */
export function SpendingBar({ item, scale }: SpendingBarProps) {
  return (
    <MeterBar
      fills={[{ width: Math.max(item.spent, 0) / scale, opacity: 1 }]}
      marker={item.typical ? Math.max(item.typical, 0) / scale : null}
      color={theme.reportsBlue}
    />
  );
}
