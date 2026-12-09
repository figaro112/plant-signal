import { Alert } from 'react-native';

import { t } from '../i18n';
import { api } from './api';
import { messageFor } from './errors';
import type { Pot } from './pot';

/** Asks first. onRemoved runs after the server has deleted the pot. */
export function confirmRemovePot(pot: Pot, onRemoved: () => void) {
  const remove = async () => {
    try {
      await api('DELETE', `/pots/${pot.id}`);
      onRemoved();
    } catch (e) {
      Alert.alert(t('remove.failed'), messageFor(e));
    }
  };
  const text = t('remove.text', { name: pot.name, unit: pot.device.id });
  Alert.alert(t('remove.title', { name: pot.name }), pot.device.online ? text : `${t('remove.offline')}\n\n${text}`, [
    { text: t('remove.keep'), style: 'cancel' },
    { text: t('remove.confirm'), style: 'destructive', onPress: remove },
  ]);
}
