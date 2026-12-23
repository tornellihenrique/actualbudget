import { Trans } from 'react-i18next';

import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import { getActivePlans } from '@actual-app/core/shared/card-bills';
import * as monthUtils from '@actual-app/core/shared/months';
import type {
  CardInstallmentPlan,
  CardSummary,
} from '@actual-app/core/types/models';

import { Amount } from '#components/Amount';
import { Panel } from '#components/Panel';
import { useLocale } from '#hooks/useLocale';

type InstallmentPlansPanelProps = {
  card: CardSummary;
};

/** Purchases still being paid off, and when each one ends. */
export function InstallmentPlansPanel({ card }: InstallmentPlansPanelProps) {
  const plans = getActivePlans(card);
  const remaining = plans.reduce((sum, plan) => sum + plan.remainingAmount, 0);

  return (
    <Panel
      title={<Trans>Installments</Trans>}
      subtitle={
        plans.length > 0 ? (
          <Trans>
            <Amount value={remaining} /> still to be billed
          </Trans>
        ) : undefined
      }
    >
      {plans.length === 0 ? (
        <Text style={{ color: theme.pageTextSubdued }}>
          <Trans>No purchases in installments on this card.</Trans>
        </Text>
      ) : (
        <View>
          {plans.map(plan => (
            <PlanRow key={plan.id} plan={plan} />
          ))}
        </View>
      )}
    </Panel>
  );
}

function PlanRow({ plan }: { plan: CardInstallmentPlan }) {
  const locale = useLocale();
  const { isNarrowWidth } = useResponsive();
  const billed = plan.total - plan.remainingCount;
  const amount = plan.entries[plan.entries.length - 1].amount;

  return (
    <View
      style={{
        ...styles.smallText,
        flexDirection: 'row',
        flexWrap: isNarrowWidth ? 'wrap' : 'nowrap',
        alignItems: 'center',
        columnGap: spacing.md,
        rowGap: spacing.xs,
        minHeight: 40,
        paddingBlock: spacing.sm,
        borderTop: `1px solid ${theme.tableBorder}`,
      }}
    >
      <Text
        style={{
          flex: isNarrowWidth ? '1 0 100%' : 2,
          minWidth: 0,
          ...styles.ellipsisText,
        }}
      >
        {plan.description}
      </Text>
      <View
        aria-hidden
        style={{
          flex: 1,
          minWidth: 60,
          height: 6,
          borderRadius: 3,
          overflow: 'hidden',
          backgroundColor: theme.tableBorder,
        }}
      >
        <View
          style={{
            width: `${(billed / plan.total) * 100}%`,
            height: '100%',
            backgroundColor: theme.chartQual3,
          }}
        />
      </View>
      <Text style={{ width: 90, color: theme.pageTextSubdued }}>
        <Trans>
          {{ billed }} of {{ total: plan.total }} billed
        </Trans>
      </Text>
      <Text style={{ width: 110, textAlign: 'right' }}>
        <Trans>
          <Amount value={amount} /> a month
        </Trans>
      </Text>
      {!isNarrowWidth && (
        <Text style={{ width: 100, textAlign: 'right' }}>
          <Trans>
            <Amount value={plan.remainingAmount} /> left
          </Trans>
        </Text>
      )}
      <Text
        style={{ width: 80, textAlign: 'right', color: theme.pageTextSubdued }}
      >
        <Trans>
          until{' '}
          {{ month: monthUtils.format(plan.lastMonth, "MMM ''yy", locale) }}
        </Trans>
      </Text>
    </View>
  );
}
