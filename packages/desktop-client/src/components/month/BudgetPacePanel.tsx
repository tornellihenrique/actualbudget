import { useState } from 'react';
import { Trans } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import type {
  OutlookCategory,
  OutlookMonth,
} from '@actual-app/core/types/models';

import { Amount } from '#components/Amount';
import { Panel } from '#components/Panel';

import { getPaceCategories } from './budgetPace';
import { PaceList } from './PaceList';
import { PaceTable } from './PaceTable';

const COLLAPSED_COUNT = 8;

type BudgetPacePanelProps = {
  month: OutlookMonth;
  categories: OutlookCategory[];
  unplanned: number;
};

/** Each category's spending against its budget, worst first. */
export function BudgetPacePanel({
  month,
  categories,
  unplanned,
}: BudgetPacePanelProps) {
  const { isNarrowWidth } = useResponsive();
  const [isExpanded, setIsExpanded] = useState(false);
  const isPast = month.kind === 'past';
  const paceCategories = getPaceCategories(categories);
  const visible = isExpanded
    ? paceCategories
    : paceCategories.slice(0, COLLAPSED_COUNT);
  const hiddenCount = paceCategories.length - visible.length;

  return (
    <Panel
      title={<Trans>Spending against the budget</Trans>}
      subtitle={
        isPast ? undefined : month.kind === 'future' ? (
          <Trans>
            The bars are where your recent pace leads. The line is the budget.
          </Trans>
        ) : (
          <Trans>
            The lighter part of each bar is what is still expected this month.
            The line is the budget.
          </Trans>
        )
      }
      actions={
        (isExpanded || hiddenCount > 0) && (
          <Button variant="bare" onPress={() => setIsExpanded(!isExpanded)}>
            {isExpanded ? (
              <Trans>Show less</Trans>
            ) : (
              <Trans count={hiddenCount}>
                Show {{ count: hiddenCount }} more
              </Trans>
            )}
          </Button>
        )
      }
    >
      {paceCategories.length === 0 ? (
        <Text style={{ color: theme.pageTextSubdued }}>
          <Trans>No spending or budget in this month.</Trans>
        </Text>
      ) : (
        <>
          {isNarrowWidth ? (
            <PaceList categories={visible} month={month} />
          ) : (
            <PaceTable categories={visible} month={month} />
          )}
          {unplanned > 0 && (
            <Text
              style={{
                ...styles.smallText,
                color: theme.pageTextSubdued,
              }}
            >
              <Trans>
                Besides these, about <Amount value={unplanned} isRounded /> of
                spending outside the budget is expected, going by past months.
              </Trans>
            </Text>
          )}
        </>
      )}
    </Panel>
  );
}
