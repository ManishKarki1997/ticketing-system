CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  name text NOT NULL,
  email text NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  name text NOT NULL,
  description text,
  venue_name text NOT NULL,
  venue_timezone text NOT NULL,
  starts_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS tiers (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  event_id uuid NOT NULL REFERENCES events(id),
  name text NOT NULL,
  price_in_cents int NOT NULL CHECK (price_in_cents >= 0),
  UNIQUE (event_id, name)
);

CREATE TABLE IF NOT EXISTS bookings (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  user_id uuid NOT NULL REFERENCES users(id),
  event_id uuid NOT NULL REFERENCES events(id),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN
    ('pending', 'processing', 'confirmed', 'failed', 'expired', 'refund_required')),
  total_cents int NOT NULL CHECK (total_cents >= 0),
  idempotency_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- same request by the user cannot create two bookings
  UNIQUE (user_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS tickets (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  tier_id uuid NOT NULL REFERENCES tiers(id),
  label text NOT NULL,
  status text NOT NULL DEFAULT 'available'
    CHECK (status IN ('available', 'reserved', 'booked')),
  reserved_until timestamptz,
  booking_id uuid REFERENCES bookings(id),
  UNIQUE (tier_id, label)
);

CREATE INDEX IF NOT EXISTS tickets_booking_idx ON tickets (booking_id);