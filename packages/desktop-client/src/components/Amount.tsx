import type { ComponentPropsWithoutRef } from 'react';

import type { IntegerAmount } from '@actual-app/core/shared/util';

import { useFormat } from '#hooks/useFormat';

import { FinancialText } from './FinancialText';
import { PrivacyFilter } from './PrivacyFilter';

type AmountProps = Omit<
  ComponentPropsWithoutRef<typeof FinancialText>,
  'children'
> & {
  value: IntegerAmount;
  /** Drops the cents, for figures that are not exact anyway. */
  isRounded?: boolean;
  /** Marks the figure as an estimate. */
  isEstimate?: boolean;
  isSigned?: boolean;
};

export function Amount({
  value,
  isRounded = false,
  isEstimate = false,
  isSigned = false,
  ...props
}: AmountProps) {
  const format = useFormat();
  const formatted = format(
    // Negating nothing gives -0, which would show its minus sign.
    value || 0,
    isRounded ? 'financial-no-decimals' : 'financial',
  );

  return (
    <PrivacyFilter>
      <FinancialText {...props}>
        {isEstimate && (value < 0 ? '~ ' : '~')}
        {isSigned && value > 0 && '+'}
        {formatted}
      </FinancialText>
    </PrivacyFilter>
  );
}
