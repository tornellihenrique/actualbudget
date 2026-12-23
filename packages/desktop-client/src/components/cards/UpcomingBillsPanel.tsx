import { Trans } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import * as monthUtils from '@actual-app/core/shared/months';
import type { CardBill, CardSummary } from '@actual-app/core/types/models';

import { Amount } from '#components/Amount';
import { Link } from '#components/common/Link';
import { DataTable } from '#components/DataTable';
import { Panel } from '#components/Panel';
import { useLocale } from '#hooks/useLocale';

import { getUpcomingBills } from './upcomingBills';

type UpcomingBillsPanelProps = {
  cards: CardSummary[];
};

/** Every card's bills side by side, month by month. */
export function UpcomingBillsPanel({ cards }: UpcomingBillsPanelProps) {
  const locale = useLocale();
  const { months, rows, totals } = getUpcomingBills(
    cards,
    monthUtils.currentMonth(),
  );

  return (
    <Panel
      title={<Trans>Card bills by due month</Trans>}
      subtitle={
        <Trans>
          Only what is on them already. Future bills hold the installments you
          have committed to.
        </Trans>
      }
    >
      <DataTable>
        <thead>
          <tr>
            <th scope="col">
              <Trans>Card</Trans>
            </th>
            {months.map(month => (
              <th key={month} scope="col">
                {monthUtils.format(month, "MMM ''yy", locale)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ card, bills }) => (
            <tr key={card.accountId}>
              <th scope="row">
                <Link
                  variant="internal"
                  to={`/cards/${card.accountId}`}
                  style={{ color: theme.pageTextLink }}
                >
                  {card.name}
                </Link>
              </th>
              {bills.map((bill, index) => (
                <td key={months[index]}>
                  <BillCell bill={bill} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {rows.length > 1 && (
          <tfoot>
            <tr>
              <th scope="row">
                <Trans>Total</Trans>
              </th>
              {totals.map((total, index) => (
                <td key={months[index]}>
                  <Amount value={total} />
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </DataTable>
    </Panel>
  );
}

function BillCell({ bill }: { bill: CardBill | null }) {
  if (!bill || bill.total === 0) {
    return <span style={{ color: theme.pageTextSubdued }}>–</span>;
  }

  const isPaid = bill.status === 'paid';
  return (
    <span style={{ color: isPaid ? theme.pageTextSubdued : undefined }}>
      <Amount value={bill.total} />
      {isPaid && (
        <>
          {' '}
          <Trans>paid</Trans>
        </>
      )}
    </span>
  );
}
