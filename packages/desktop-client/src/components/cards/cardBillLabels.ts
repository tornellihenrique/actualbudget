import { theme } from '@actual-app/components/theme';
import type { CardBillStatus } from '@actual-app/core/types/models';
import type { TFunction } from 'i18next';

export function getBillStatusLabel(status: CardBillStatus, t: TFunction) {
  switch (status) {
    case 'open':
      return t('Open');
    case 'closed':
      return t('To pay');
    case 'overdue':
      return t('Overdue');
    case 'paid':
      return t('Paid');
    case 'rolled-over':
      return t('Rolled over');
    case 'future':
      return t('Upcoming');
    default:
      return status satisfies never;
  }
}

export function getBillStatusColor(status: CardBillStatus) {
  switch (status) {
    case 'overdue':
      return theme.errorText;
    case 'closed':
      return theme.warningText;
    case 'paid':
      return theme.noticeText;
    default:
      return theme.pageTextSubdued;
  }
}
