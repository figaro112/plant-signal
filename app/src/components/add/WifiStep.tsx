import type { ESPDevice } from '@orbital-systems/react-native-esp-idf-provisioning';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { t } from '../../i18n';
import { AppError } from '../../lib/errors';
import { connectDevice, prepareBluetooth, scanNetworks, sendWifi, type Network } from '../../lib/provisioning';
import type { Unit } from '../../lib/sticker';
import { useSubmit } from '../../lib/useSubmit';
import { useTheme } from '../../theme';
import { Icon } from '../Icon';
import { AppText, Button, Field, Notice } from '../ui';
import { UnitCard } from './parts';

const FIRST_CHECK_MS = 4_000;
const CHECK_MS = 10_000; // the server allows 10 checks a minute
const CHECKS = 12;
const CHECKS_UNCONFIRMED = 2;

const strength = (rssi: number) => t(rssi > -60 ? 'wifi.strong' : rssi > -75 ? 'wifi.medium' : 'wifi.weak');

type Props = {
  unit: Unit;
  /** Why this step is shown, if it isn't obvious */
  notice: string | null;
  /** Offer to go on without Bluetooth, for a unit that has connected by itself */
  canSkip: boolean;
  /** Asks the server whether the unit has connected to it */
  isReady: () => Promise<boolean>;
  onDone: () => void;
};

/** Sends Wi-Fi details over Bluetooth, then waits until the base unit reaches the server. */
export function WifiStep({ unit, notice, canSkip, isReady, onDone }: Props) {
  const { colors } = useTheme();
  const { busy, error, submit } = useSubmit();
  const device = useRef<ESPDevice | null>(null);
  const left = useRef(false);
  const stopped = useRef(false);
  const wake = useRef<(() => void) | null>(null);
  const [networks, setNetworks] = useState<Network[] | null>(null);
  const [ssid, setSsid] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [sent, setSent] = useState(false);
  const [confirmed, setConfirmed] = useState(true);
  const selected = networks?.find((network) => network.ssid === ssid);

  const disconnect = useCallback(() => {
    device.current?.disconnect();
    device.current = null;
  }, []);

  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
      wake.current?.();
      disconnect();
    };
  }, [disconnect]);

  const connect = () =>
    submit(null, async () => {
      disconnect();
      setNetworks(null);
      await prepareBluetooth();
      const connected = await connectDevice(unit.deviceId, unit.pop);
      device.current = connected;
      if (left.current) return disconnect(); // the step was closed meanwhile
      setNetworks(await scanNetworks(connected));
    });

  // stopWaiting ends the pause early.
  const pause = (ms: number) =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, ms);
      wake.current = () => {
        clearTimeout(timer);
        resolve();
      };
    });

  async function waitForServer(checks = CHECKS, problem = 'unit_not_online') {
    stopped.current = false;
    for (let i = 0; i < checks; i++) {
      await pause(i === 0 ? FIRST_CHECK_MS : CHECK_MS);
      if (left.current || stopped.current) return;
      // A failed check is not the end: the phone may be changing networks too.
      const ready = await isReady().catch((e) => {
        if (e instanceof AppError && e.status !== 0 && e.status !== 429) throw e;
        return false;
      });
      if (left.current || stopped.current) return;
      if (ready) return onDone();
    }
    throw new AppError(problem);
  }

  const send = () =>
    submit(null, async () => {
      const connected = device.current;
      if (!connected || !selected) return;
      let joined = true;
      try {
        await sendWifi(connected, selected.ssid, selected.open ? '' : password);
      } catch (e) {
        // After a wrong password the unit often restarts before it can tell the app. Ask the server briefly,
        // in case it has joined after all.
        if (!(e instanceof AppError && e.code === 'ble_unconfirmed')) throw e;
        joined = false;
      } finally {
        // The base unit closes Bluetooth after a success and restarts after a failure.
        disconnect();
        setNetworks(null);
      }
      setConfirmed(joined);
      setSent(true);
      if (joined) return waitForServer();
      try {
        await waitForServer(CHECKS_UNCONFIRMED, 'ble_unconfirmed');
      } catch (e) {
        setSent(false); // back to "Find the base unit", with the error
        throw e;
      }
    });

  const checkOnce = () =>
    submit(null, async () => {
      const ready = await isReady();
      if (left.current) return;
      if (!ready) throw new AppError('unit_not_online');
      onDone();
    });

  const stopWaiting = () => {
    stopped.current = true;
    wake.current?.();
    setSent(false);
  };

  return (
    <>
      <AppText variant="title">{t('wifi.title')}</AppText>
      <AppText variant="subtitle">{t('wifi.text')}</AppText>
      <Notice kind="warn" text={notice} />
      <UnitCard icon="bluetooth" unit={unit} text={t(sent ? 'wifi.detailsSent' : networks ? 'wifi.paired' : busy ? 'wifi.searching' : 'wifi.ready')} />

      {sent ? (
        <>
          {busy && <Notice kind={confirmed ? undefined : 'warn'} text={t(confirmed ? 'wifi.waiting' : 'wifi.unconfirmed')} />}
          <Notice kind="error" text={error} />
          {!busy && <Button title={t('wifi.waitAgain')} onPress={() => submit(null, () => waitForServer())} />}
          <Button kind="secondary" icon="bluetooth" title={t('wifi.again')} onPress={stopWaiting} />
        </>
      ) : networks ? (
        <>
          <AppText variant="label">{t('wifi.networks')}</AppText>
          {networks.length === 0 ? (
            <>
              <Notice kind="warn" text={t('wifi.none')} />
              <Button title={t('wifi.connect')} busy={busy} onPress={connect} />
            </>
          ) : (
            <View style={[styles.list, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {networks.map((network) => (
                <Pressable
                  key={network.ssid}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: network === selected }}
                  disabled={busy}
                  onPress={() => setSsid(network.ssid)}
                  style={[styles.network, { borderColor: colors.divider }]}>
                  <Icon name="wifi" size={18} color={colors.link} />
                  <AppText style={styles.ssid}>{network.ssid}</AppText>
                  <AppText variant="subtitle">{strength(network.rssi)}</AppText>
                  <View style={styles.check}>{network === selected && <Icon name="check" size={18} color={colors.link} />}</View>
                </Pressable>
              ))}
            </View>
          )}
          {selected && !selected.open && (
            <Field
              label={t('wifi.password')}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="off"
              editable={!busy}
            />
          )}
          <Notice kind="error" text={error} />
          <Button
            icon="wifi"
            title={t('wifi.send')}
            onPress={send}
            busy={busy}
            disabled={!selected || (!selected.open && password.length < 8)}
          />
          <AppText variant="subtitle">{t('wifi.only24')}</AppText>
        </>
      ) : (
        <>
          <Notice kind="error" text={error} />
          <Button icon="bluetooth" title={t('wifi.connect')} busy={busy} onPress={connect} />
          {canSkip && <Button kind="secondary" title={t('wifi.checkAgain')} disabled={busy} onPress={checkOnce} />}
          <AppText variant="subtitle">{t('wifi.setupHint')}</AppText>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  list: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 13 },
  network: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  ssid: { flex: 1 },
  check: { width: 18 },
});
