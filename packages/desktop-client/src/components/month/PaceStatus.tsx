import { Trans } from 'react-i18next';

import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import type { OutlookCategory } from '@actual-app/core/types/models';

import { Amount } from '#components/Amount';

import { getOvershoot } from './budgetPace';

type PaceStatusProps = {
  category: OutlookCategory;
  isPast: boolean;
};

export function PaceStatus({ category, isPast }: PaceStatusProps) {
  const overshoot = getOvershoot(category);
  const isBad = category.pace === 'over' || category.pace === 'at-risk';

  return (
    <Text
      style={{
        ...styles.smallText,
        fontWeight: isBad ? 600 : undefined,
        color: isBad ? theme.errorText : theme.pageTextSubdued,
      }}
    >
      {category.pace === 'unbudgeted' ? (
        <Trans>No budget</Trans>
      ) : category.pace === 'at-risk' ? (
        <Trans>
          Heading <Amount value={overshoot} isRounded /> over
        </Trans>
      ) : isBad || (isPast && overshoot > 0) ? (
        <Trans>
          <Amount value={overshoot} isRounded /> over
        </Trans>
      ) : isPast ? (
        <Trans>
          <Amount value={-overshoot} isRounded /> left
        </Trans>
      ) : (
        <Trans>On track</Trans>
      )}
    </Text>
  );
}
