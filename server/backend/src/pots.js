import { db } from './db.js';
import { fail } from './errors.js';
import { TIME_ZONE } from './settings.js';

// Someone without access gets the same 404 as for a pot that doesn't exist.
export async function requirePot(userId, potId, { owner = false } = {}) {
  const { rows: [pot] } = await db.query(
    `SELECT p.*, m.role FROM pot p JOIN pot_member m ON m.pot_id = p.id
     WHERE p.id = $1 AND m.user_id = $2`,
    [potId, userId],
  );
  if (!pot) throw fail(404, 'not_found', 'Pot not found.');
  if (owner && pot.role !== 'owner') throw fail(403, 'owner_only', 'Only the owner can do this.');
  return pot;
}

// Data from before the pot was added belongs to a previous owner, so everything is cut at created_at.
export async function potSummaries(userId, potId = null) {
  const { rows } = await db.query(
    `SELECT p.*, m.role, d.online, d.last_seen, d.firmware_version,
            s.config, s.version, s.confirmed_at, s.error,
            r.ts AS reading_ts, r.raw, r.moisture, r.rssi,
            -- a tank change arrives at once as an event; the next reading can be 5 minutes away
            CASE WHEN t.ts > r.ts THEN t.type = 'tank_refilled' ELSE r.tank_ok END AS tank_ok,
            w.ts AS watered_ts, w.ml AS watered_ml, w.cause AS watered_cause,
            (SELECT COALESCE(sum(ml), 0)::int FROM watering_event
             WHERE device_id = p.device_id AND type = 'watered'
               AND ts >= GREATEST(p.created_at, now() - interval '7 days')) AS week_ml,
            (SELECT count(*)::int FROM alert WHERE pot_id = p.id AND resolved_at IS NULL
               AND (type <> 'share_request' OR m.role = 'owner')) AS open_alerts,
            -- moisture change per second since the last watering, at most 2 days back
            (SELECT regr_slope(moisture, extract(epoch FROM ts)) FROM reading
             WHERE device_id = p.device_id AND moisture IS NOT NULL
               AND ts > GREATEST(p.created_at, now() - interval '2 days', w.ts + interval '30 minutes')
             HAVING max(ts) - min(ts) >= interval '1 hour') AS slope
     FROM pot_member m
     JOIN pot p ON p.id = m.pot_id
     JOIN device d ON d.id = p.device_id
     JOIN LATERAL (SELECT * FROM settings_version WHERE pot_id = p.id ORDER BY version DESC LIMIT 1) s ON true
     LEFT JOIN LATERAL (SELECT * FROM reading WHERE device_id = p.device_id AND ts >= p.created_at
                        ORDER BY ts DESC LIMIT 1) r ON true
     LEFT JOIN LATERAL (SELECT * FROM watering_event WHERE device_id = p.device_id AND type = 'watered'
                        AND ts >= p.created_at ORDER BY ts DESC LIMIT 1) w ON true
     LEFT JOIN LATERAL (SELECT ts, type FROM watering_event WHERE device_id = p.device_id
                        AND type IN ('tank_low', 'tank_refilled') AND ts >= p.created_at
                        ORDER BY ts DESC, id DESC LIMIT 1) t ON true
     WHERE m.user_id = $1 AND ($2::uuid IS NULL OR p.id = $2)
     ORDER BY p.created_at`,
    [userId, potId],
  );
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    species: p.species,
    location: p.location,
    role: p.role,
    goodRange: { min: p.good_min, max: p.good_max },
    calibration: { dry: p.cal_dry, wet: p.cal_wet },
    device: { id: p.device_id, online: p.online, lastSeen: p.last_seen, firmware: p.firmware_version },
    reading: p.reading_ts && { ts: p.reading_ts, raw: p.raw, moisture: p.moisture, tankOk: p.tank_ok, rssi: p.rssi },
    config: {
      ...p.config,
      version: p.version,
      status: p.confirmed_at ? 'confirmed' : p.error ? 'rejected' : 'pending',
      error: p.error,
      confirmedAt: p.confirmed_at,
    },
    lastWatering: p.watered_ts && { ts: p.watered_ts, ml: p.watered_ml, cause: p.watered_cause },
    nextWatering: nextWatering(p),
    moisturePerHour: p.slope === null ? null : p.slope * 3600,   // the app previews unsaved settings with it
    waterWeekMl: p.week_ml,
    openAlerts: p.open_alerts,
  }));
}

function nextWatering(p) {
  if (p.config.mode === 'manual') return { type: 'manual' };
  if (p.tank_ok === false) return { type: 'paused', reason: 'tank_low' };
  if (!p.online) return { type: 'unknown', reason: 'offline' };
  if (p.config.mode === 'schedule') return { type: 'schedule', ...nextSchedule(p.config.schedule) };

  if (p.moisture === null) return { type: 'unknown', reason: 'no_reading' };
  const above = p.moisture - p.config.auto.waterBelow;
  if (above < 0) return { type: 'estimate', at: new Date() };
  const seconds = p.slope < 0 ? above / -p.slope : Infinity;
  if (seconds > 30 * 86400) return { type: 'unknown', reason: 'not_enough_data' };
  return { type: 'estimate', at: new Date(Date.now() + seconds * 1000) };
}

// Local date and time, because the device follows its local clock too.
export function nextSchedule({ days, time }, now = new Date()) {
  const [today, clock] = now.toLocaleString('sv-SE', { timeZone: TIME_ZONE }).split(' ');
  for (let i = 0; ; i++) {
    const day = new Date(`${today}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() + i);
    if (days.includes(day.getUTCDay() || 7) && (i > 0 || time > clock.slice(0, 5))) {
      return { date: day.toISOString().slice(0, 10), time };
    }
  }
}
