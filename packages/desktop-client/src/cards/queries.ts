import { send } from '@actual-app/core/platform/client/connection';
import { queryOptions } from '@tanstack/react-query';

export const cardQueries = {
  all: () => ['cards'],
  lists: () => [...cardQueries.all(), 'lists'],
  list: () =>
    queryOptions({
      queryKey: cardQueries.lists(),
      queryFn: () => send('cards-get'),
      // Manually invalidated when the data behind the cards changes
      staleTime: Infinity,
    }),
};
