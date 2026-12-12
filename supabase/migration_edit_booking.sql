-- ============================================================
-- TPP Meet: 1-Time Booking Edit Migration
-- Run this in Supabase SQL Editor if edit_count does not exist yet
-- ============================================================

ALTER TABLE meet_bookings
  ADD COLUMN IF NOT EXISTS edit_count INT NOT NULL DEFAULT 0;
