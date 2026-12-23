import type { CSSProperties, ReactNode } from 'react';

import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';

type PanelProps = {
  title?: ReactNode;
  subtitle?: ReactNode;
  /** Goes on the right of the title. */
  actions?: ReactNode;
  style?: CSSProperties;
  children: ReactNode;
};

/** A titled block of a page. */
export function Panel({
  title,
  subtitle,
  actions,
  style,
  children,
}: PanelProps) {
  return (
    <View
      style={{
        flexShrink: 0,
        gap: spacing.md,
        padding: spacing.lg,
        backgroundColor: theme.tableBackground,
        border: `1px solid ${theme.tableBorder}`,
        borderRadius: 6,
        ...style,
      }}
    >
      {(title || actions) && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: spacing.sm,
          }}
        >
          <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
            <h2 style={{ ...styles.mediumText, fontWeight: 600, margin: 0 }}>
              {title}
            </h2>
            {subtitle && (
              <Text
                style={{ ...styles.smallText, color: theme.pageTextSubdued }}
              >
                {subtitle}
              </Text>
            )}
          </View>
          {actions}
        </View>
      )}
      {children}
    </View>
  );
}
