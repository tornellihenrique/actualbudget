import { Trans } from 'react-i18next';

import * as monthUtils from '@actual-app/core/shared/months';
import type { CardBill } from '@actual-app/core/types/models';

import { useLocale } from '#hooks/useLocale';

type BillTimingProps = {
  bill: CardBill;
};

/** What to do about a card's current bill, and until when. */
export function BillTiming({ bill }: BillTimingProps) {
  const locale = useLocale();
  const due = monthUtils.format(bill.dueDate, 'MMM d', locale);

  switch (bill.status) {
    case 'overdue':
      return <Trans>To pay, was due {{ due }}</Trans>;
    case 'closed':
      return <Trans>To pay by {{ due }}</Trans>;
    default:
      return (
        <Trans>
          Open bill, closes{' '}
          {{ closing: monthUtils.format(bill.closingDate, 'MMM d', locale) }}
        </Trans>
      );
  }
}
