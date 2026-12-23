import { Trans } from 'react-i18next';

import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import type { StaleAccount } from '@actual-app/core/types/models';

import { Warning } from '#components/alerts';
import { Link } from '#components/common/Link';
import { useLocale } from '#hooks/useLocale';

type StaleAccountsNoticeProps = {
  accounts: StaleAccount[];
};

export function StaleAccountsNotice({ accounts }: StaleAccountsNoticeProps) {
  const locale = useLocale();

  if (accounts.length === 0) {
    return null;
  }

  return (
    <Warning style={{ flexShrink: 0, boxShadow: 'none' }}>
      {accounts.map(({ accountId, name, lastTransactionDate }) => (
        <View key={accountId}>
          <Trans>
            {{ account: name }} has brought nothing new since{' '}
            {{ date: monthUtils.format(lastTransactionDate, 'MMMM d', locale) }}
            .
          </Trans>
        </View>
      ))}
      <Trans>
        The bank connection may have expired. Until it is renewed, this month is
        partly an estimate.
      </Trans>{' '}
      <Link
        variant="internal"
        to="/bank-sync"
        style={{ color: 'inherit', textDecoration: 'underline' }}
      >
        <Trans>Check bank sync</Trans>
      </Link>
    </Warning>
  );
}
