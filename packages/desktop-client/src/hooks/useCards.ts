import type { AccountEntity } from '@actual-app/core/types/models';
import { useQuery } from '@tanstack/react-query';

import { cardQueries } from '#cards';

export function useCards() {
  return useQuery(cardQueries.list());
}

/** The card behind an account; undefined when the account isn't one. */
export function useCard(accountId: AccountEntity['id'] | undefined) {
  const { data: cards = [] } = useCards();
  return cards.find(card => card.accountId === accountId);
}
