import { useState } from 'react';
import { Trans } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';
import type { CardInstallmentPlan } from '@actual-app/core/types/models';

import { Amount } from '#components/Amount';
import { useLocale } from '#hooks/useLocale';
import { useQuery } from '#hooks/useQuery';

const COLLAPSED_COUNT = 12;

type Purchase = {
  id: string;
  date: string;
  amount: number;
  notes: string | null;
  is_parent: boolean;
  'payee.name': string | null;
  'category.name': string | null;
};

type BillPurchasesProps = {
  transactionIds: string[];
  plans: CardInstallmentPlan[];
};

/** Which installment of its purchase each transaction is. */
function getInstallmentNumbers(plans: CardInstallmentPlan[]) {
  return new Map(
    plans.flatMap(({ entries, total }) =>
      entries.map(
        ({ transactionId, number }) =>
          [transactionId, { number, total }] as const,
      ),
    ),
  );
}

export function BillPurchases({ transactionIds, plans }: BillPurchasesProps) {
  const installments = getInstallmentNumbers(plans);
  const locale = useLocale();
  const { isNarrowWidth } = useResponsive();
  const [isExpanded, setIsExpanded] = useState(false);
  const idsKey = transactionIds.join(',');
  const { data: purchases } = useQuery<Purchase>(
    () =>
      q('transactions')
        .filter({ id: { $oneof: idsKey ? idsKey.split(',') : [] } })
        .options({ splits: 'none' })
        .select([
          'id',
          'date',
          'amount',
          'notes',
          'is_parent',
          'payee.name',
          'category.name',
        ])
        .orderBy({ date: 'desc' }),
    [idsKey],
  );

  if (transactionIds.length === 0) {
    return (
      <Text style={{ color: theme.pageTextSubdued }}>
        <Trans>Nothing on this bill yet.</Trans>
      </Text>
    );
  }

  const visible = isExpanded
    ? (purchases ?? [])
    : (purchases ?? []).slice(0, COLLAPSED_COUNT);

  return (
    <View>
      {visible.map(purchase => (
        <View
          key={purchase.id}
          style={{
            ...styles.smallText,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            minHeight: isNarrowWidth ? 48 : 32,
            borderTop: `1px solid ${theme.tableBorder}`,
          }}
        >
          <Text
            style={{ width: 50, flexShrink: 0, color: theme.pageTextSubdued }}
          >
            {monthUtils.format(purchase.date, 'd MMM', locale)}
          </Text>
          <View
            style={{
              flex: 1,
              minWidth: 0,
              ...(!isNarrowWidth && {
                flexDirection: 'row',
                gap: spacing.md,
              }),
            }}
          >
            <Text style={{ flex: 2, minWidth: 0, ...styles.ellipsisText }}>
              {purchase['payee.name'] || purchase.notes}
              <InstallmentNumber installment={installments.get(purchase.id)} />
            </Text>
            <Text
              style={{
                flex: 1,
                minWidth: 0,
                ...styles.ellipsisText,
                color: theme.pageTextSubdued,
              }}
            >
              {purchase.is_parent ? (
                <Trans>Split</Trans>
              ) : (
                (purchase['category.name'] ?? <Trans>Uncategorized</Trans>)
              )}
            </Text>
          </View>
          <Amount
            value={-purchase.amount}
            style={{
              flexShrink: 0,
              minWidth: 80,
              textAlign: 'right',
              color: purchase.amount > 0 ? theme.numberPositive : undefined,
            }}
          />
        </View>
      ))}
      {(purchases?.length ?? 0) > COLLAPSED_COUNT && (
        <Button
          variant="bare"
          onPress={() => setIsExpanded(!isExpanded)}
          style={{ alignSelf: 'flex-start', marginTop: spacing.sm }}
        >
          {isExpanded ? (
            <Trans>Show less</Trans>
          ) : (
            <Trans>
              Show all {{ purchaseCount: transactionIds.length }} purchases
            </Trans>
          )}
        </Button>
      )}
    </View>
  );
}

function InstallmentNumber({
  installment,
}: {
  installment: { number: number; total: number } | undefined;
}) {
  return installment ? (
    <Text style={{ color: theme.pageTextSubdued }}>
      {' '}
      <Trans>
        ({{ number: installment.number }} of {{ total: installment.total }})
      </Trans>
    </Text>
  ) : null;
}
