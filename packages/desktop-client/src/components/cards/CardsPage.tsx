import { Trans, useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { Button } from '@actual-app/components/button';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { SvgRefresh } from '@actual-app/components/icons/v1';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import type { CardSummary } from '@actual-app/core/types/models';

import { useRefreshCardsMutation } from '#cards';
import { MOBILE_NAV_HEIGHT } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page, PageHeader } from '#components/Page';
import { LoadingIndicator } from '#components/reports/LoadingIndicator';
import { useCards } from '#hooks/useCards';

import { CardDetails } from './CardDetails';
import { CardTile } from './CardTile';
import { UpcomingBillsPanel } from './UpcomingBillsPanel';

export function CardsPage() {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();
  const { data: cards } = useCards();
  const refreshCards = useRefreshCardsMutation();

  const refreshButton = (
    <Button
      variant={isNarrowWidth ? 'bare' : 'normal'}
      aria-label={t('Update from the bank')}
      isDisabled={refreshCards.isPending}
      onPress={() => refreshCards.mutate()}
      style={{ gap: spacing.sm, margin: isNarrowWidth ? spacing.sm : 0 }}
    >
      <SvgRefresh width={14} height={14} />
      {!isNarrowWidth &&
        (refreshCards.isPending ? (
          <Trans>Updating...</Trans>
        ) : (
          <Trans>Update from the bank</Trans>
        ))}
    </Button>
  );

  return (
    <Page
      header={
        isNarrowWidth ? (
          <MobilePageHeader title={t('Cards')} rightContent={refreshButton} />
        ) : (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginRight: 20,
            }}
          >
            <PageHeader title={t('Cards')} />
            {refreshButton}
          </View>
        )
      }
    >
      <View
        style={{
          flexShrink: 0,
          gap: spacing.md,
          paddingBlock: spacing.md,
          paddingBottom: isNarrowWidth ? MOBILE_NAV_HEIGHT : spacing.xl,
        }}
      >
        {!cards ? (
          <View style={{ height: 300 }}>
            <LoadingIndicator />
          </View>
        ) : cards.length === 0 ? (
          <NoCards />
        ) : (
          <CardsContent cards={cards} />
        )}
      </View>
    </Page>
  );
}

function CardsContent({ cards }: { cards: CardSummary[] }) {
  const { id } = useParams();
  const selected = cards.find(card => card.accountId === id) ?? cards[0];

  return (
    <>
      <UpcomingBillsPanel cards={cards} />
      <View
        style={{
          flexShrink: 0,
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(240px, 100%), 1fr))',
          gap: spacing.md,
        }}
      >
        {cards.map(card => (
          <CardTile
            key={card.accountId}
            card={card}
            isSelected={card.accountId === selected.accountId}
          />
        ))}
      </View>
      <CardDetails key={selected.accountId} card={selected} />
    </>
  );
}

function NoCards() {
  return (
    <View style={{ color: theme.pageTextSubdued, maxWidth: 520 }}>
      <Trans>
        No credit cards yet. Cards linked through bank sync show up here by
        themselves after the next sync.
      </Trans>
    </View>
  );
}
