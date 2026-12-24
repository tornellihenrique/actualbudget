import { Trans } from 'react-i18next';

import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';

import { Amount } from '#components/Amount';

import { SpendingBar } from './SpendingBar';
import type { SpendingItem } from './spendingBreakdown';
import { SpendingLink } from './SpendingLink';
import { SpendingShare } from './SpendingShare';

type SpendingBreakdownListProps = {
  items: SpendingItem[];
  scale: number;
  total: number;
  month: string;
};

export function SpendingBreakdownList({
  items,
  scale,
  total,
  month,
}: SpendingBreakdownListProps) {
  return (
    <View>
      {items.map(item => (
        <View
          key={item.id ?? 'none'}
          style={{
            gap: spacing.xs,
            paddingBlock: spacing.sm,
            borderTop: `1px solid ${theme.tableBorder}`,
          }}
        >
          <View style={{ ...rowStyle, minHeight: 28 }}>
            <SpendingLink
              id={item.id}
              name={item.name}
              grouping={item.grouping}
              month={month}
            />
            <Amount value={item.spent} />
          </View>
          <SpendingBar item={item} scale={scale} />
          <Text
            style={{
              ...styles.smallText,
              ...rowStyle,
              display: 'flex',
              color: theme.pageTextSubdued,
            }}
          >
            <SpendingShare share={item.share} />
            {item.typical != null && (
              <span>
                <Trans>
                  Recent average: <Amount value={item.typical} isRounded />
                </Trans>
              </span>
            )}
          </Text>
        </View>
      ))}
      <View
        style={{
          ...rowStyle,
          paddingBlock: spacing.sm,
          borderTop: `1px solid ${theme.tableBorder}`,
          fontWeight: 600,
        }}
      >
        <Text>
          <Trans>Total</Trans>
        </Text>
        <Amount value={total} />
      </View>
    </View>
  );
}

const rowStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: spacing.md,
} as const;
