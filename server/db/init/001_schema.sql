CREATE TABLE device (
  id               text PRIMARY KEY,              -- PLANT_xxxxxx = MQTT username
  firmware_version text,
  online           boolean NOT NULL DEFAULT false,
  last_seen        timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE reading (
  id        bigserial PRIMARY KEY,
  device_id text NOT NULL REFERENCES device(id) ON DELETE CASCADE,
  ts        timestamptz NOT NULL,
  raw       integer,          -- raw ADC value
  moisture  real,             -- calibrated relative index, not a volume %
  tank_ok   boolean,
  rssi      integer
);
CREATE INDEX reading_device_ts ON reading (device_id, ts DESC);

CREATE TABLE watering_event (
  id        text PRIMARY KEY,  -- event id from the device: duplicates are ignored
  device_id text NOT NULL REFERENCES device(id) ON DELETE CASCADE,
  ts        timestamptz NOT NULL,
  type      text NOT NULL,     -- watered / blocked / skipped / tank_low / ...
  cause     text,
  ml        integer,
  reason    text,
  payload   jsonb NOT NULL     -- the whole original message
);