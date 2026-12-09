import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert } from 'react-native';

import { Choices } from '../../../../components/add/parts';
import { Group, Row, TrashButton } from '../../../../components/Group';
import { Chip } from '../../../../components/pot';
import { AppText, Button, Field, Notice, Screen } from '../../../../components/ui';
import { t } from '../../../../i18n';
import { api } from '../../../../lib/api';
import { messageFor } from '../../../../lib/errors';
import type { Pot } from '../../../../lib/pot';
import { usePotData, usePots } from '../../../../lib/pots';
import { confirmRemovePot } from '../../../../lib/removePot';
import { OTHER, speciesOptions } from '../../../../lib/species';
import { useSubmit } from '../../../../lib/useSubmit';
import { useTheme } from '../../../../theme';

type Member = { id: string; username: string; email: string; role: Pot['role'] };

/** Opened only by the owner; the server checks it too. */
export default function PotSettings() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { pots, refresh } = usePots();
  const pot = pots?.find((p) => p.id === id);
  if (!pot) {
    return (
      <Screen back>{pots ? <Notice kind="warn" text={t('pot.removed')} /> : <ActivityIndicator color={colors.primary} />}</Screen>
    );
  }

  const onRemoved = async () => {
    await refresh();
    router.dismissTo('/');
  };
  const { device } = pot;
  return (
    <Screen back={pot.name}>
      <AppText variant="title">{t('potSettings.title')}</AppText>
      <Plant pot={pot} />
      <People pot={pot} />
      <Group title={t('potSettings.unit')}>
        <Row title={device.id} note={device.firmware ? t('potSettings.firmware', { version: device.firmware }) : undefined}>
          <Chip round text={t(device.online ? 'pot.online' : 'pot.offline')} tone={device.online ? 'good' : 'off'} />
        </Row>
        <Row title={t('potSettings.wifi')} note={t('potSettings.wifiNote')} onPress={() => router.push('/add')} />
      </Group>
      <Button kind="danger" title={t('remove.confirm')} onPress={() => confirmRemovePot(pot, onRemoved)} />
    </Screen>
  );
}

function Plant({ pot }: { pot: Pot }) {
  const { refresh } = usePots();
  const { busy, error, submit } = useSubmit();
  const known = speciesOptions.some((option) => option.key === pot.species);
  const [name, setName] = useState(pot.name);
  const [species, setSpecies] = useState(known ? pot.species : OTHER);
  const [location, setLocation] = useState(pot.location);
  const [saved, setSaved] = useState(false);

  const save = () => {
    setSaved(false);
    return submit(name.trim() ? null : t('add.nameMissing'), async () => {
      await api('PUT', `/pots/${pot.id}`, {
        name: name.trim(),
        location: location.trim(),
        // A species the app doesn't know stays as it is while "Other" is selected.
        ...(species !== OTHER ? { species } : known && { species: '' }),
      });
      await refresh();
      setSaved(true);
    });
  };

  return (
    <>
      <Field label={t('add.name')} value={name} onChangeText={setName} maxLength={60} autoCapitalize="sentences" />
      <Field label={t('add.location')} value={location} onChangeText={setLocation} maxLength={100} autoCapitalize="sentences" />
      <AppText variant="label">{t('add.species')}</AppText>
      <Choices options={speciesOptions} value={species} onChange={setSpecies} />
      <AppText variant="subtitle">{t('potSettings.speciesNote')}</AppText>
      <Notice kind="error" text={error} />
      {saved && <Notice text={t('potSettings.saved')} />}
      <Button icon="check" title={t('potSettings.save')} busy={busy} onPress={save} />
    </>
  );
}

function People({ pot }: { pot: Pot }) {
  const { refresh } = usePots();
  const members = usePotData<Member[]>(`/pots/${pot.id}/members`);

  const remove = async (member: Member) => {
    try {
      await api('DELETE', `/pots/${pot.id}/members/${member.id}`);
    } catch (e) {
      Alert.alert(t('people.failed'), messageFor(e));
    }
    refresh();
  };
  const ask = (member: Member) =>
    Alert.alert(t('people.title', { user: member.username }), t('people.text', { name: pot.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('people.confirm'), style: 'destructive', onPress: () => remove(member) },
    ]);

  const shared = members?.filter((member) => member.role === 'shared') ?? [];
  return (
    <Group title={t('people.label')}>
      <Row icon="user" title={t('people.you')} note={t('people.owner')} />
      {shared.map((member) => (
        <Row key={member.id} icon="user" title={member.username} note={`${member.email} · ${t('people.can')}`}>
          <TrashButton label={t('people.title', { user: member.username })} onPress={() => ask(member)} />
        </Row>
      ))}
      {members && shared.length === 0 && <Row title={t('people.none')} note={t('people.how')} />}
    </Group>
  );
}
