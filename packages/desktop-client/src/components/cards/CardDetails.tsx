import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { getCurrentBill } from '@actual-app/core/shared/card-bills';
import type { CardSummary } from '@actual-app/core/types/models';

import { Panel } from '#components/Panel';

import { BillDetails } from './BillDetails';
import { BillTimeline } from './BillTimeline';
import { CardSettingsButton } from './CardSettingsButton';
import { InstallmentPlansPanel } from './InstallmentPlansPanel';

type CardDetailsProps = {
  card: CardSummary;
};

export function CardDetails({ card }: CardDetailsProps) {
  const { t } = useTranslation();
  const [pickedMonth, setPickedMonth] = useState<string | null>(null);
  const bill =
    card.bills.find(({ month }) => month === pickedMonth) ??
    getCurrentBill(card);

  return (
    <>
      <Panel
        title={t('{{card}} bills', { card: card.name })}
        actions={<CardSettingsButton card={card} />}
      >
        <BillTimeline
          bills={card.bills}
          selectedMonth={bill?.month ?? null}
          onSelect={setPickedMonth}
        />
        {bill && <BillDetails card={card} bill={bill} />}
      </Panel>
      <InstallmentPlansPanel card={card} />
    </>
  );
}
