import {
  ESPBluetoothState,
  ESPDevice,
  ESPProvisionManager,
  ESPSecurity,
  ESPTransport,
} from '@orbital-systems/react-native-esp-idf-provisioning';
import { PermissionsAndroid, Platform } from 'react-native';

import { AppError } from './errors';

export type Network = { ssid: string; rssi: number; open: boolean };

const detail = (error: unknown) => {
  const { code, message } = error as { code?: string; message?: string };
  return [code, message ?? String(error)].filter(Boolean).join(': ');
};

/** Asks for the Bluetooth permission and checks that Bluetooth is on. */
export async function prepareBluetooth() {
  if (Platform.OS === 'android') {
    const { BLUETOOTH_SCAN, BLUETOOTH_CONNECT, ACCESS_FINE_LOCATION } = PermissionsAndroid.PERMISSIONS;
    // Before Android 12, Bluetooth scanning needs the location permission.
    const needed = Number(Platform.Version) >= 31 ? [BLUETOOTH_SCAN, BLUETOOTH_CONNECT] : [ACCESS_FINE_LOCATION];
    const answers = Object.values(await PermissionsAndroid.requestMultiple(needed));
    if (answers.some((answer) => answer !== PermissionsAndroid.RESULTS.GRANTED)) throw new AppError('ble_permission');
  }
  const state = await ESPProvisionManager.getBluetoothState();
  if (state === ESPBluetoothState.poweredOff) throw new AppError('ble_off');
}

/** Finds the base unit by its exact name and connects. The pairing code is only checked by `scanNetworks`. */
export async function connectDevice(deviceId: string, pop: string): Promise<ESPDevice> {
  // The firmware uses NETWORK_PROV_SECURITY_1.
  const device = new ESPDevice({ name: deviceId, transport: ESPTransport.ble, security: ESPSecurity.secure });
  try {
    await device.connect(pop);
    return device;
  } catch (error) {
    throw new AppError('ble_connect', detail(error));
  }
}

/** Networks the base unit can see, strongest first, each name once. */
export async function scanNetworks(device: ESPDevice): Promise<Network[]> {
  try {
    const found = await device.scanWifiList();
    const sorted = found.filter((n) => n.ssid).sort((a, b) => b.rssi - a.rssi);
    return sorted
      .filter((n, i) => sorted.findIndex((other) => other.ssid === n.ssid) === i)
      .map(({ ssid, rssi, auth }) => ({ ssid, rssi, open: auth === 0 }));
  } catch (error) {
    throw new AppError('ble_scan', detail(error));
  }
}

/** Sends the Wi-Fi details and waits until the base unit has joined. After a failure it restarts into setup. */
export async function sendWifi(device: ESPDevice, ssid: string, password: string) {
  try {
    await device.provision(ssid, password);
  } catch (error) {
    const text = detail(error);
    if (text.includes('AUTH_FAILED')) throw new AppError('ble_wifi_password', text);
    if (text.includes('NETWORK_NOT_FOUND')) throw new AppError('ble_wifi_not_found', text);
    throw new AppError('ble_unconfirmed', text);
  }
}
