import { useQuery } from '@tanstack/react-query';

import { monthOutlookQueries } from '#month-outlook';

export function useMonthOutlook(month: string) {
  return useQuery(monthOutlookQueries.detail(month));
}
