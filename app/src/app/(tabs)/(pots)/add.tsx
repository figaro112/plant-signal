import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, BackHandler, Image, StyleSheet, View } from 'react-native';

import { OwnedStep } from '../../../components/add/OwnedStep';
import { Choices, UnitCard } from '../../../components/add/parts';
import { ScanStep } from '../../../components/add/ScanStep';
import { WifiStep } from '../../../components/add/WifiStep';
import { plantPicture } from '../../../components/pot';
import { AppText, Button, Field, Notice, Screen } from '../../../components/ui';
import { t } from '../../../i18n';
import { api } from '../../../lib/api';
import { AppError } from '../../../lib/errors';
import { modes, type Mode, type Pot } from '../../../lib/pot';
import { usePots } from '../../../lib/pots';
import { OTHER, speciesOptions, speciesName } from '../../../lib/species';
import type { Unit } from '../../../lib/sticker';
import { useSubmit } from '../../../lib/useSubmit';
import { useTheme } from '../../../theme';

type Step = 'scan' | 'wifi' | 'plant' | 'mode' | 'owned' | 'yours';
type Check = { status: 'yours'; potId: string } | { status: 'owned' } | { status: 'free'; ready: boolean };

const progress: Partial<Record<Step, number>> = { scan: 1, wifi: 2, plant: 3, mode: 4 };

const openPot = (id: string) => router.replace({ pathname: '/pot/[id]', params: { id } });
const checkUnit = (unit: Unit) => api<Check>('POST', '/devices/check', unit);

