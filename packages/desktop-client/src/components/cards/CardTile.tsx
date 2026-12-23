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

type CardTileProps = {
  card: CardSummary;
  isSelected: boolean;
};

/** A card at a glance: the bill to act on and the limit left. */
export function CardTile({ card, isSelected }: CardTileProps) {
  const bill = getCurrentBill(card);

  return (
    <Link
      variant="internal"
      to={`/cards/${card.accountId}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: spacing.sm,
        padding: spacing.lg,
        borderRadius: 6,
        border: `1px solid ${isSelected ? theme.tableBorderSelected : theme.tableBorder}`,
        backgroundColor: theme.tableBackground,
        color: theme.pageText,
        textDecoration: 'none',
        ':hover': { borderColor: theme.tableBorderSelected },
      }}
    >
      <View>
        <Text style={{ ...styles.mediumText, fontWeight: 600 }}>
          {card.name}
        </Text>
        {(card.brand || card.level) && (
          <Text
            style={{ ...styles.verySmallText, color: theme.pageTextSubdued }}
          >
            {[card.brand, card.level].filter(Boolean).join(' ')}
          </Text>
        )}
      </View>
      {bill && (
        <View>
          <Text style={{ fontSize: 20, fontWeight: 600 }}>
            <Amount value={bill.remaining} />
          </Text>
          <Text style={{ color: getBillStatusColor(bill.status) }}>
            <BillTiming bill={bill} />
          </Text>
        </View>
      )}
      <LimitMeter card={card} />
    </Link>
  );
}

function LimitMeter({ card }: { card: CardSummary }) {
  const { creditLimit, availableLimit, owed } = card;
  if (!creditLimit || availableLimit == null) {
    return null;
  }
  const used = Math.min(Math.max(owed / creditLimit, 0), 1);

  return (
    <View style={{ gap: spacing.xs }}>
      <View
        aria-hidden
        style={{
          height: 6,
          borderRadius: 3,
          overflow: 'hidden',
          backgroundColor: theme.tableBorder,
        }}
      >
        <View
          style={{
            width: `${used * 100}%`,
            height: '100%',
            backgroundColor: theme.reportsBlue,
          }}
        />
      </View>
      <Text style={{ ...styles.verySmallText, color: theme.pageTextSubdued }}>
        <Trans>
          <Amount value={availableLimit} isRounded /> available of{' '}
          <Amount value={creditLimit} isRounded />
        </Trans>
      </Text>
    </View>
  );
}
