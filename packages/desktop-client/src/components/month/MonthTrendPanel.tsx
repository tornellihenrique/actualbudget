import { useState } from 'react';
import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { Select } from '@actual-app/components/select';
import { styles } from '@actual-app/components/styles';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import type { OutlookMonth } from '@actual-app/core/types/models';

import { Panel } from '#components/Panel';

import {
  getMonthsWithin,
  getTrendPoints,
  isBudgetProjection,
} from './monthTrend';
import { MonthTrendChart } from './MonthTrendChart';
import { MonthTrendTable } from './MonthTrendTable';

const REACHES = [3, 6, 12] as const;

type MonthTrendPanelProps = {
  months: OutlookMonth[];
  selectedMonth: string;
};

/** The months back and ahead, seen by the money left at the end of each. */
export function MonthTrendPanel({
  months,
  selectedMonth,
}: MonthTrendPanelProps) {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();
  const [reach, setReach] = useState<number>(6);
  const visibleMonths = getMonthsWithin(months, reach);
  const hasBudget = visibleMonths.some(isBudgetProjection);

  return (
    <Panel
      title={<Trans>Month by month</Trans>}
      subtitle={<Trans>Money in the bank on the last day of each month</Trans>}
      actions={
        <Select
          options={REACHES.map(
            option =>
              [
                option,
                t('{{count}} months each way', { count: option }),
              ] as const,
          )}
          value={reach}
          onChange={setReach}
        />
      }
    >
      <View
        style={{
          ...styles.smallText,
          flexDirection: 'row',
          flexWrap: 'wrap',
          columnGap: spacing.lg,
          rowGap: spacing.xs,
          color: theme.pageTextSubdued,
        }}
      >
        <LegendItem color={theme.reportsBlue}>
          <Trans>What you had</Trans>
        </LegendItem>
        <LegendItem color={theme.reportsBlue} isDashed>
          {hasBudget ? (
            <Trans>This month at your recent pace, then the budget</Trans>
          ) : (
            <Trans>If you spend as you have been</Trans>
          )}
        </LegendItem>
        {hasBudget && (
          <LegendItem color={theme.chartQual3} isDashed>
            <Trans>If you keep spending as you have been</Trans>
          </LegendItem>
        )}
      </View>
      <MonthTrendChart
        points={getTrendPoints(visibleMonths)}
        style={{ height: isNarrowWidth ? 200 : 260 }}
      />
      <MonthTrendTable months={visibleMonths} selectedMonth={selectedMonth} />
    </Panel>
  );
}

function LegendItem({
  color,
  isDashed = false,
  children,
}: {
  color: string;
  isDashed?: boolean;
  children: ReactNode;
}) {
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
    >
      <svg width={22} height={2} aria-hidden>
        <line
          x2={22}
          y1={1}
          y2={1}
          stroke={color}
          strokeWidth={2}
          strokeDasharray={isDashed ? '5 3' : undefined}
        />
      </svg>
      <span>{children}</span>
    </View>
  );
}
