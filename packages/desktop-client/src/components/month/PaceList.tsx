import { Trans } from 'react-i18next';

import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import type {
  OutlookCategory,
  OutlookMonth,
} from '@actual-app/core/types/models';

import { Amount } from '#components/Amount';

import { PaceBar } from './PaceBar';
import { PaceStatus } from './PaceStatus';
import { SpendingLink } from './SpendingLink';

type PaceListProps = {
  categories: OutlookCategory[];
  month: OutlookMonth;
};

export function PaceList({ categories, month }: PaceListProps) {
  return (
    <View>
      {categories.map(category => (
        <View
          key={category.id ?? 'none'}
          style={{
            gap: spacing.xs,
            paddingBlock: spacing.sm,
            borderTop: `1px solid ${theme.tableBorder}`,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: spacing.md,
              minHeight: 28,
            }}
          >
            <SpendingLink
              id={category.id}
              name={category.name}
              month={month.month}
            />
            <PaceStatus category={category} isPast={month.kind === 'past'} />
          </View>
          <PaceBar category={category} />
          <Text style={{ ...styles.smallText, color: theme.pageTextSubdued }}>
            <Trans>
              <Amount value={category.spent} isRounded /> spent of{' '}
              <Amount value={category.budgeted} isRounded />
            </Trans>
          </Text>
        </View>
      ))}
    </View>
  );
}
