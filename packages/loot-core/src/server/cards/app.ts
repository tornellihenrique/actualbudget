import { createApp } from '#server/app';
import { mutator } from '#server/mutators';
import { undoable } from '#server/undo';
import type { AccountEntity, CardSettings, CardSummary } from '#types/models';

import { getCards } from './card-data';
import { refreshReportedCards, saveCardSettings } from './reported-cards';
import type { CardRefreshError } from './reported-cards';

export type CardsHandlers = {
  'cards-get': () => Promise<CardSummary[]>;
  'cards-refresh': () => Promise<{ errors: CardRefreshError[] }>;
  'cards-save-settings': typeof saveSettings;
};

async function saveSettings({
  id,
  settings,
}: {
  id: AccountEntity['id'];
  settings: CardSettings;
}) {
  await saveCardSettings(id, settings);
}

export const app = createApp<CardsHandlers>();
app.method('cards-get', () => getCards());
app.method('cards-refresh', async () => ({
  errors: await refreshReportedCards(),
}));
app.method('cards-save-settings', mutator(undoable(saveSettings)));
