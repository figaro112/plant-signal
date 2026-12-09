import type { IconName } from '../components/Icon';
import { lookup, t } from '../i18n';

/** One item of GET /pots/:id/events. */
export type PotEvent = {
  id: string;
  ts: string;
  type: string;
  cause: string | null;
  ml: number | null;
  reason: string | null;
  payload: { cmd?: string; stop?: string };
};

/** Why the base unit blocked, skipped or stopped a watering. */
export const reasonText = (reason: string | null) => lookup(`reason.${reason}`) ?? reason ?? t('reason.unknown');

const looks: Record<string, { icon: IconName; warn: boolean }> = {
  watered: { icon: 'drop', warn: false },
  skipped: { icon: 'schedule', warn: false },
  blocked: { icon: 'drop', warn: true },
  dry: { icon: 'drop', warn: true },
  tank_low: { icon: 'alert', warn: true },
  tank_refilled: { icon: 'check', warn: false },
  sensor_fault: { icon: 'alert', warn: true },
  sensor_ok: { icon: 'check', warn: false },
  wifi_reset: { icon: 'wifi', warn: false },
};

export function describeEvent({ type, cause, ml, reason }: Pick<PotEvent, 'type' | 'cause' | 'ml' | 'reason'>) {
  const title = lookup(`event.${type}`) ?? type;
  return {
    ...(looks[type] ?? { icon: 'clock', warn: false }),
    title: type === 'watered' && ml !== null ? `${title} · ${t('unit.ml', { n: String(ml) })}` : title,
    detail: [cause && (lookup(`cause.${cause}`) ?? cause), reason !== null && type !== 'boot' && reasonText(reason)].filter(Boolean).join(' · '),
  };
}
