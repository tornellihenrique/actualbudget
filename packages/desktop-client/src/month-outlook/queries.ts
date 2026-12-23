import { send } from '@actual-app/core/platform/client/connection';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';

// As far ahead as installments usually reach.
const MONTHS_AHEAD = 12;

export const monthOutlookQueries = {
  all: () => ['month-outlook'],
  detail: (month: string) =>
    queryOptions({
      queryKey: [...monthOutlookQueries.all(), month],
      queryFn: () =>
        send('month-outlook', { month, monthsAhead: MONTHS_AHEAD }),
      placeholderData: keepPreviousData,
      // Manually invalidated when the data behind the outlook changes
      staleTime: Infinity,
    }),
};
