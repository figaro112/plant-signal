import { useEffect, useState } from 'react';

import { t } from '../i18n';
import { api } from './api';
import { AppError, messageFor } from './errors';
import { reasonText, type PotEvent } from './events';
import type { NextWatering, Pot, Settings } from './pot';
import { usePots } from './pots';

// ---------- unsaved settings ----------

/** Only the changed sections, like the body of PUT /pots/:id/config. */
export type Draft = Partial<Settings>;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function isDirty(pot: Pot, draft: Draft) {
  return (Object.keys(draft) as (keyof Settings)[]).some((key) => !same(draft[key], pot.config[key]));
}

/** What the server would answer as nextWatering after these settings are applied (see nextWatering() in pots.js). */
export function previewNext(pot: Pot, settings: Settings): NextWatering {
  if (settings.mode === 'manual') return { type: 'manual' };
  if (pot.reading?.tankOk === false) return { type: 'paused', reason: 'tank_low' };
  if (!pot.device.online) return { type: 'unknown', reason: 'offline' };
  if (settings.mode === 'schedule') return nextSchedule(settings.schedule);

  const moisture = pot.reading?.moisture ?? null;
  if (moisture === null) return { type: 'unknown', reason: 'no_reading' };
  const above = moisture - settings.auto.waterBelow;
  if (above < 0) return { type: 'estimate', at: new Date().toISOString() };
  const trend = pot.moisturePerHour ?? 0;
  const hours = trend < 0 ? above / -trend : Infinity;
  if (hours > 30 * 24) return { type: 'unknown', reason: 'not_enough_data' };
  return { type: 'estimate', at: new Date(Date.now() + hours * 3_600_000).toISOString() };
}

function nextSchedule({ days, time }: Settings['schedule']): NextWatering {
  const two = (n: number) => String(n).padStart(2, '0');
  const now = new Date();
  const clock = `${two(now.getHours())}:${two(now.getMinutes())}`;
  for (let i = 0; i <= 7; i++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    if (days.includes(day.getDay() || 7) && (i > 0 || time > clock)) {
      return { type: 'schedule', date: `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`, time };
    }
  }
  return { type: 'unknown', reason: 'no_days' };
}

// ---------- Water now ----------

// The server lets a command expire after 2 minutes; the pump then runs for up to a minute.
const ANSWER_MS = 3 * 60_000;

type Sent = { id: string; until: number };

// Outside the component: leaving the pot and coming back must not unlock the button while the base
// unit may still act on the first command.
const waiting = new Map<string, Sent>();

export type WaterResult = { ok: boolean; text: string };

/** Sends Water now and waits until the base unit reports what it did. */
export function useWaterNow(potId: string) {
  const { updatedAt, refresh } = usePots();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<Sent | null>(() => waiting.get(potId) ?? null);
  const [result, setResult] = useState<WaterResult | null>(null);

  async function water(ml: number) {
    setSending(true);
    setResult(null);
    try {
      const { commandId } = await api<{ commandId: string }>('POST', `/pots/${potId}/water`, { ml });
      const command = { id: commandId, until: Date.now() + ANSWER_MS };
      waiting.set(potId, command);
      setSent(command);
    } catch (e) {
      // After a lost connection the command may still have arrived.
      const unsure = e instanceof AppError && e.code === 'network';
      setResult({ ok: false, text: unsure ? t('waterNow.unsure') : messageFor(e) });
      refresh();
    } finally {
      setSending(false);
    }
  }

  // Looks for the answer in the saved events, not in the live message: that one can come before the
  // command's id is known, or be lost. Every live message and the slow poll change updatedAt.
  useEffect(() => {
    if (!sent) return;
    let current = true;
    const finish = (answer: WaterResult) => {
      waiting.delete(potId);
      setSent(null);
      setResult(answer);
    };
    const timer = setTimeout(() => finish({ ok: false, text: t('waterNow.noAnswer') }), Math.max(0, sent.until - Date.now()));
    api<PotEvent[]>('GET', `/pots/${potId}/events`)
      .then((events) => {
        const answer = events.find((event) => event.payload.cmd === sent.id);
        if (current && answer) finish(describe(answer));
      })
      .catch(() => {}); // tried again after the next refresh
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [potId, sent, updatedAt]);

  return { busy: sending || sent !== null, result, water };
}

function describe({ type, ml, reason, payload }: PotEvent): WaterResult {
  if (type !== 'watered') return { ok: false, text: t('waterNow.blocked', { reason: reasonText(reason) }) };
  const amount = { ml: String(ml ?? 0) };
  if (payload.stop === 'dose_reached') return { ok: true, text: t('waterNow.done', amount) };
  return { ok: false, text: t('waterNow.stopped', { ...amount, reason: reasonText(payload.stop ?? null) }) };
}
