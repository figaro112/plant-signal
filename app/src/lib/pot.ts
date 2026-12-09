import { t, type TextKey } from '../i18n';
import { dayName, timeOf, timeUntil } from './time';

// One pot as GET /pots returns it.
export const modes = ['auto', 'schedule', 'manual'] as const;
export type Mode = (typeof modes)[number];
export type Range = { min: number; max: number };

export type Settings = {
  mode: Mode;
  auto: { waterBelow: number; doseMl: number; maxPerDay: number };
  /** days: 1 = Monday. skipIfAbove: -1 = never skip */
  schedule: { days: number[]; time: string; doseMl: number; skipIfAbove: number };
  /** -1 = no reminder */
  manual: { remindBelow: number };
};

export type NextWatering =
  | { type: 'manual' }
  | { type: 'paused' | 'unknown'; reason: string }
  | { type: 'schedule'; date: string; time: string }
  | { type: 'estimate'; at: string };

export type Watering = { ts: string; ml: number | null; cause: string | null };

export type Pot = {
  id: string;
  name: string;
  species: string;
  location: string;
  role: 'owner' | 'shared';
  goodRange: Range;
  device: { id: string; online: boolean; lastSeen: string | null; firmware: string | null };
  reading: { ts: string; raw: number | null; moisture: number | null; tankOk: boolean | null; rssi: number | null } | null;
  config: Settings & { status: 'pending' | 'confirmed' | 'rejected'; error: string | null; confirmedAt: string | null };
  lastWatering: Watering | null;
  nextWatering: NextWatering;
  /** Recent trend, negative while drying. null = not enough data */
  moisturePerHour: number | null;
  waterWeekMl: number;
  openAlerts: number;
};

// GET /pots/:id adds the last 2 days.
export type History = { moisture: { ts: string; moisture: number }[]; waterings: Watering[] };

export type Level = 'good' | 'dry' | 'wet';

export function moistureLevel(value: number, { min, max }: Range): Level {
  return value < min ? 'dry' : value > max ? 'wet' : 'good';
}

export function moistureWord(value: number, { min, max }: Range): string {
  if (value < min - 10) return t('moisture.veryDry');
  if (value < min) return t('moisture.dry');
  if (value <= max) return t('moisture.good');
  return t(value <= max + 12 ? 'moisture.moist' : 'moisture.wet');
}

export type Status = { text: string; tone: 'good' | 'warn' | 'off'; needsAttention: boolean };

/** The most important thing to know about a pot. */
export function potStatus({ reading, device, config, goodRange }: Pot): Status {
  const status = (key: TextKey, tone: Status['tone'], needsAttention = true) => ({ text: t(key), tone, needsAttention });
  if (reading?.tankOk === false) return status('status.refill', 'warn');
  if (!device.online) return status('status.offline', 'off');
  if (!reading) return status('status.waiting', 'off', false);
  if (reading.moisture === null) return status('status.noMoisture', 'warn');
  if (config.mode === 'manual' && reading.moisture < goodRange.min) return status('status.dry', 'warn');
  return status('status.good', 'good', false);
}

export function nextWateringText(next: NextWatering): string {
  switch (next.type) {
    case 'manual':
      return t('next.manual');
    case 'paused':
      return t('next.paused');
    case 'schedule':
      return `${dayName(new Date(`${next.date}T00:00`))}, ${next.time}`;
    case 'estimate':
      return timeUntil(next.at);
    default:
      return t(next.reason === 'not_enough_data' ? 'next.learning' : 'next.unknown');
  }
}

export function lastWateringParts({ lastWatering: last }: Pot) {
  if (!last) return { when: t('last.never'), amount: '' };
  return {
    when: `${dayName(new Date(last.ts))}, ${timeOf(new Date(last.ts))}`,
    amount: last.ml === null ? '' : t('unit.ml', { n: String(last.ml) }),
  };
}

export function lastWateringText(pot: Pot): string {
  const { when, amount } = lastWateringParts(pot);
  return amount ? `${when} · ${amount}` : when;
}
