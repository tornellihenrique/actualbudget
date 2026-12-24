import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import type { MonthOutlookResult } from '@actual-app/core/server/month-outlook/app';
import * as monthUtils from '@actual-app/core/shared/months';

import { Error as ErrorAlert } from '#components/alerts';
import { MOBILE_NAV_HEIGHT } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page, PageHeader } from '#components/Page';
import { LoadingIndicator } from '#components/reports/LoadingIndicator';
import { useMonthOutlook } from '#hooks/useMonthOutlook';

import { BudgetPacePanel } from './BudgetPacePanel';
import { CashFlowPanel } from './CashFlowPanel';
import { MonthBillsPanel } from './MonthBillsPanel';
import { MonthHeadline } from './MonthHeadline';
import { MonthNavigation } from './MonthNavigation';
import { MonthTrendPanel } from './MonthTrendPanel';
import { SpendingBreakdownPanel } from './SpendingBreakdownPanel';
import { StaleAccountsNotice } from './StaleAccountsNotice';

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export function MonthPage() {
  const { t } = useTranslation();
  const { month: monthParam = '' } = useParams();
  const { isNarrowWidth } = useResponsive();
  const month = MONTH_PATTERN.test(monthParam)
    ? monthParam
    : monthUtils.currentMonth();
  const { data: outlook, isPlaceholderData, error } = useMonthOutlook(month);
  const navigation = <MonthNavigation month={month} />;

  return (
    <Page
      header={
        isNarrowWidth ? (
          <MobilePageHeader title={navigation} />
        ) : (
          <PageHeader title={navigation} />
        )
      }
    >
      <View
        style={{
          flexShrink: 0,
          gap: spacing.md,
          paddingBlock: spacing.md,
          paddingBottom: isNarrowWidth ? MOBILE_NAV_HEIGHT : spacing.xl,
          opacity: isPlaceholderData ? 0.6 : 1,
          transition: 'opacity .15s',
        }}
      >
        {outlook ? (
          <MonthContent outlook={outlook} />
        ) : error ? (
          <ErrorAlert>
            <Trans>The month could not be worked out.</Trans> {error.message}
          </ErrorAlert>
        ) : (
          <View style={{ height: 300 }}>
            <LoadingIndicator message={t('Working out your month...')} />
          </View>
        )}
      </View>
    </Page>
  );
}

function MonthContent({ outlook }: { outlook: MonthOutlookResult }) {
  const month = outlook.months.find(other => other.month === outlook.month);

  if (!month) {
    return (
      <View style={{ color: theme.pageTextSubdued }}>
        <Trans>There is nothing recorded for this month.</Trans>
      </View>
    );
  }

  return (
    <>
      {month.kind !== 'past' && (
        <StaleAccountsNotice accounts={outlook.staleAccounts} />
      )}
      <MonthHeadline month={month} allowance={outlook.allowance} />
      <Columns>
        <CashFlowPanel month={month} />
        <MonthBillsPanel
          key={outlook.month}
          occurrences={outlook.occurrences}
        />
      </Columns>
      {month.kind !== 'future' && (
        <SpendingBreakdownPanel
          key={month.month}
          month={month}
          categories={outlook.categories}
        />
      )}
      <BudgetPacePanel
        month={month}
        categories={outlook.categories}
        unplanned={outlook.unplanned}
      />
      <MonthTrendPanel months={outlook.months} selectedMonth={month.month} />
    </>
  );
}

function Columns({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        flexShrink: 0,
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(380px, 100%), 1fr))',
        alignItems: 'start',
        gap: spacing.md,
      }}
    >
      {children}
    </View>
  );
}
