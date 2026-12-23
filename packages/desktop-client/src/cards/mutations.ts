import { useTranslation } from 'react-i18next';

import { send } from '@actual-app/core/platform/client/connection';
import type {
  AccountEntity,
  CardSettings,
} from '@actual-app/core/types/models';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { monthOutlookQueries } from '#month-outlook';
import { addNotification } from '#notifications/notificationsSlice';
import { useDispatch } from '#redux';

import { cardQueries } from './queries';

function useInvalidateCards() {
  const queryClient = useQueryClient();
  return () => {
    for (const queryKey of [cardQueries.all(), monthOutlookQueries.all()]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}

/** Asks the bank for each card's bills and limit. */
export function useRefreshCardsMutation() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const invalidateCards = useInvalidateCards();

  return useMutation({
    mutationFn: () => send('cards-refresh'),
    onSuccess: ({ errors }) => {
      invalidateCards();
      if (errors.length > 0) {
        dispatch(
          addNotification({
            notification: {
              type: 'warning',
              message: t(
                'Some cards could not be updated from the bank. Their last known bills are still shown.',
              ),
              pre: [...new Set(errors.map(({ error }) => error))].join('\n'),
            },
          }),
        );
      }
    },
  });
}

type SaveCardSettingsPayload = {
  id: AccountEntity['id'];
  settings: CardSettings;
};

export function useSaveCardSettingsMutation() {
  const invalidateCards = useInvalidateCards();

  return useMutation({
    mutationFn: (payload: SaveCardSettingsPayload) =>
      send('cards-save-settings', payload),
    onSuccess: invalidateCards,
  });
}
