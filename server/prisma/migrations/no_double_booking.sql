-- Custom migration to add the GiST / EXCLUDE no-double-booking constraint.
-- This file is applied AFTER `prisma migrate dev` generates the base schema.
-- Run: psql $DATABASE_URL -f prisma/migrations/no_double_booking.sql

-- 1. Enable the btree_gist extension (required for combining scalar + range exclusions)
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 2. Add a daterange computed column that Postgres can use in the EXCLUDE constraint.
--    We store check_in / check_out as DATE; the range is [check_in, check_out).
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS stay_range daterange
    GENERATED ALWAYS AS (daterange(check_in::date, check_out::date)) STORED;

-- 3. Create the GiST index that backs the exclusion constraint.
--    Constraint: no two CONFIRMED or PAYMENT_PROCESSING bookings for the same
--    property may have overlapping date ranges.
CREATE INDEX IF NOT EXISTS idx_bookings_stay_range
  ON bookings USING gist (property_id, stay_range);

-- 4. EXCLUDE constraint — only blocks bookings that are active (not failed/expired/pending).
--    Pending bookings are allowed to coexist briefly; the constraint tightens once
--    the payment moves to PAYMENT_PROCESSING.
--    Adjust the status list here if your state machine changes.
ALTER TABLE bookings
  DROP CONSTRAINT IF EXISTS no_overlapping_active_bookings;

ALTER TABLE bookings
  ADD CONSTRAINT no_overlapping_active_bookings
  EXCLUDE USING gist (
    property_id WITH =,
    stay_range  WITH &&
  )
  WHERE (status IN ('PAYMENT_PROCESSING', 'CONFIRMED'));
