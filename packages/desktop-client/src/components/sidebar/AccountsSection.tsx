import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { styles } from '@actual-app/components/styles';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';

import * as bindings from '#spreadsheet/bindings';

import { AccountSearchField } from './AccountSearchField';
import { AccountsHeaderRow } from './AccountsHeaderRow';
import { ClosedSection } from './ClosedSection';
import { CreditCardsGroup } from './CreditCardsGroup';
import { getMoneyBalances } from './moneyBalances';
import { SidebarBalance } from './SidebarBalance';
import { SideGroup } from './SideGroup';
import { sectionTotalStyle } from './styles';
import {
  filterSidebarTree,
  useSidebarAccountTree,
} from './useSidebarAccountTree';
import { bucketKey, useSidebarCollapseState } from './useSidebarCollapseState';

const MIN_ACCOUNTS_HEIGHT = 160;

export function AccountsSection() {
  const { t } = useTranslation();
  const tree = useSidebarAccountTree();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [query, setQuery] = useState('');
  const trimmedQuery = query.trim().toLowerCase();
  const isSearching = trimmedQuery !== '';

  const collapse = useSidebarCollapseState({ tree, isSearching });

  const onToggleSearch = () => {
    setIsSearchOpen(!isSearchOpen);
    setQuery('');
  };

  const visibleTree = filterSidebarTree(tree, trimmedQuery);
  const balances = getMoneyBalances(tree);

  return (
    <>
      <View
        style={{
          height: 1,
          marginTop: spacing.sm,
          flexShrink: 0,
          backgroundColor: theme.sidebarBorder,
          position: 'relative',
          zIndex: 1,
          boxShadow: isScrolled ? styles.shadow.boxShadow : 'none',
          transition: 'box-shadow .15s',
          clipPath: 'inset(0 0 -8px 0)',
        }}
      />
      <View
        onScroll={e => setIsScrolled(e.currentTarget.scrollTop > 0)}
        style={{
          flexGrow: 1,
          minHeight: MIN_ACCOUNTS_HEIGHT,
          overflowY: 'auto',
          paddingInline: spacing.sm,
        }}
      >
        <View style={{ flexShrink: 0 }}>
          <AccountsHeaderRow
            totalBinding={balances.all}
            allOpen={collapse.allOpen}
            onToggleAll={collapse.toggleAll}
            isToggleAllDisabled={isSearching}
            isSearchOpen={isSearchOpen}
            onToggleSearch={onToggleSearch}
          />
          {isSearchOpen && (
            <AccountSearchField
              value={query}
              onChange={setQuery}
              onClose={onToggleSearch}
            />
          )}
          {tree.onBudget.buckets.length > 0 && (
            <SideGroup
              label={t('On budget')}
              side="on"
              isDragDisabled={isSearching}
              sideData={visibleTree.onBudget}
              to="/accounts/onbudget"
              total={
                <SidebarBalance
                  binding={balances.onBudget}
                  testId="sidebar-on-budget-balance"
                  style={sectionTotalStyle}
                />
              }
              isOpen={collapse.isOpen('onbudget')}
              onToggle={() => collapse.toggle('onbudget')}
              isBucketOpen={bucket => collapse.isOpen(bucketKey('on', bucket))}
              onToggleBucket={bucket =>
                collapse.toggle(bucketKey('on', bucket))
              }
            />
          )}
          {tree.cards.accountCount > 0 && (
            <CreditCardsGroup
              sideData={visibleTree.cards}
              isOpen={collapse.isOpen('cards')}
              onToggle={() => collapse.toggle('cards')}
            />
          )}
          {tree.offBudget.buckets.length > 0 && (
            <SideGroup
              label={t('Off budget')}
              side="off"
              isDragDisabled={isSearching}
              sideData={visibleTree.offBudget}
              to="/accounts/offbudget"
              total={
                <SidebarBalance
                  binding={bindings.offBudgetAccountBalance()}
                  testId="sidebar-off-budget-balance"
                  style={sectionTotalStyle}
                />
              }
              isOpen={collapse.isOpen('offbudget')}
              onToggle={() => collapse.toggle('offbudget')}
              isBucketOpen={bucket => collapse.isOpen(bucketKey('off', bucket))}
              onToggleBucket={bucket =>
                collapse.toggle(bucketKey('off', bucket))
              }
            />
          )}
          <ClosedSection
            accounts={visibleTree.closed}
            isOpen={collapse.isOpen('closed')}
            onToggle={() => collapse.toggle('closed')}
            isDragDisabled={isSearching}
          />
          <View style={{ height: spacing.md }} />
        </View>
      </View>
    </>
  );
}
