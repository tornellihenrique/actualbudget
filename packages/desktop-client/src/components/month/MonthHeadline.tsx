import { Trans } from 'react-i18next';

import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import type { MonthOutlook, OutlookMonth } from '@actual-app/core/types/models';
import { css } from '@emotion/css';

import { Amount } from '#components/Amount';
import { Figure } from '#components/Figure';
import { Panel } from '#components/Panel';
import { useLocale } from '#hooks/useLocale';

const figuresClassName = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: spacing.xl,
  '@container (min-width: 760px)': {
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  },
});

type MonthHeadlineProps = {
  month: OutlookMonth;
  allowance: MonthOutlook['allowance'];
};

/** What the month comes down to: the money left when it ends. */
export function MonthHeadline({ month, allowance }: MonthHeadlineProps) {
  return (
    <Panel style={{ containerType: 'inline-size' }}>
      <View className={figuresClassName}>
        {month.kind === 'past' && <PastFigures month={month} />}
        {month.kind === 'current' && (
          <CurrentFigures month={month} allowance={allowance} />
        )}
        {month.kind === 'future' && <FutureFigures month={month} />}
      </View>
    </Panel>
  );
}

function useLastDay(month: string) {
  const locale = useLocale();
  return monthUtils.format(monthUtils.lastDayOfMonth(month), 'MMMM d', locale);
}

function CurrentFigures({ month, allowance }: MonthHeadlineProps) {
  const lastDay = useLastDay(month.month);

  return (
    <>
      <Figure
        isPrimary
        label={<Trans>On {{ date: lastDay }} you will have</Trans>}
        value={
          <Amount value={month.projected.closingBalance} isRounded isEstimate />
        }
        detail={<PaceMargin month={month} />}
      />
      {month.planned && (
        <Figure
          label={<Trans>If you follow the budget from here</Trans>}
          value={
            <Amount value={month.planned.closingBalance} isRounded isEstimate />
          }
          detail={<SavedDetail saved={month.planned.saved} />}
        />
      )}
      <SpendingFigure month={month} />
      {allowance && (
        <Figure
          label={<Trans>Left to spend</Trans>}
          value={<Amount value={allowance.left} isRounded />}
          detail={
            <Trans count={allowance.days}>
              <Amount value={allowance.perDay} isRounded /> a day for{' '}
              {{ count: allowance.days }} days, bills aside
            </Trans>
          }
        />
      )}
    </>
  );
}

function FutureFigures({ month }: { month: OutlookMonth }) {
  const lastDay = useLastDay(month.month);
  const { planned, projected, atPace } = month;

  return (
    <>
      {planned && (
        <Figure
          isPrimary
          label={
            <Trans>
              On {{ date: lastDay }} you will have, following the budget
            </Trans>
          }
          value={<Amount value={planned.closingBalance} isRounded isEstimate />}
          detail={<SavedDetail saved={planned.saved} />}
        />
      )}
      {atPace && (
        <Figure
          isPrimary={!planned}
          label={<Trans>If you spend as you have been</Trans>}
          value={<Amount value={atPace.closingBalance} isRounded isEstimate />}
          detail={
            month.margin ? (
              <PaceMargin month={month} />
            ) : (
              <SavedDetail saved={atPace.saved} />
            )
          }
        />
      )}
      <SpendingFigure month={month} />
      <Figure
        label={<Trans>Card bills so far</Trans>}
        value={
          <Amount
            value={month.bills.reduce((sum, bill) => sum + bill.known, 0)}
          />
        }
        detail={
          <Trans>
            Heading for <Amount value={projected.cardBills} isRounded />
          </Trans>
        }
      />
    </>
  );
}

function PastFigures({ month }: { month: OutlookMonth }) {
  const lastDay = useLastDay(month.month);
  const change = month.projected.closingBalance - month.cash.opening;

  return (
    <>
      <Figure
        isPrimary
        label={<Trans>On {{ date: lastDay }} you had</Trans>}
        value={<Amount value={month.projected.closingBalance} />}
        detail={
          <Trans>
            <Amount value={change} isRounded isSigned /> over the month
          </Trans>
        }
      />
      <Figure
        label={<Trans>Saved</Trans>}
        value={<Amount value={month.projected.saved} />}
        detail={
          <Trans>
            Out of <Amount value={month.projected.income} isRounded /> received
          </Trans>
        }
      />
      <SpendingFigure month={month} />
      <Figure
        label={<Trans>Card bills paid</Trans>}
        value={<Amount value={month.projected.cardBills} />}
      />
    </>
  );
}

function PaceMargin({ month }: { month: OutlookMonth }) {
  return month.margin ? (
    <Trans>
      Give or take <Amount value={month.margin.closingBalance} isRounded />, at
      your recent pace
    </Trans>
  ) : (
    <Trans>At your recent pace</Trans>
  );
}

function SavedDetail({ saved }: { saved: number }) {
  return saved < 0 ? (
    <Trans>
      Spending <Amount value={-saved} isRounded /> more than comes in
    </Trans>
  ) : (
    <Trans>
      Saving <Amount value={saved} isRounded /> in the month
    </Trans>
  );
}

function SpendingFigure({ month }: { month: OutlookMonth }) {
  const { spending } = month.projected;
  const over = spending - month.spendingBudgeted;
  const isPast = month.kind === 'past';

  return (
    <Figure
      label={isPast ? <Trans>Spent</Trans> : <Trans>Heading to spend</Trans>}
      value={
        <Amount value={spending} isRounded={!isPast} isEstimate={!isPast} />
      }
      detail={
        month.spendingBudgeted === 0 ? (
          <Trans>No budget for this month</Trans>
        ) : over > 0 ? (
          <Trans>
            <Amount value={over} isRounded /> over the budget of{' '}
            <Amount value={month.spendingBudgeted} isRounded />
          </Trans>
        ) : (
          <Trans>
            <Amount value={-over} isRounded /> under the budget of{' '}
            <Amount value={month.spendingBudgeted} isRounded />
          </Trans>
        )
      }
    />
  );
}
