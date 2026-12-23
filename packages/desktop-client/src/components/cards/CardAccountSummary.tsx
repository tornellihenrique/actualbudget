import { Trans } from 'react-i18next';

import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import { getCurrentBill } from '@actual-app/core/shared/card-bills';
import type { CardSummary } from '@actual-app/core/types/models';

import { Amount } from '#components/Amount';
import { Link } from '#components/common/Link';

import { BillTiming } from './BillTiming';
import { getBillStatusColor } from './cardBillLabels';

type CardAccountSummaryProps = {
  card: CardSummary;
};

/** Stands in for the balance on a card's account: the bill and the limit. */
export function CardAccountSummary({ card }: CardAccountSummaryProps) {
  const bill = getCurrentBill(card);

  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'baseline',
        columnGap: spacing.md,
        rowGap: spacing.xs,
      }}
    >
      {bill && (
        <>
          <Amount value={bill.remaining} style={{ fontSize: 22 }} />
          <Text style={{ color: getBillStatusColor(bill.status) }}>
            <BillTiming bill={bill} />
          </Text>
        </>
      )}
      {card.availableLimit != null && (
        <Text style={{ ...styles.smallText, color: theme.pageTextSubdued }}>
          <Trans>
            <Amount value={card.availableLimit} isRounded /> of limit available
          </Trans>
        </Text>
      )}
      <Link
        variant="internal"
        to={`/cards/${card.accountId}`}
        style={{ ...styles.smallText, color: theme.pageTextLink }}
      >
        <Trans>Bills and installments</Trans>
      </Link>
    </View>
  );
}
