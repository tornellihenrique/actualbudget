import { Trans } from 'react-i18next';

import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { theme } from '@actual-app/components/theme';
import * as monthUtils from '@actual-app/core/shared/months';
import type { OutlookMonth } from '@actual-app/core/types/models';

import { Amount } from '#components/Amount';
import { Link } from '#components/common/Link';
import { DataTable } from '#components/DataTable';
import { useLocale } from '#hooks/useLocale';

type MonthTrendTableProps = {
  months: OutlookMonth[];
  selectedMonth: string;
};

export function MonthTrendTable({
  months,
  selectedMonth,
}: MonthTrendTableProps) {
  const locale = useLocale();
  const { isNarrowWidth } = useResponsive();

  return (
    <DataTable>
      <thead>
        <tr>
          <th scope="col">
            <Trans>Month</Trans>
          </th>
          {!isNarrowWidth && (
            <>
              <th scope="col">
                <Trans>Income</Trans>
              </th>
              <th scope="col">
                <Trans>Spending</Trans>
              </th>
              <th scope="col">
                <Trans>Card bills</Trans>
              </th>
            </>
          )}
          <th scope="col">
            <Trans>Saved</Trans>
          </th>
          <th scope="col">
            <Trans>At the end</Trans>
          </th>
          <th scope="col">
            {isNarrowWidth ? (
              <Trans>On budget</Trans>
            ) : (
              <Trans>Following the budget</Trans>
            )}
          </th>
        </tr>
      </thead>
      <tbody>
        {months.map(({ month, kind, projected, planned }) => {
          const estimate =
            kind === 'past' ? {} : { isRounded: true, isEstimate: true };
          return (
            <tr
              key={month}
              aria-current={month === selectedMonth ? 'true' : undefined}
            >
              <th scope="row">
                <Link
                  variant="internal"
                  to={`/month/${month}`}
                  style={{ color: theme.pageTextLink, fontWeight: 'inherit' }}
                >
                  {monthUtils.format(
                    month,
                    isNarrowWidth ? "MMM ''yy" : 'MMMM yyyy',
                    locale,
                  )}
                </Link>
              </th>
              {!isNarrowWidth && (
                <>
                  <td>
                    <Amount value={projected.income} {...estimate} />
                  </td>
                  <td>
                    <Amount value={projected.spending} {...estimate} />
                  </td>
                  <td>
                    <Amount value={projected.cardBills} {...estimate} />
                  </td>
                </>
              )}
              <td>
                <Amount
                  value={projected.saved}
                  {...estimate}
                  style={{
                    color:
                      projected.saved < 0 ? theme.numberNegative : undefined,
                  }}
                />
              </td>
              <td>
                <Amount
                  value={projected.closingBalance}
                  {...estimate}
                  style={{
                    color:
                      projected.closingBalance < 0
                        ? theme.numberNegative
                        : undefined,
                  }}
                />
              </td>
              <td>
                {planned && (
                  <Amount value={planned.closingBalance} isRounded isEstimate />
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </DataTable>
  );
}
