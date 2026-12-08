-- No calibration screens yet: every pot starts with the bench-test values
-- (3090 = in air, 900 = in water, docs/HARDWARE_BENCH_TESTS.en.md).
-- Pots without a calibration get them too, as a new settings version: the backend sends it when it starts.
CREATE TEMP TABLE uncalibrated ON COMMIT DROP AS SELECT id, device_id FROM pot WHERE cal_dry IS NULL OR cal_wet IS NULL;

UPDATE pot SET cal_dry = 3090, cal_wet = 900 WHERE id IN (SELECT id FROM uncalibrated);
ALTER TABLE pot
  ALTER COLUMN cal_dry SET DEFAULT 3090, ALTER COLUMN cal_dry SET NOT NULL,
  ALTER COLUMN cal_wet SET DEFAULT 900,  ALTER COLUMN cal_wet SET NOT NULL;

UPDATE device SET config_version = GREATEST(config_version + 1, extract(epoch FROM clock_timestamp())::bigint)
WHERE id IN (SELECT device_id FROM uncalibrated);
UPDATE device SET config = config || jsonb_build_object('version', config_version, 'calib', '{"dry": 3090, "wet": 900}'::jsonb)
WHERE id IN (SELECT device_id FROM uncalibrated);
INSERT INTO settings_version (pot_id, version, config, created_by)
SELECT u.id, d.config_version, s.config, s.created_by
FROM uncalibrated u JOIN device d ON d.id = u.device_id
JOIN LATERAL (SELECT * FROM settings_version WHERE pot_id = u.id ORDER BY version DESC LIMIT 1) s ON true;
