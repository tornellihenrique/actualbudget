import type { AccountEntity } from '@actual-app/core/types/models';

import * as bindings from '#spreadsheet/bindings';

import type {
  SidebarAccountSide,
  SidebarAccountTree,
} from './useSidebarAccountTree';

/** The balance of an account list, leaving out the cards set apart from it. */
export function getMoneyBalance<Total>(
  total: Total,
  moneyAccounts: readonly AccountEntity[],
  cardAccounts: readonly AccountEntity[],
) {
  return cardAccounts.length > 0
    ? bindings.accountsBalance(moneyAccounts.map(account => account.id))
    : total;
}

export function getSideAccounts(side: SidebarAccountSide) {
  return side.buckets.flatMap(bucket => bucket.accounts);
}

/** The sidebar's totals, leaving out the cards set apart from them. */
export function getMoneyBalances(tree: SidebarAccountTree) {
  const onBudget = getSideAccounts(tree.onBudget);
  const offBudget = getSideAccounts(tree.offBudget);
  const cards = getSideAccounts(tree.cards);
  return {
    all: getMoneyBalance(
      bindings.allAccountBalance(),
      [...onBudget, ...offBudget],
      cards,
    ),
    onBudget: getMoneyBalance(
      bindings.onBudgetAccountBalance(),
      onBudget,
      cards,
    ),
  };
}
