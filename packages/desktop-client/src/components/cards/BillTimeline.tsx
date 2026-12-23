import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import type { CardBill } from '@actual-app/core/types/models';

import { Amount } from '#components/Amount';
import { useLocale } from '#hooks/useLocale';

import { getBillStatusColor, getBillStatusLabel } from './cardBillLabels';

const PAST_BILLS = 6;
const BAR_HEIGHT = 96;
const MIN_BAR_HEIGHT = 2;

type BillTimelineProps = {
  bills: CardBill[];
  selectedMonth: string | null;
  onSelect: (month: string) => void;
};

/** The card's bills as bars, split into installments and other purchases. */
export function BillTimeline({
  bills,
  selectedMonth,
  onSelect,
}: BillTimelineProps) {
  const openIndex = bills.findIndex(({ status }) => status === 'open');
  const visibleBills = bills.slice(Math.max(openIndex - PAST_BILLS, 0));
  const highest = Math.max(...visibleBills.map(({ total }) => total), 1);
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const selected = scrollerRef.current?.querySelector<HTMLElement>(
      '[aria-pressed="true"]',
    );
    if (scrollerRef.current && selected) {
      scrollerRef.current.scrollLeft =
        selected.offsetLeft - scrollerRef.current.clientWidth / 2;
    }
  }, []);

  return (
    <View style={{ gap: spacing.sm }}>
      <View
        style={{
          ...styles.smallText,
          flexDirection: 'row',
          gap: spacing.lg,
          color: theme.pageTextSubdued,
        }}
      >
        <LegendItem color={theme.reportsBlue}>
          <Trans>Purchases</Trans>
        </LegendItem>
        <LegendItem color={theme.chartQual3}>
          <Trans>Installments</Trans>
        </LegendItem>
      </View>
      <View
        innerRef={scrollerRef}
        style={{
          position: 'relative',
          flexDirection: 'row',
          gap: spacing.xs,
          overflowX: 'auto',
        }}
      >
        {visibleBills.map(bill => (
          <BillBar
            key={bill.month}
            bill={bill}
            scale={BAR_HEIGHT / highest}
            isSelected={bill.month === selectedMonth}
            onSelect={() => onSelect(bill.month)}
          />
        ))}
      </View>
    </View>
  );
}

type BillBarProps = {
  bill: CardBill;
  /** Pixels per cent of the bill. */
  scale: number;
  isSelected: boolean;
  onSelect: () => void;
};

function BillBar({ bill, scale, isSelected, onSelect }: BillBarProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const purchases = Math.max(bill.total - bill.installments, 0);
  const segments = [
    { key: 'purchases', amount: purchases, color: theme.reportsBlue },
    { key: 'installments', amount: bill.installments, color: theme.chartQual3 },
  ].filter(({ amount }) => amount > 0);

  return (
    <Button
      variant="bare"
      aria-pressed={isSelected}
      onPress={onSelect}
      style={{
        flex: '1 0 84px',
        maxWidth: 130,
        flexDirection: 'column',
        gap: spacing.xs,
        padding: spacing.sm,
        border: `1px solid ${isSelected ? theme.tableBorderSelected : 'transparent'}`,
      }}
    >
      <View
        aria-hidden
        style={{
          height: BAR_HEIGHT,
          width: 24,
          justifyContent: 'flex-end',
          gap: 2,
        }}
      >
        {segments.map(({ key, amount, color }, index) => (
          <View
            key={key}
            style={{
              flexShrink: 0,
              height: Math.max(amount * scale, MIN_BAR_HEIGHT),
              backgroundColor: color,
              borderRadius: index === 0 ? '4px 4px 0 0' : 0,
            }}
          />
        ))}
      </View>
      <Text style={{ ...styles.smallText, fontWeight: 600 }}>
        <Amount value={bill.total} isRounded />
      </Text>
      <Text style={styles.verySmallText}>
        {monthUtils.format(bill.month, "MMM ''yy", locale)}
      </Text>
      <Text
        style={{
          ...styles.verySmallText,
          color: getBillStatusColor(bill.status),
        }}
      >
        {getBillStatusLabel(bill.status, t)}
      </Text>
    </Button>
  );
}

function LegendItem({
  color,
  children,
}: {
  color: string;
  children: ReactNode;
}) {
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}
    >
      <View
        aria-hidden
        style={{
          width: 10,
          height: 10,
          borderRadius: 2,
          backgroundColor: color,
        }}
      />
      <span>{children}</span>
    </View>
  );
}
