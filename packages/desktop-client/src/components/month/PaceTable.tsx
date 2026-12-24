import { Trans } from 'react-i18next';

import type {
  OutlookCategory,
  OutlookMonth,
} from '@actual-app/core/types/models';

import { Amount } from '#components/Amount';
import { DataTable } from '#components/DataTable';

import { PaceBar } from './PaceBar';
import { PaceStatus } from './PaceStatus';
import { SpendingLink } from './SpendingLink';

type PaceTableProps = {
  categories: OutlookCategory[];
  month: OutlookMonth;
};

export function PaceTable({ categories, month }: PaceTableProps) {
  const isPast = month.kind === 'past';

  return (
    <DataTable>
      <thead>
        <tr>
          <th scope="col">
            <Trans>Category</Trans>
          </th>
          <th scope="col" aria-hidden style={{ width: '40%' }} />
          <th scope="col">
            <Trans>Spent</Trans>
          </th>
          {!isPast && (
            <th scope="col">
              <Trans>Heading for</Trans>
            </th>
          )}
          <th scope="col">
            <Trans>Budget</Trans>
          </th>
          <th scope="col">
            <Trans>Pace</Trans>
          </th>
        </tr>
      </thead>
      <tbody>
        {categories.map(category => (
          <tr key={category.id ?? 'none'}>
            <th scope="row">
              <SpendingLink
                id={category.id}
                name={category.name}
                month={month.month}
              />
            </th>
            <td>
              <PaceBar category={category} />
            </td>
            <td>
              <Amount value={category.spent} isRounded />
            </td>
            {!isPast && (
              <td>
                <Amount value={category.projected} isRounded isEstimate />
              </td>
            )}
            <td>
              <Amount value={category.budgeted} isRounded />
            </td>
            <td>
              <PaceStatus category={category} isPast={isPast} />
            </td>
          </tr>
        ))}
      </tbody>
    </DataTable>
  );
}
