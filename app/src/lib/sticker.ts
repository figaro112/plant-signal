/** A base unit as its QR sticker describes it. */
export type Unit = { deviceId: string; pop: string };

export const isDeviceId = (text: string) => /^PLANT_[0-9A-F]{6}$/.test(text);

/** Reads {"ver":"v1","name":"PLANT_4D43F0","pop":"…","transport":"ble"}. null = not a PlantSignal sticker. */
export function parseSticker(text: string): Unit | null {
  try {
    const { name, pop } = JSON.parse(text);
    return typeof name === 'string' && isDeviceId(name) && typeof pop === 'string' && pop !== '' ? { deviceId: name, pop } : null;
  } catch {
    return null;
  }
}
