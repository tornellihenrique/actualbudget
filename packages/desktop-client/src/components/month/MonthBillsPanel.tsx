import { useState } from 'react';
import { Trans } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { getBillTotals } from '@actual-app/core/shared/bill-occurrences';
import type { BillOccurrence } from '@actual-app/core/shared/bill-occurrences';

import { Panel } from '#components/Panel';
import { BillList } from '#components/reports/reports/bills/BillList';
import { BillTotalsSummary } from '#components/reports/reports/bills/BillTotalsSummary';

type MonthBillsPanelProps = {
  occurrences: BillOccurrence[];
};

/** The month's bills and incomes; settled ones only on demand. */
export function MonthBillsPanel({ occurrences }: MonthBillsPanelProps) {
  const pending = occurrences.filter(({ status }) => status !== 'paid');
  const settledCount = occurrences.length - pending.length;
  const [isExpanded, setIsExpanded] = useState(pending.length === 0);

  return (
    <Panel
      title={<Trans>Bills and income</Trans>}
      actions={
        settledCount > 0 &&
        pending.length > 0 && (
          <Button variant="bare" onPress={() => setIsExpanded(!isExpanded)}>
            {isExpanded ? (
              <Trans>Hide settled</Trans>
            ) : (
              <Trans count={settledCount}>
                Show {{ count: settledCount }} settled
              </Trans>
            )}
          </Button>
        )
      }
    >
      <BillTotalsSummary totals={getBillTotals(occurrences)} />
      <BillList occurrences={isExpanded ? occurrences : pending} />
    </Panel>
  );
}
