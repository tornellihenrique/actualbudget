import { Trans } from 'react-i18next';

import { Amount } from '#components/Amount';
import { DataTable } from '#components/DataTable';

import { SpendingBar } from './SpendingBar';
import type { SpendingGrouping, SpendingItem } from './spendingBreakdown';
import { SpendingLink } from './SpendingLink';
import { SpendingShare } from './SpendingShare';

type SpendingBreakdownTableProps = {
  items: SpendingItem[];
  grouping: SpendingGrouping;
  scale: number;
  total: number;
  month: string;
};

export function SpendingBreakdownTable({
  items,
  grouping,
  scale,
  total,
  month,
}: SpendingBreakdownTableProps) {
  return (
    <DataTable>
      <thead>
        <tr>
          <th scope="col">
            {grouping === 'group' ? (
              <Trans>Group</Trans>
            ) : (
              <Trans>Category</Trans>
            )}
          </th>
          <th scope="col" aria-hidden style={{ width: '40%' }} />
          <th scope="col">
            <Trans>Spent</Trans>
          </th>
          <th scope="col">
            <Trans>Share</Trans>
          </th>
          <th scope="col">
            <Trans>Recent average</Trans>
          </th>
        </tr>
      </thead>
      <tbody>
        {items.map(item => (
          <tr key={item.id ?? 'none'}>
            <th scope="row">
              <SpendingLink
                id={item.id}
                name={item.name}
                grouping={item.grouping}
                month={month}
              />
            </th>
            <td>
              <SpendingBar item={item} scale={scale} />
            </td>
            <td>
              <Amount value={item.spent} />
            </td>
            <td>
              <SpendingShare share={item.share} />
            </td>
            <td>
              {item.typical != null && (
                <Amount value={item.typical} isRounded />
              )}
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">
            <Trans>Total</Trans>
          </th>
          <td />
          <td>
            <Amount value={total} />
          </td>
          <td />
          <td />
        </tr>
      </tfoot>
    </DataTable>
  );
}
