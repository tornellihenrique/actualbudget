import { Trans } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';

import type { SpendingItem } from './spendingBreakdown';
import { useShowSpending } from './useShowSpending';

type SpendingLinkProps = Pick<SpendingItem, 'id' | 'name'> & {
  grouping?: SpendingItem['grouping'];
  month: string;
};

/** A category or group, leading to its transactions. */
export function SpendingLink({
  id,
  name,
  grouping = 'category',
  month,
}: SpendingLinkProps) {
  const showSpending = useShowSpending(month);

  return (
    <Button
      variant="bare"
      onPress={() => showSpending(grouping, id)}
      style={{
        maxWidth: '100%',
        justifyContent: 'flex-start',
        padding: 0,
        color: theme.pageText,
      }}
    >
      <Text style={styles.ellipsisText}>
        {id == null ? <Trans>Uncategorized</Trans> : name}
      </Text>
    </Button>
  );
}
