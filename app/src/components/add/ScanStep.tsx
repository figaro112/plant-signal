import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { t } from '../../i18n';
import { AppError } from '../../lib/errors';
import { isDeviceId, parseSticker, type Unit } from '../../lib/sticker';
import { useSubmit } from '../../lib/useSubmit';
import { useTheme } from '../../theme';
import { AppText, Button, Field, Notice } from '../ui';

/** onUnit asks the server about the unit and moves on, or throws. */
export function ScanStep({ onUnit }: { onUnit: (unit: Unit) => Promise<void> }) {
  const { busy, error, submit, clearError } = useSubmit();
  const [byHand, setByHand] = useState(false);
  const [deviceId, setDeviceId] = useState('PLANT_');
  const [pop, setPop] = useState('');
  // The camera reports the same code many times a second, and the server allows 10 checks a minute.
  // So one code is handled once, until "Scan again".
  const handled = useRef(false);

  const check = (unit: Unit) => submit(null, () => onUnit(unit));

  const enter = () =>
    submit(null, async () => {
      const unit = { deviceId: deviceId.trim().toUpperCase(), pop: pop.trim() };
      if (!isDeviceId(unit.deviceId) || unit.pop.length !== 8) throw new AppError('ble_input');
      await onUnit(unit);
    });

  const toggle = () => {
    clearError();
    handled.current = false;
    setByHand(!byHand);
  };

  return (
    <>
      <AppText variant="title">{t('add.scanTitle')}</AppText>
      <AppText variant="subtitle">{t('add.scanText')}</AppText>
      {byHand ? (
        <>
          <Field label={t('add.deviceId')} value={deviceId} onChangeText={setDeviceId} autoCapitalize="characters" editable={!busy} />
          <Field label={t('add.pop')} value={pop} onChangeText={setPop} maxLength={8} autoComplete="off" editable={!busy} />
          <Notice kind="error" text={error} />
          <Button title={t('common.continue')} busy={busy} onPress={enter} />
        </>
      ) : (
        <>
          <Scanner
            paused={busy || error !== null}
            onUnit={(unit) => {
              if (handled.current) return;
              handled.current = true;
              check(unit);
            }}
          />
          <Notice kind="error" text={error} />
          {error && (
            <Button
              icon="qr"
              title={t('add.scanAgain')}
              onPress={() => {
                handled.current = false;
                clearError();
              }}
            />
          )}
        </>
      )}
      <Button kind="secondary" title={t(byHand ? 'add.useCamera' : 'add.byHand')} onPress={toggle} />
      <AppText variant="subtitle">{t('add.powerFirst')}</AppText>
    </>
  );
}

function Scanner({ paused, onUnit }: { paused: boolean; onUnit: (unit: Unit) => void }) {
  const { colors } = useTheme();
  const focused = useIsFocused();
  const [permission, ask] = useCameraPermissions();
  const [foreign, setForeign] = useState(false);
  const undecided = permission?.status === 'undetermined';

  useEffect(() => {
    if (undecided) ask().catch(console.error);
  }, [undecided, ask]);

  if (permission && !permission.granted && !undecided) {
    return (
      <>
        <Notice kind="warn" text={t('add.cameraNeeded')} />
        <Button title={t('add.allowCamera')} onPress={() => (permission.canAskAgain ? ask() : Linking.openSettings())} />
      </>
    );
  }
  return (
    <View style={[styles.finder, { backgroundColor: colors.track }]}>
      {permission?.granted && focused && (
        <CameraView
          style={StyleSheet.absoluteFill}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={
            paused
              ? undefined
              : ({ data }) => {
                  const unit = parseSticker(data);
                  setForeign(!unit);
                  if (unit) onUnit(unit);
                }
          }
        />
      )}
      <View pointerEvents="none" style={styles.frame} />
      <View style={styles.hint}>
        <AppText style={styles.hintText}>{t(paused ? 'add.checking' : foreign ? 'add.foreignCode' : 'add.hold')}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  finder: { height: 300, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  // On top of the camera picture, so the same in light and dark mode.
  frame: { width: 190, height: 190, borderWidth: 3, borderRadius: 22, borderColor: '#d5efb8' },
  hint: { position: 'absolute', bottom: 12, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: '#000000a0' },
  hintText: { color: '#ffffff', fontSize: 13 },
});
