import type { ReactNode } from 'react';
import { Trans } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgCheveronRight } from '@actual-app/components/icons/v1';
import { styles } from '@actual-app/components/styles';
import { TextOneLine } from '@actual-app/components/text-one-line';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import { getCurrentBill } from '@actual-app/core/shared/card-bills';
import type { AccountEntity, CardSummary } from '@actual-app/core/types/models';
import { css } from '@emotion/css';

import { Amount } from '#components/Amount';
import { BillTiming } from '#components/cards/BillTiming';
import { getBillStatusColor } from '#components/cards/cardBillLabels';
import { useNavigate } from '#hooks/useNavigate';

const rowClassName = css({
  backgroundColor: theme.tableBackground,
  '&[data-pressed]': { backgroundColor: theme.tableRowBackgroundHover },
});

const headerClassName = css({
  backgroundColor: 'transparent',
  '&[data-pressed]': { backgroundColor: theme.tableRowBackgroundHover },
});

type CreditCardListProps = {
  accounts: AccountEntity[];
  cards: CardSummary[];
  onOpenAccount: (account: AccountEntity) => void;
};

/** The cards, each with the bill to pay next instead of its balance. */
export function CreditCardList({
  accounts,
  cards,
  onOpenAccount,
}: CreditCardListProps) {
  const navigate = useNavigate();
  const rows = accounts.map(account => {
    const card = cards.find(({ accountId }) => accountId === account.id);
    return { account, bill: card && getCurrentBill(card) };
  });
  const total = rows.reduce((sum, { bill }) => sum + (bill?.remaining ?? 0), 0);

  return (
    <>
      <CreditCardRow
        className={headerClassName}
        amount={<Amount value={total} />}
        fontWeight={600}
        onPress={() => navigate('/cards')}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
          }}
        >
          <Trans>Credit card bills</Trans>
          <SvgCheveronRight
            style={{ flexShrink: 0, color: theme.pageTextLight }}
            width={14}
            height={14}
          />
        </View>
      </CreditCardRow>
      {rows.map(({ account, bill }) => (
        <CreditCardRow
          key={account.id}
          className={rowClassName}
          amount={<Amount value={bill?.remaining ?? 0} />}
          onPress={() => onOpenAccount(account)}
        >
          <TextOneLine>{account.name}</TextOneLine>
          {bill && (
            <TextOneLine
              style={{
                ...styles.smallText,
                color: getBillStatusColor(bill.status),
              }}
            >
              <BillTiming bill={bill} />
            </TextOneLine>
          )}
        </CreditCardRow>
      ))}
    </>
  );
}

type CreditCardRowProps = {
  className: string;
  amount: ReactNode;
  fontWeight?: number;
  onPress: () => void;
  children: ReactNode;
};

function CreditCardRow({
  className,
  amount,
  fontWeight = 400,
  onPress,
  children,
}: CreditCardRowProps) {
  return (
    <Button
      variant="bare"
      className={className}
      onPress={onPress}
      style={{
        flexShrink: 0,
        width: '100%',
        minHeight: 50,
        justifyContent: 'space-between',
        gap: spacing.sm,
        padding: `${spacing.sm}px ${spacing.lg}px`,
        borderRadius: 0,
        borderBottom: `1px solid ${theme.tableBorder}`,
        fontSize: 16,
        fontWeight,
        color: theme.pageText,
      }}
    >
      <View style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
        {children}
      </View>
      {amount}
    </Button>
  );
}
