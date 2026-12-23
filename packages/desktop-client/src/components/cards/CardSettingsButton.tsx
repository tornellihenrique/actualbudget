import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Form } from 'react-aria-components';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgCog } from '@actual-app/components/icons/v1';
import { Input } from '@actual-app/components/input';
import { Popover } from '@actual-app/components/popover';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import type { CardSettings, CardSummary } from '@actual-app/core/types/models';

import { useSaveCardSettingsMutation } from '#cards';
import { useFormat } from '#hooks/useFormat';

import { parseDay } from './cardSettings';

type CardSettingsButtonProps = {
  card: CardSummary;
};

export function CardSettingsButton({ card }: CardSettingsButtonProps) {
  const { t } = useTranslation();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button
        ref={triggerRef}
        variant="bare"
        aria-label={t('{{card}} settings', { card: card.name })}
        onPress={() => setIsOpen(true)}
      >
        <SvgCog width={15} height={15} />
      </Button>
      <Popover
        triggerRef={triggerRef}
        placement="bottom end"
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        style={{ width: 280, padding: spacing.lg }}
      >
        <CardSettingsForm card={card} onClose={() => setIsOpen(false)} />
      </Popover>
    </>
  );
}

type CardSettingsFormProps = {
  card: CardSummary;
  onClose: () => void;
};

function CardSettingsForm({ card, onClose }: CardSettingsFormProps) {
  const format = useFormat();
  const saveSettings = useSaveCardSettingsMutation();
  const { settings } = card;
  const [closingDay, setClosingDay] = useState(
    settings.closingDay?.toString() ?? '',
  );
  const [dueDay, setDueDay] = useState(settings.dueDay?.toString() ?? '');
  const [creditLimit, setCreditLimit] = useState(
    settings.creditLimit == null ? '' : format.forEdit(settings.creditLimit),
  );

  function save() {
    const newSettings: CardSettings = {
      closingDay: parseDay(closingDay),
      dueDay: parseDay(dueDay),
      creditLimit: format.fromEdit(creditLimit, null) ?? undefined,
    };
    saveSettings.mutate(
      { id: card.accountId, settings: newSettings },
      { onSuccess: onClose },
    );
  }

  return (
    <Form
      onSubmit={event => {
        event.preventDefault();
        save();
      }}
    >
      <View style={{ gap: spacing.md }}>
        <Text style={{ ...styles.smallText, color: theme.pageTextSubdued }}>
          <Trans>
            These come from the bank when it reports them. Fill in only what is
            wrong or missing.
          </Trans>
        </Text>
        <Field label={<Trans>Purchases go to the next bill from day</Trans>}>
          <Input
            inputMode="numeric"
            value={closingDay}
            placeholder={card.closingDay?.toString()}
            onChangeValue={setClosingDay}
          />
        </Field>
        <Field label={<Trans>Bill is due on day</Trans>}>
          <Input
            inputMode="numeric"
            value={dueDay}
            placeholder={card.dueDay?.toString()}
            onChangeValue={setDueDay}
          />
        </Field>
        <Field label={<Trans>Credit limit</Trans>}>
          <Input
            inputMode="decimal"
            value={creditLimit}
            placeholder={
              card.creditLimit == null
                ? undefined
                : format.forEdit(card.creditLimit)
            }
            onChangeValue={setCreditLimit}
          />
        </Field>
        <Button
          type="submit"
          variant="primary"
          isDisabled={saveSettings.isPending}
          style={{ alignSelf: 'flex-end' }}
        >
          <Trans>Save</Trans>
        </Button>
      </View>
    </Form>
  );
}

function Field({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <Text style={styles.smallText}>{label}</Text>
      {children}
    </label>
  );
}
