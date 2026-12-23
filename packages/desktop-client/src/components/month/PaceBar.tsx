import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import type { OutlookCategory } from '@actual-app/core/types/models';

import { getPaceBar } from './budgetPace';

/** Spent, still expected and budgeted, on the same scale. */
export function PaceBar({ category }: { category: OutlookCategory }) {
  const bar = getPaceBar(category);
  const isOver = category.pace === 'over' || category.pace === 'at-risk';
  const color = isOver ? theme.reportsRed : theme.reportsBlue;

  return (
    <View
      aria-hidden
      style={{
        position: 'relative',
        height: 8,
        borderRadius: 4,
        backgroundColor: theme.tableBorder,
      }}
    >
      {[
        { width: bar.projected, opacity: 0.4 },
        { width: bar.spent, opacity: 1 },
      ].map(({ width, opacity }) => (
        <View
          key={opacity}
          style={{
            position: 'absolute',
            inset: 0,
            right: 'auto',
            width: `${width * 100}%`,
            borderRadius: 4,
            backgroundColor: color,
            opacity,
          }}
        />
      ))}
      {bar.budget != null && (
        <View
          style={{
            position: 'absolute',
            top: -3,
            bottom: -3,
            left: `calc(${bar.budget * 100}% - 2px)`,
            width: 2,
            backgroundColor: theme.reportsLabel,
          }}
        />
      )}
    </View>
  );
}
