import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

type MeterBarProps = {
  /** From the back to the front, each starting at the left edge. */
  fills: { width: number; opacity: number }[];
  /** Where to draw the reference line. Everything is a fraction of the bar. */
  marker: number | null;
  color: string;
};

export function MeterBar({ fills, marker, color }: MeterBarProps) {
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
      {fills.map(({ width, opacity }) => (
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
      {marker != null && (
        <View
          style={{
            position: 'absolute',
            top: -3,
            bottom: -3,
            left: `calc(${marker * 100}% - 2px)`,
            width: 2,
            backgroundColor: theme.reportsLabel,
          }}
        />
      )}
    </View>
  );
}
