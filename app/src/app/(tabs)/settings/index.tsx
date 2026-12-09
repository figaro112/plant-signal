import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch } from 'react-native';

import { Group, Row, TrashButton } from '../../../components/Group';
import { Segments } from '../../../components/inputs';
import { Chip } from '../../../components/pot';
import { AppText, Screen } from '../../../components/ui';
import { t } from '../../../i18n';
import { appearances, saveAppearance, savedAppearance, type AppearanceChoice } from '../../../lib/appearance';
import { usePots } from '../../../lib/pots';
import { confirmRemovePot } from '../../../lib/removePot';
import { useSession } from '../../../lib/session';
import { useTheme } from '../../../theme';

const notifications = ['tank', 'dry', 'offline', 'share', 'watered'] as const;

export default function Settings() {
  const { colors } = useTheme();
  const { user } = useSession();
  const { pots, refresh } = usePots();
  const [appearance, setAppearance] = useState(savedAppearance);

  const changeAppearance = (choice: AppearanceChoice) => {
    setAppearance(choice);
    saveAppearance(choice);
  };

  return (
    <Screen>
      <AppText variant="title">{t('tab.settings')}</AppText>
      <Group>
        <Row icon="user" title={user?.username ?? ''} note={user?.email} onPress={() => router.push('/settings/user')} />
      </Group>

      <AppText variant="label">{t('settings.appearance')}</AppText>
      <Segments options={appearances.map((key) => ({ key, label: t(`appearance.${key}`) }))} value={appearance} onChange={changeAppearance} />

      <Group title={t('settings.notify')}>
        {notifications.map((key) => (
          <Row key={key} title={t(`notify.${key}`)} note={t(`notify.${key}Note`)}>
            {/* Needs push notifications: "Not implemented yet" in docs/APP_PLAN.en.md */}
            <Switch
              accessibilityLabel={t(`notify.${key}`)}
              value={false}
              onValueChange={() => Alert.alert(t('settings.notify'), t('common.notImplemented'))}
              trackColor={{ false: colors.disabled }}
              thumbColor={colors.onDisabled}
            />
          </Row>
        ))}
      </Group>

      {pots && pots.length > 0 && (
        <Group title={t('settings.units')}>
          {pots.map((pot) => (
            <Row key={pot.id} title={pot.device.id} note={pot.role === 'owner' ? pot.name : `${pot.name} · ${t('pot.shared')}`}>
              <Chip round text={t(pot.device.online ? 'pot.online' : 'pot.offline')} tone={pot.device.online ? 'good' : 'off'} />
              {pot.role === 'owner' && (
                <TrashButton label={t('remove.title', { name: pot.name })} onPress={() => confirmRemovePot(pot, refresh)} />
              )}
            </Row>
          ))}
        </Group>
      )}
    </Screen>
  );
}
