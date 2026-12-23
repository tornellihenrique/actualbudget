import { Trans } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import type { OutlookCategory } from '@actual-app/core/types/models';

import { useShowCategoryTransactions } from './useShowCategoryTransactions';

type CategoryLinkProps = {
  category: OutlookCategory;
  month: string;
};

export function CategoryLink({ category, month }: CategoryLinkProps) {
  const showTransactions = useShowCategoryTransactions(month);
  const { id, name } = category;

  if (id == null) {
    return (
      <Text>
        <Trans>Uncategorized</Trans>
      </Text>
    );
  }
  return (
    <Button
      variant="bare"
      onPress={() => showTransactions(id)}
      style={{
        maxWidth: '100%',
        justifyContent: 'flex-start',
        padding: 0,
        color: theme.pageText,
      }}
    >
      <Text style={styles.ellipsisText}>{name}</Text>
    </Button>
  );
}
