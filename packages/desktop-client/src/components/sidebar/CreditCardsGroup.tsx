import { useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { getCurrentBill } from '@actual-app/core/shared/card-bills';

import { Amount } from '#components/Amount';
import { useCards } from '#hooks/useCards';

import { getSideAccounts } from './moneyBalances';
import { SideGroup } from './SideGroup';
import { sectionTotalStyle } from './styles';
import type { SidebarAccountSide } from './useSidebarAccountTree';

type CreditCardsGroupProps = {
  sideData: SidebarAccountSide;
  isOpen: boolean;
  onToggle: () => void;
};

/** The cards, each with the bill to pay next instead of its balance. */
export function CreditCardsGroup({
  sideData,
  isOpen,
  onToggle,
}: CreditCardsGroupProps) {
  const { t } = useTranslation();
  const { data: cards = [] } = useCards();
  const billsByAccount = new Map(
    cards.map(card => [card.accountId, getCurrentBill(card)?.remaining ?? 0]),
  );
  const total = getSideAccounts(sideData).reduce(
    (sum, { id }) => sum + (billsByAccount.get(id) ?? 0),
    0,
  );

  return (
    <SideGroup
      label={t('Credit card bills')}
      side="on"
      sideData={sideData}
      to="/cards"
      total={<Amount value={total} style={sectionTotalStyle} />}
      renderAmount={({ id }) => (
        <Amount
          value={billsByAccount.get(id) ?? 0}
          style={{
            marginLeft: spacing.xs,
            fontSize: 12,
            color: theme.sidebarItemTextSubdued,
          }}
        />
      )}
      isOpen={isOpen}
      onToggle={onToggle}
      // Cards keep the order of their accounts.
      isDragDisabled
    />
  );
}
