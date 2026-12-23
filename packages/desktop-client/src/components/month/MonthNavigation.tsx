import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import {
  SvgCheveronLeft,
  SvgCheveronRight,
} from '@actual-app/components/icons/v1';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';

import { useLocale } from '#hooks/useLocale';
import { useNavigate } from '#hooks/useNavigate';

type MonthNavigationProps = {
  month: string;
};

export function MonthNavigation({ month }: MonthNavigationProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const navigate = useNavigate();
  const { isNarrowWidth } = useResponsive();
  const isCurrentMonth = month === monthUtils.currentMonth();

  function goTo(otherMonth: string) {
    void navigate(`/month/${otherMonth}`, { replace: true });
  }

  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}
    >
      <Button
        variant="bare"
        aria-label={t('Previous month')}
        onPress={() => goTo(monthUtils.prevMonth(month))}
      >
        <SvgCheveronLeft width={18} height={18} />
      </Button>
      <Text
        style={{
          minWidth: isNarrowWidth ? 110 : 190,
          textAlign: 'center',
          whiteSpace: 'nowrap',
        }}
      >
        {monthUtils.format(
          month,
          isNarrowWidth ? 'MMM yyyy' : 'MMMM yyyy',
          locale,
        )}
      </Text>
      <Button
        variant="bare"
        aria-label={t('Next month')}
        onPress={() => goTo(monthUtils.nextMonth(month))}
      >
        <SvgCheveronRight width={18} height={18} />
      </Button>
      {!isCurrentMonth && !isNarrowWidth && (
        <Button
          onPress={() => goTo(monthUtils.currentMonth())}
          style={{ ...styles.smallText, marginLeft: spacing.sm }}
        >
          <Trans>This month</Trans>
        </Button>
      )}
    </View>
  );
}
