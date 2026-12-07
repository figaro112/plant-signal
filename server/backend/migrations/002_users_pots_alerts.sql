-- Event ids are "e-<boot>-<seq>": unique only inside one device, and they start again after a
-- flash erase. A redelivered event is identical, so the device, id and content together
-- identify a duplicate.
ALTER TABLE watering_event DROP CONSTRAINT watering_event_pkey;
ALTER TABLE watering_event RENAME COLUMN id TO event_id;
ALTER TABLE watering_event ADD COLUMN id bigserial PRIMARY KEY;
CREATE UNIQUE INDEX watering_event_dedupe ON watering_event (device_id, event_id, md5(payload::text));
CREATE INDEX watering_event_device_ts ON watering_event (device_id, ts DESC);

ALTER TABLE device
  ADD COLUMN pop_hash           text,         -- pairing code; NULL = can't be claimed yet
  ADD COLUMN offline_since      timestamptz,
  ADD COLUMN config             jsonb,        -- last settings sent, exactly as published
  ADD COLUMN config_version     bigint NOT NULL DEFAULT 0,
  ADD COLUMN config_ack_version bigint;       -- last version the device answered

CREATE TABLE app_user (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username      text NOT NULL,
  email         text NOT NULL UNIQUE,         -- always lower case
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE session (
  token_hash text PRIMARY KEY,                -- the token itself is never stored
  user_id    uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX session_user_id ON session (user_id);

CREATE TABLE pot (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id  text NOT NULL UNIQUE REFERENCES device(id),
  name       text NOT NULL,
  species    text NOT NULL DEFAULT '',
  location   text NOT NULL DEFAULT '',
  good_min   integer NOT NULL,
  good_max   integer NOT NULL,
  cal_dry    integer,                         -- NULL = soil sensor not calibrated
  cal_wet    integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE pot_member (
  pot_id   uuid NOT NULL REFERENCES pot(id) ON DELETE CASCADE,
  user_id  uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  role     text NOT NULL CHECK (role IN ('owner', 'shared')),
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (pot_id, user_id)
);
CREATE UNIQUE INDEX pot_one_owner ON pot_member (pot_id) WHERE role = 'owner';
CREATE INDEX pot_member_user ON pot_member (user_id);

CREATE TABLE share_request (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pot_id       uuid NOT NULL REFERENCES pot(id) ON DELETE CASCADE,
  requester_id uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  message      text NOT NULL DEFAULT '',
  status       text NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending', 'approved', 'declined', 'cancelled', 'expired')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL DEFAULT now() + interval '7 days',
  answered_at  timestamptz
);
CREATE UNIQUE INDEX share_request_one_pending ON share_request (pot_id, requester_id) WHERE status = 'pending';

CREATE TABLE settings_version (
  pot_id       uuid NOT NULL REFERENCES pot(id) ON DELETE CASCADE,
  version      bigint NOT NULL,
  config       jsonb NOT NULL,                -- mode, auto, schedule, manual, limits
  created_by   uuid REFERENCES app_user(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  error        text,                          -- set when the device rejected it
  PRIMARY KEY (pot_id, version)
);

CREATE TABLE alert (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pot_id      uuid NOT NULL REFERENCES pot(id) ON DELETE CASCADE,
  type        text NOT NULL CHECK (type IN ('tank_low', 'offline', 'dry', 'fault', 'share_request')),
  data        jsonb NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
-- One open alert of each kind per pot; share requests can be several.
CREATE UNIQUE INDEX alert_one_open ON alert (pot_id, type) WHERE resolved_at IS NULL AND type <> 'share_request';
CREATE INDEX alert_pot_created ON alert (pot_id, created_at DESC);
