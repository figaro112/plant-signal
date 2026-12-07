import { transaction } from './db.js';
import { publishConfig } from './mqtt.js';

export const TIME_ZONE = 'Europe/Bratislava';   // same as TZ_INFO in the firmware

// Sample good ranges from the app prototype; the owner can change them per pot.
const GOOD_RANGES = {
  'Monstera deliciosa': [30, 55],
  'Ocimum basilicum': [45, 70],
  'Epipremnum aureum': [30, 50],
  'Spathiphyllum wallisii': [40, 65],
  'Dracaena trifasciata': [15, 35],
};
export const goodRange = (species) => GOOD_RANGES[species] ?? [30, 60];

export const defaultConfig = (mode, [min, max]) => ({
  mode,
  auto: { waterBelow: min, doseMl: 35, maxPerDay: 2 },
  schedule: { days: [1, 3, 5], time: '07:30', doseMl: 40, skipIfAbove: max },
  manual: { remindBelow: min },
  limits: { maxRuntimeS: 20, settleMin: 30 },
});

// The same limits as parseSettings() and config.h in the firmware.
const int = (minimum, maximum) => ({ type: 'integer', minimum, maximum });
const section = (properties, required = Object.keys(properties)) =>
  ({ type: 'object', additionalProperties: false, required, properties });
export const doseMl = int(1, 300);
export const mode = { enum: ['auto', 'schedule', 'manual'] };
export const configSchema = section({
  mode,
  auto: section({ waterBelow: int(1, 99), doseMl, maxPerDay: int(1, 6) }),
  schedule: section({
    days: { type: 'array', items: int(1, 7), minItems: 1, uniqueItems: true },
    time: { type: 'string', pattern: '^([01][0-9]|2[0-3]):[0-5][0-9]$' },
    doseMl,
    skipIfAbove: int(-1, 100),                        // -1 = never skip
  }),
  manual: section({ remindBelow: int(-1, 100) }),     // -1 = no reminder
  limits: section({ maxRuntimeS: int(1, 60), settleMin: int(1, 1440) }),
}, ['mode']);

// Stores the settings as a new version. Call publishConfig(deviceId) after the commit.
export async function storeConfig(tx, pot, config, userId) {
  const calib = pot.cal_dry === null ? {} : { calib: { dry: pot.cal_dry, wet: pot.cal_wet } };
  const version = await storeDeviceConfig(tx, pot.device_id, { ...config, ...calib });
  await tx.query(
    'INSERT INTO settings_version (pot_id, version, config, created_by) VALUES ($1, $2, $3, $4)',
    [pot.id, version, config, userId],
  );
  return version;
}

// The device ignores settings whose version equals its saved one, so a version must never repeat,
// not even after a new owner or a wiped database. Hence seconds since 1970, always increasing.
export async function storeDeviceConfig(tx, deviceId, config) {
  const { rows: [d] } = await tx.query(
    `UPDATE device SET config_version = GREATEST(config_version + 1, extract(epoch FROM clock_timestamp())::bigint)
     WHERE id = $1 RETURNING config_version AS version`,
    [deviceId],
  );
  await tx.query('UPDATE device SET config = $2 WHERE id = $1', [deviceId, { version: d.version, ...config }]);
  return d.version;
}

// Sections that aren't in `changes` keep their previous values.
export async function changeConfig(potId, changes, userId) {
  const { version, deviceId } = await transaction(async (tx) => {
    const { rows: [pot] } = await tx.query('SELECT * FROM pot WHERE id = $1 FOR UPDATE', [potId]);
    const { rows: [last] } = await tx.query(
      'SELECT config FROM settings_version WHERE pot_id = $1 ORDER BY version DESC LIMIT 1',
      [potId],
    );
    return { version: await storeConfig(tx, pot, { ...last.config, ...changes }, userId), deviceId: pot.device_id };
  });
  await publishConfig(deviceId);
  return version;
}
