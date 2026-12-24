import type { CSSProperties, ReactNode } from 'react';
import { Trans } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { Amount } from '#components/Amount';
import { useRechartsAnimation } from '#components/reports/chart-theme';
import { Container } from '#components/reports/Container';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { usePrivacyMode } from '#hooks/usePrivacyMode';

import type { TrendPoint } from './monthTrend';

const DASH = '5 3';

type MonthTrendChartProps = {
  points: TrendPoint[];
  style?: CSSProperties;
};

export function MonthTrendChart({ points, style }: MonthTrendChartProps) {
  const format = useFormat();
  const locale = useLocale();
  const isPrivate = usePrivacyMode();
  const animationProps = useRechartsAnimation({ animationDuration: 400 });
  const hasNegative = points.some(
    ({ range, projected, atPace }) =>
      Math.min(range?.[0] ?? 0, projected ?? 0, atPace ?? 0) < 0,
  );

  const lines = [
    { dataKey: 'atPace', color: theme.chartQual3, isDashed: true },
    { dataKey: 'projected', color: theme.reportsBlue, isDashed: true },
    { dataKey: 'actual', color: theme.reportsBlue, isDashed: false },
  ];

  return (
    <Container style={style}>
      {(width, height) => (
        <ComposedChart
          width={width}
          height={height}
          data={points}
          margin={{ top: 5, right: 10, bottom: 0, left: 0 }}
        >
          <CartesianGrid
            vertical={false}
            stroke={theme.tableBorder}
            strokeWidth={1}
          />
          <XAxis
            dataKey="month"
            tick={{ fill: theme.pageTextSubdued, fontSize: 12 }}
            tickLine={false}
            axisLine={{ stroke: theme.tableBorder }}
            tickFormatter={month =>
              monthUtils.format(month, "MMM ''yy", locale)
            }
            minTickGap={16}
          />
          <YAxis
            width={60}
            tick={{ fill: theme.pageTextSubdued, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            tickCount={5}
            tickFormatter={value =>
              isPrivate ? '...' : format(value, 'financial-no-decimals')
            }
          />
          <Tooltip
            content={<TrendTooltip />}
            cursor={{ stroke: theme.pageTextSubdued, strokeWidth: 1 }}
            isAnimationActive={false}
          />
          {hasNegative && (
            <ReferenceLine y={0} stroke={theme.pageTextSubdued} />
          )}
          <Area
            dataKey="range"
            stroke="none"
            fill={theme.reportsBlue}
            fillOpacity={0.12}
            activeDot={false}
            {...animationProps}
          />
          {lines.map(({ dataKey, color, isDashed }) => (
            <Line
              key={dataKey}
              dataKey={dataKey}
              stroke={color}
              strokeWidth={2}
              strokeDasharray={isDashed ? DASH : undefined}
              dot={false}
              activeDot={{
                r: 4,
                stroke: theme.tableBackground,
                strokeWidth: 2,
              }}
              {...animationProps}
            />
          ))}
        </ComposedChart>
      )}
    </Container>
  );
}

type TrendTooltipProps = {
  active?: boolean;
  payload?: { payload: TrendPoint }[];
};

function TrendTooltip({ active, payload }: TrendTooltipProps) {
  const locale = useLocale();
  const point = payload?.[0]?.payload;

  if (!active || !point) {
    return null;
  }

  const { month, actual, projected, range, atPace, isBudgeted } = point;
  return (
    <View
      style={{
        gap: spacing.xs,
        padding: spacing.sm,
        borderRadius: 4,
        border: `1px solid ${theme.tooltipBorder}`,
        backgroundColor: theme.tooltipBackground,
        color: theme.tooltipText,
        fontSize: 13,
      }}
    >
      <strong>
        {monthUtils.format(
          monthUtils.lastDayOfMonth(month),
          'MMMM d, yyyy',
          locale,
        )}
      </strong>
      {actual != null ? (
        <TooltipRow label={<Trans>What you had</Trans>}>
          <Amount value={actual} />
        </TooltipRow>
      ) : (
        <>
          {projected != null && (
            <TooltipRow
              label={
                isBudgeted ? (
                  <Trans>Following the budget</Trans>
                ) : (
                  <Trans>At your recent pace</Trans>
                )
              }
            >
              <Amount value={projected} isRounded isEstimate />
            </TooltipRow>
          )}
          {range && range[0] !== range[1] && (
            <TooltipRow label={<Trans>Likely between</Trans>}>
              <Trans>
                <Amount value={range[0]} isRounded /> and{' '}
                <Amount value={range[1]} isRounded />
              </Trans>
            </TooltipRow>
          )}
          {isBudgeted && atPace != null && (
            <TooltipRow label={<Trans>At your recent pace</Trans>}>
              <Amount value={atPace} isRounded isEstimate />
            </TooltipRow>
          )}
        </>
      )}
    </View>
  );
}

function TooltipRow({
  label,
  children,
}: {
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: spacing.lg,
      }}
    >
      <span>{label}</span>
      <span style={{ fontWeight: 600 }}>{children}</span>
    </View>
  );
}
