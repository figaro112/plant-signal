-- The first three tables. IF NOT EXISTS: databases made by the old db/init scripts already have them.
CREATE TABLE IF NOT EXISTS device (
  id               text PRIMARY KEY,              -- PLANT_xxxxxx = MQTT username
  firmware_version text,
  online           boolean NOT NULL DEFAULT false,
  last_seen        timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reading (
  id        bigserial PRIMARY KEY,
  device_id text NOT NULL REFERENCES device(id) ON DELETE CASCADE,
  ts        timestamptz NOT NULL,
  raw       integer,          -- raw ADC value
  moisture  real,             -- calibrated relative index, not a volume %
  tank_ok   boolean,
  rssi      integer
);
CREATE INDEX IF NOT EXISTS reading_device_ts ON reading (device_id, ts DESC);

CREATE TABLE IF NOT EXISTS watering_event (
  id        text PRIMARY KEY,
  device_id text NOT NULL REFERENCES device(id) ON DELETE CASCADE,
  ts        timestamptz NOT NULL,
  type      text NOT NULL,     -- watered / blocked / skipped / tank_low / ...
  cause     text,
  ml        integer,
  reason    text,
  payload   jsonb NOT NULL     -- the whole original message
);