export default function AddPot() {
  const { pots, refresh } = usePots();
  const { busy, error, submit, clearError } = useSubmit();
  const [step, setStep] = useState<Step>('scan');
  const [unit, setUnit] = useState<Unit>({ deviceId: '', pop: '' });
  const [ownPot, setOwnPot] = useState<string | null>(null);
  const [wifiNotice, setWifiNotice] = useState<string | null>(null);
  const [species, setSpecies] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  // Moisture is only an estimate until the sensor is calibrated, so nothing waters on its own by default.
  const [mode, setMode] = useState<Mode>('manual');

  const back = useCallback(() => {
    if (busy) return true; // the pot is being added
    if (step === 'scan') return false;
    clearError();
    setStep(step === 'mode' ? 'plant' : step === 'wifi' && ownPot ? 'yours' : 'scan');
    return true;
  }, [busy, step, ownPot, clearError]);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', back);
      return () => subscription.remove();
    }, [back]),
  );

  const onUnit = async (scanned: Unit) => {
    const check = await checkUnit(scanned);
    setUnit(scanned);
    setWifiNotice(null);
    setOwnPot(check.status === 'yours' ? check.potId : null);
    setStep(check.status !== 'free' ? check.status : check.ready ? 'plant' : 'wifi');
  };

  const isReady = async () => {
    if (ownPot) return (await api<Pot>('GET', `/pots/${ownPot}`)).device.online;
    const check = await checkUnit(unit);
    if (check.status !== 'free') throw new AppError('already_owned', '', 409);
    return check.ready;
  };

  // The owner can start Bluetooth setup from here while the unit is online. Others hold BOOT.
  const changeWifi = () => {
    const pot = pots?.find((p) => p.id === ownPot);
    if (!pot?.device.online || pot.role !== 'owner') return setStep('wifi');
    const restart = () =>
      submit(null, async () => {
        await api('POST', `/pots/${pot.id}/reset-wifi`);
        setWifiNotice(t('add.wifiRestarting'));
        setStep('wifi');
      });
    Alert.alert(t('add.changeWifi'), t('add.wifiRestart'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('add.wifiAlready'), onPress: () => setStep('wifi') },
      { text: t('add.wifiStart'), onPress: restart },
    ]);
  };

  const onWifiDone = () => {
    if (ownPot) openPot(ownPot);
    else setStep(name ? 'mode' : 'plant');
  };

  const chooseSpecies = (next: string) => {
    // Suggests a name, but never replaces one the user typed.
    if (name === '' || (species && name === speciesName(species))) setName(next === OTHER ? '' : speciesName(next));
    setSpecies(next);
  };

  const toMode = () => submit(name.trim() ? null : t('add.nameMissing'), async () => setStep('mode'));

  const claim = () =>
    submit(null, async () => {
      try {
        const pot = await api<Pot>('POST', '/devices/claim', {
          ...unit,
          name: name.trim(),
          species: species === null || species === OTHER ? '' : species,
          location: location.trim(),
          mode,
        });
        await refresh();
        openPot(pot.id);
      } catch (e) {
        if (!(e instanceof AppError && e.code === 'device_offline')) throw e;
        setWifiNotice(t('add.wentOffline'));
        setStep('wifi');
      }
    });

  return (
    <Screen key={step} back={step === 'scan' ? t('pots.title') : true} onBack={back} action={<Progress value={progress[step]} />}>
      {step === 'scan' && <ScanStep onUnit={onUnit} />}
      {step === 'wifi' && <WifiStep unit={unit} notice={wifiNotice} canSkip={!ownPot} isReady={isReady} onDone={onWifiDone} />}
      {step === 'owned' && <OwnedStep unit={unit} />}

      {step === 'yours' && ownPot && (
        <>
          <AppText variant="title">{t('add.yoursTitle')}</AppText>
          <AppText variant="subtitle">{t('add.yoursText')}</AppText>
          <UnitCard icon="check" unit={unit} text={t('add.yoursCard')} />
          <Button icon="pot" title={t('add.openPot')} onPress={() => openPot(ownPot)} />
          <Button kind="secondary" icon="wifi" title={t('add.changeWifi')} disabled={busy} onPress={changeWifi} />
          <Notice kind="error" text={error} />
        </>
      )}

      {step === 'plant' && (
        <>
          <AppText variant="title">{t('add.plantTitle')}</AppText>
          <AppText variant="subtitle">{t('add.plantText')}</AppText>
          <Image source={plantPicture(species ?? '').full} style={styles.picture} />
          <AppText variant="label">{t('add.species')}</AppText>
          <Choices options={speciesOptions} value={species} onChange={chooseSpecies} />
          <Field label={t('add.name')} value={name} onChangeText={setName} maxLength={60} autoCapitalize="sentences" />
          <Field
            label={t('add.location')}
            placeholder={t('add.locationExample')}
            value={location}
            onChangeText={setLocation}
            maxLength={100}
            autoCapitalize="sentences"
          />
          <Notice kind="error" text={error} />
          <Button title={t('common.continue')} onPress={toMode} />
        </>
      )}

      {step === 'mode' && (
        <>
          <AppText variant="title">{t('add.modeTitle')}</AppText>
          <AppText variant="subtitle">{t('add.modeText')}</AppText>
          <Choices
            options={modes.map((key) => ({ key, icon: key, title: t(`mode.${key}`), note: t(`modeInfo.${key}`) }))}
            value={mode}
            onChange={setMode}
          />
          {mode !== 'manual' && <Notice kind="warn" text={t('add.estimateWarning')} />}
          <Notice kind="error" text={error} />
          <Button icon="check" title={t('add.finish')} busy={busy} onPress={claim} />
        </>
      )}
    </Screen>
  );
}

function Progress({ value }: { value?: number }) {
  const { colors } = useTheme();
  if (!value) return null;
  return (
    <View accessible accessibilityLabel={t('add.progress', { n: String(value) })} style={styles.progress}>
      {[1, 2, 3, 4].map((i) => (
        <View key={i} style={[styles.bar, { backgroundColor: i <= value ? colors.primary : colors.track }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  picture: { width: '100%', height: 104, borderRadius: 20 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  bar: { width: 18, height: 4, borderRadius: 2 },
});
