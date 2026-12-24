import { FinancialText } from '#components/FinancialText';

/** A fraction of the month's spending, as a percentage. */
export function SpendingShare({ share }: { share: number | null }) {
  if (share == null) {
    return null;
  }
  const percentage = Math.round(share * 100);
  return (
    <FinancialText>{percentage < 1 ? '<1%' : `${percentage}%`}</FinancialText>
  );
}
