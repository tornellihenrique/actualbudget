import type { ReactNode } from 'react';
import { Trans } from 'react-i18next';

import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import type { OutlookMonth } from '@actual-app/core/types/models';

import { Amount } from '#components/Amount';
import { Panel } from '#components/Panel';
import { useLocale } from '#hooks/useLocale';

import { isBudgetProjection } from './monthTrend';

type CashFlowPanelProps = {
  month: OutlookMonth;
};

/** How the money in the bank gets from the first to the last day. */
export function CashFlowPanel({ month }: CashFlowPanelProps) {
  const locale = useLocale();
  const { cash, kind } = month;
  const isPast = kind === 'past';

  function formatDay(day: string) {
    return monthUtils.format(day, 'MMMM d', locale);
  }

  return (
    <Panel
      title={<Trans>Money in the bank</Trans>}
      subtitle={
        isPast ? undefined : isBudgetProjection(month) ? (
          <Trans>Following the budget</Trans>
        ) : (
          <Trans>At your recent pace</Trans>
        )
      }
    >
      <View>
        <BalanceRow value={cash.opening} isEstimate={kind === 'future'}>
          <Trans>
            {{ date: formatDay(monthUtils.firstDayOfMonth(month.month)) }}, at
            the start
          </Trans>
        </BalanceRow>
        {kind !== 'future' && (
          <>
            <FlowRow value={cash.incomeReceived}>
              <Trans>Income received</Trans>
            </FlowRow>
            <FlowRow value={-cash.bankSpent}>
              <Trans>Paid straight from the bank</Trans>
            </FlowRow>
            <FlowRow value={-cash.cardBillsPaid}>
              <Trans>Card bills paid</Trans>
            </FlowRow>
            <FlowRow value={cash.otherTransfers}>
              <Trans>Other transfers</Trans>
            </FlowRow>
          </>
        )}
        {kind === 'current' && (
          <BalanceRow value={cash.current}>
            <Trans>Today</Trans>
          </BalanceRow>
        )}
        {!isPast && (
          <>
            <FlowRow value={cash.incomeExpected}>
              <Trans>Income still to come</Trans>
            </FlowRow>
            <FlowRow value={-cash.bankScheduled}>
              <Trans>Scheduled bills</Trans>
            </FlowRow>
            <FlowRow
              value={-cash.cardBillsDue}
              isEstimate={month.bills.some(
                bill => bill.status === 'open' || bill.status === 'future',
              )}
            >
              <Trans>Card bills due</Trans>
            </FlowRow>
            <FlowRow value={-cash.bankEstimated} isEstimate>
              <Trans>Everyday spending from the bank</Trans>
            </FlowRow>
          </>
        )}
        <BalanceRow
          value={month.projected.closingBalance}
          isEstimate={!isPast}
          isLast
        >
          <Trans>
            {{ date: formatDay(monthUtils.lastDayOfMonth(month.month)) }}, at
            the end
          </Trans>
        </BalanceRow>
      </View>
    </Panel>
  );
}

type RowProps = {
  value: number;
  isEstimate?: boolean;
  children: ReactNode;
};

function BalanceRow({
  value,
  isEstimate = false,
  isLast = false,
  children,
}: RowProps & { isLast?: boolean }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: spacing.sm,
        paddingBlock: spacing.sm,
        fontWeight: 600,
        ...(isLast && { borderTop: `1px solid ${theme.tableBorderSeparator}` }),
      }}
    >
      <Text style={{ flex: 1 }}>{children}</Text>
      <Amount value={value} isRounded={isEstimate} isEstimate={isEstimate} />
    </View>
  );
}

function FlowRow({ value, isEstimate = false, children }: RowProps) {
  if (value === 0) {
    return null;
  }

  return (
    <View
      style={{
        flexDirection: 'row',
        gap: spacing.sm,
        paddingBlock: spacing.xs,
        paddingLeft: spacing.md,
      }}
    >
      <Text style={{ flex: 1, color: theme.pageTextSubdued }}>{children}</Text>
      <Amount
        value={value}
        isRounded={isEstimate}
        isEstimate={isEstimate}
        isSigned
        style={{ color: value > 0 ? theme.numberPositive : undefined }}
      />
    </View>
  );
}
