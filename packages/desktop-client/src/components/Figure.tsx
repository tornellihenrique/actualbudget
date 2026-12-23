import type { ReactNode } from 'react';

import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';

type FigureProps = {
  label: ReactNode;
  value: ReactNode;
  detail?: ReactNode;
  isPrimary?: boolean;
};

/** A headline number with its name above and what it means below. */
export function Figure({
  label,
  value,
  detail,
  isPrimary = false,
}: FigureProps) {
  return (
    <View style={{ minWidth: 0, gap: spacing.xs }}>
      <Text style={{ ...styles.smallText, color: theme.pageTextSubdued }}>
        {label}
      </Text>
      <Text
        style={{
          fontSize: isPrimary ? 30 : 20,
          fontWeight: 600,
          lineHeight: 1.2,
        }}
      >
        {value}
      </Text>
      {detail && (
        <Text style={{ ...styles.smallText, color: theme.pageTextSubdued }}>
          {detail}
        </Text>
      )}
    </View>
  );
}
