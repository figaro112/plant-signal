import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { t } from '../../i18n';
import { api } from '../../lib/api';
import { messageFor } from '../../lib/errors';
import { usePots } from '../../lib/pots';
import type { Unit } from '../../lib/sticker';
import { dayName } from '../../lib/time';
import { useSubmit } from '../../lib/useSubmit';
import { useTheme } from '../../theme';
import { AppText, Button, Field, Notice } from '../ui';
import { UnitCard } from './parts';

type Request = { id: string; deviceId: string; status: string; expiresAt: string };

/** The unit belongs to somebody else: ask them to share it. */
export function OwnedStep({ unit }: { unit: Unit }) {
  const { colors } = useTheme();
  const { pots, updatedAt } = usePots();
  const { busy, error, submit } = useSubmit();
  const [message, setMessage] = useState('');
  const [request, setRequest] = useState<Request | undefined>();
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  // Loaded again after every refresh, so the owner's answer shows up by itself.
  useEffect(() => {
    let current = true;
    api<Request[]>('GET', '/share-requests')
      .then((all) => {
        if (!current) return;
        setRequest(all.find((r) => r.deviceId === unit.deviceId));
        setLoadError(null);
        setLoaded(true);
      })
      .catch((e) => current && setLoadError(messageFor(e)));
    return () => {
      current = false;
    };
  }, [unit.deviceId, updatedAt]);

  const approved = pots?.find((pot) => pot.device.id === unit.deviceId)?.id;
  useEffect(() => {
    if (approved) router.replace({ pathname: '/pot/[id]', params: { id: approved } });
  }, [approved]);

  if (!loaded) return loadError ? <Notice kind="error" text={loadError} /> : <ActivityIndicator color={colors.primary} />;

  if (request?.status === 'pending') {
    const cancel = () =>
      submit(null, async () => {
        await api('DELETE', `/share-requests/${request.id}`);
        setRequest(undefined);
      });
    return (
      <>
        <AppText variant="title">{t('owned.sentTitle')}</AppText>
        <AppText variant="subtitle">{t('owned.sentText')}</AppText>
        <UnitCard icon="clock" unit={unit} text={t('owned.expires', { day: dayName(new Date(request.expiresAt)) })} />
        <Notice kind="error" text={error} />
        <Button icon="pot" title={t('owned.toPots')} onPress={() => router.back()} />
        <Button kind="secondary" title={t('owned.cancelRequest')} disabled={busy} onPress={cancel} />
      </>
    );
  }

  const send = () =>
    submit(null, async () => {
      const sent = await api<Omit<Request, 'deviceId'>>('POST', `/devices/${unit.deviceId}/share-requests`, {
        pop: unit.pop,
        message: message.trim(),
      });
      setRequest({ ...sent, deviceId: unit.deviceId });
    });
  return (
    <>
      <AppText variant="title">{t('owned.title')}</AppText>
      <AppText variant="subtitle">{t('owned.text')}</AppText>
      <UnitCard icon="lock" unit={unit} text={t('owned.hidden')} />
      {request?.status === 'declined' && <Notice kind="warn" text={t('owned.declined')} />}
      <AppText>{t('owned.ifApproved')}</AppText>
      <Field
        label={t('owned.message')}
        placeholder={t('owned.messageExample')}
        value={message}
        onChangeText={setMessage}
        maxLength={300}
        autoCapitalize="sentences"
        editable={!busy}
      />
      <Notice kind="error" text={error} />
      <Button icon="user" title={t('owned.send')} busy={busy} onPress={send} />
      <Button kind="secondary" title={t('common.cancel')} onPress={() => router.back()} />
      <AppText variant="subtitle">{t('owned.privacy')}</AppText>
    </>
  );
}
