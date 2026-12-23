import type {
  AccountEntity,
  AccountGroupEntity,
  CardSummary,
} from '@actual-app/core/types/models';

import { isAccountFailedSync } from '#accounts/syncStatus';
import { useAccountGroups } from '#hooks/useAccountGroups';
import { useCards } from '#hooks/useCards';
import { useClosedAccounts } from '#hooks/useClosedAccounts';
import { useOffBudgetAccounts } from '#hooks/useOffBudgetAccounts';
import { useOnBudgetAccounts } from '#hooks/useOnBudgetAccounts';

export type GroupBucket = {
  group: AccountGroupEntity | null;
  accounts: AccountEntity[];
  failedCount: number;
};

export type SidebarAccountSide = {
  buckets: GroupBucket[];
  accountCount: number;
  failedCount: number;
};

export type SidebarAccountTree = {
  onBudget: SidebarAccountSide;
  offBudget: SidebarAccountSide;
  cards: SidebarAccountSide;
  closed: AccountEntity[];
};

export function getEffectiveGroupId(
  account: AccountEntity,
  liveGroupIds: ReadonlySet<AccountGroupEntity['id']>,
): AccountGroupEntity['id'] | null {
  return account.account_group_id != null &&
    liveGroupIds.has(account.account_group_id)
    ? account.account_group_id
    : null;
}

/**
 * Sets the cards apart from the accounts that hold money. A card in an account
 * group stays there, as part of that group's balance.
 */
export function splitCardAccounts(
  accounts: readonly AccountEntity[],
  groups: readonly AccountGroupEntity[],
  cards: readonly CardSummary[],
) {
  const cardIds = new Set(cards.map(card => card.accountId));
  const liveGroupIds = new Set(groups.map(group => group.id));

  function isSetApart(account: AccountEntity) {
    return (
      cardIds.has(account.id) &&
      getEffectiveGroupId(account, liveGroupIds) == null
    );
  }

  return {
    cardAccounts: accounts.filter(isSetApart),
    moneyAccounts: accounts.filter(account => !isSetApart(account)),
  };
}

export function buildAccountSide(
  accounts: AccountEntity[],
  groups: AccountGroupEntity[],
): SidebarAccountSide {
  const liveGroupIds = new Set(groups.map(group => group.id));
  const buckets: GroupBucket[] = [];

  const ungrouped = accounts.filter(
    account => getEffectiveGroupId(account, liveGroupIds) == null,
  );
  if (ungrouped.length > 0) {
    buckets.push({
      group: null,
      accounts: ungrouped,
      failedCount: ungrouped.filter(isAccountFailedSync).length,
    });
  }

  for (const group of groups) {
    const members = accounts.filter(
      account => account.account_group_id === group.id,
    );
    if (members.length > 0) {
      buckets.push({
        group,
        accounts: members,
        failedCount: members.filter(isAccountFailedSync).length,
      });
    }
  }

  return {
    buckets,
    accountCount: accounts.length,
    failedCount: accounts.filter(isAccountFailedSync).length,
  };
}

function filterSide(side: SidebarAccountSide, query: string) {
  return {
    ...side,
    buckets: side.buckets
      .map(bucket => ({
        ...bucket,
        accounts: bucket.accounts.filter(account =>
          `${bucket.group?.name ?? ''} ${account.name}`
            .toLowerCase()
            .includes(query),
        ),
      }))
      .filter(bucket => bucket.accounts.length > 0),
  };
}

export function filterSidebarTree(
  tree: SidebarAccountTree,
  query: string,
): SidebarAccountTree {
  if (!query) {
    return tree;
  }
  return {
    onBudget: filterSide(tree.onBudget, query),
    offBudget: filterSide(tree.offBudget, query),
    cards: filterSide(tree.cards, query),
    closed: tree.closed.filter(account =>
      account.name.toLowerCase().includes(query),
    ),
  };
}

export function useSidebarAccountTree(): SidebarAccountTree {
  const { data: groups = [] } = useAccountGroups();
  const { data: onBudgetAccounts = [] } = useOnBudgetAccounts();
  const { data: offBudgetAccounts = [] } = useOffBudgetAccounts();
  const { data: closedAccounts = [] } = useClosedAccounts();
  const { data: cards = [] } = useCards();
  const { cardAccounts, moneyAccounts } = splitCardAccounts(
    onBudgetAccounts,
    groups,
    cards,
  );

  return {
    onBudget: buildAccountSide(moneyAccounts, groups),
    offBudget: buildAccountSide(offBudgetAccounts, groups),
    cards: buildAccountSide(cardAccounts, []),
    closed: closedAccounts,
  };
}
