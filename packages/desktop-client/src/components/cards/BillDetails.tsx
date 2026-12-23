import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import type { CardBill, CardSummary } from '@actual-app/core/types/models';

import { Amount } from '#components/Amount';
import { useLocale } from '#hooks/useLocale';
import { useMonthOutlook } from '#hooks/useMonthOutlook';

import { BillPurchases } from './BillPurchases';
import { getBillStatusColor, getBillStatusLabel } from './cardBillLabels';

type BillDetailsProps = {
  card: CardSummary;
  bill: CardBill;
};

export function BillDetails({ card, bill }: BillDetailsProps) {
  const { t } = useTranslation();
  const locale = useLocale();

  function formatDay(day: string) {
    return monthUtils.format(day, 'MMMM d', locale);
  }

  return (
    <View style={{ gap: spacing.md }}>
      <View
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fill, minmax(min(130px, 45%), 1fr))',
          gap: spacing.lg,
          paddingTop: spacing.md,
          borderTop: `1px solid ${theme.tableBorder}`,
        }}
      >
        <Fact label={monthUtils.format(bill.month, 'MMMM yyyy', locale)}>
          <Amount value={bill.total} />
        </Fact>
        <Fact label={<Trans>Status</Trans>}>
          <span style={{ color: getBillStatusColor(bill.status) }}>
            {getBillStatusLabel(bill.status, t)}
          </span>
        </Fact>
        <Fact
          label={
            bill.status === 'open' || bill.status === 'future' ? (
              <Trans>Closes</Trans>
            ) : (
              <Trans>Closed</Trans>
            )
          }
        >
          {formatDay(bill.closingDate)}
        </Fact>
        <Fact label={<Trans>Due</Trans>}>{formatDay(bill.dueDate)}</Fact>
        {bill.installments > 0 && (
          <Fact label={<Trans>In installments</Trans>}>
            <Amount value={bill.installments} />
          </Fact>
        )}
        {bill.paid > 0 && (
          <Fact label={<Trans>Paid</Trans>}>
            <Amount value={bill.paid} />
          </Fact>
        )}
        {bill.minimumPayment != null && bill.remaining > 0 && (
          <Fact label={<Trans>Minimum payment</Trans>}>
            <Amount value={bill.minimumPayment} />
          </Fact>
        )}
        {(bill.status === 'open' || bill.status === 'future') && (
          <ExpectedTotal bill={bill} />
        )}
      </View>
      {bill.unexplained !== 0 && (
        <Text style={{ ...styles.smallText, color: theme.pageTextSubdued }}>
          <Trans>
            The bank&apos;s total differs by{' '}
            <Amount value={bill.unexplained} isSigned /> from the purchases
            below, usually because some are older than this budget.
          </Trans>
        </Text>
      )}
      <BillPurchases
        key={bill.month}
        transactionIds={bill.transactionIds}
        plans={card.plans}
      />
    </View>
  );
}

function ExpectedTotal({ bill }: { bill: CardBill }) {
  const { data: outlook } = useMonthOutlook(monthUtils.currentMonth());
  const expected = outlook?.months
    .find(({ month }) => month === bill.month)
    ?.bills.find(({ accountId }) => accountId === bill.accountId)?.projected;

  return expected != null && expected > bill.total ? (
    <Fact label={<Trans>Heading for</Trans>}>
      <Amount value={expected} isRounded isEstimate />
    </Fact>
  ) : null;
}

function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.xxs }}>
      <Text style={{ ...styles.verySmallText, color: theme.pageTextSubdued }}>
        {label}
      </Text>
      <Text style={styles.mediumText}>{children}</Text>
    </View>
  );
}
