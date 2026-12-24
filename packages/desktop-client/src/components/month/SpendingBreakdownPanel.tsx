import { useState } from 'react';
import { Trans } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { ModeButton } from '@actual-app/components/mode-button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import type {
  OutlookCategory,
  OutlookMonth,
} from '@actual-app/core/types/models';

import { Panel } from '#components/Panel';

import { getSpendingBreakdown, getSpendingScale } from './spendingBreakdown';
import type { SpendingGrouping } from './spendingBreakdown';
import { SpendingBreakdownList } from './SpendingBreakdownList';
import { SpendingBreakdownTable } from './SpendingBreakdownTable';

const COLLAPSED_COUNT = 10;

type SpendingBreakdownPanelProps = {
  month: OutlookMonth;
  categories: OutlookCategory[];
};

/** What the month's money was spent on, largest first. */
export function SpendingBreakdownPanel({
  month,
  categories,
}: SpendingBreakdownPanelProps) {
  const { isNarrowWidth } = useResponsive();
  const [grouping, setGrouping] = useState<SpendingGrouping>('category');
  const [isExpanded, setIsExpanded] = useState(false);
  const { items, total } = getSpendingBreakdown(categories, grouping);
  const visible = isExpanded ? items : items.slice(0, COLLAPSED_COUNT);
  const hiddenCount = items.length - visible.length;
  const scale = getSpendingScale(items);

  const groupingButtons = (
    <View style={{ flexDirection: 'row', gap: spacing.xs }}>
      <ModeButton
        selected={grouping === 'category'}
        onSelect={() => setGrouping('category')}
      >
        <Trans>Categories</Trans>
      </ModeButton>
      <ModeButton
        selected={grouping === 'group'}
        onSelect={() => setGrouping('group')}
      >
        <Trans>Groups</Trans>
      </ModeButton>
    </View>
  );

  return (
    <Panel
      title={<Trans>Where the money went</Trans>}
      subtitle={
        <Trans>
          Largest first, on every account and card. The line is your recent
          monthly average.
        </Trans>
      }
      actions={!isNarrowWidth && groupingButtons}
    >
      {isNarrowWidth && groupingButtons}
      {items.length === 0 ? (
        <Text style={{ color: theme.pageTextSubdued }}>
          <Trans>Nothing was spent in this month yet.</Trans>
        </Text>
      ) : (
        <>
          {isNarrowWidth ? (
            <SpendingBreakdownList
              items={visible}
              scale={scale}
              total={total}
              month={month.month}
            />
          ) : (
            <SpendingBreakdownTable
              items={visible}
              grouping={grouping}
              scale={scale}
              total={total}
              month={month.month}
            />
          )}
          {(isExpanded || hiddenCount > 0) && (
            <Button
              variant="bare"
              onPress={() => setIsExpanded(!isExpanded)}
              style={{ alignSelf: 'flex-start' }}
            >
              {isExpanded ? (
                <Trans>Show less</Trans>
              ) : (
                <Trans count={hiddenCount}>
                  Show {{ count: hiddenCount }} more
                </Trans>
              )}
            </Button>
          )}
        </>
      )}
    </Panel>
  );
}
