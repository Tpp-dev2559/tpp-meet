-- ============================================================
-- TPP Meet: Meeting Room Booking System (6 Rooms)
-- PostgreSQL Schema for Supabase SQL Editor
-- ============================================================

-- เปิด Extension สำหรับเช็กช่วงเวลาซ้อนทับ (Exclusion Constraint)
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1. ตารางห้องประชุม (ตั้งต้น 6 ห้อง)
CREATE TABLE IF NOT EXISTS rooms (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  capacity INT NOT NULL DEFAULT 10,
  equipment TEXT,
  color_code TEXT DEFAULT '#3B82F6',
  is_active BOOLEAN DEFAULT TRUE
);

INSERT INTO rooms (name, capacity, equipment, color_code) VALUES
('ห้องประชุม 1 (ใหญ่)', 20, 'โปรเจกเตอร์, เครื่องเสียง, Video Conf', '#2563EB'),
('ห้องประชุม 2 (กลาง)', 12, 'ทีวี 65", กระดานไวท์บอร์ด', '#059669'),
('ห้องประชุม 3 (กลาง)', 12, 'ทีวี 65", กระดานไวท์บอร์ด', '#D97706'),
('ห้องประชุม 4 (ย่อย)', 6, 'ทีวี 55"', '#7C3AED'),
('ห้องประชุม 5 (ย่อย)', 6, 'ทีวี 55"', '#DB2777'),
('ห้องประชุม 6 (รับรอง)', 8, 'ชุดโซฟา, ทีวี 65"', '#0891B2');

-- 2. ตารางการจองห้องประชุม
CREATE TABLE IF NOT EXISTS bookings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  room_id INT REFERENCES rooms(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  department TEXT NOT NULL,
  booked_by TEXT NOT NULL,
  phone_ext TEXT,
  pin_code TEXT NOT NULL,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  status TEXT DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  edit_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),

  CONSTRAINT valid_time_range CHECK (end_time > start_time),

  -- ป้องกันการจองห้องเดียวกันในช่วงเวลาที่ซ้อนทับกัน (เฉพาะรายการที่ confirmed)
  CONSTRAINT no_overlapping_bookings EXCLUDE USING gist (
    room_id WITH =,
    tstzrange(start_time, end_time) WITH &&
  ) WHERE (status = 'confirmed')
);

-- Index เพิ่มความเร็วในการค้นหารายวันและรายห้อง
CREATE INDEX IF NOT EXISTS idx_bookings_time_status
  ON bookings (start_time, end_time)
  WHERE status = 'confirmed';

CREATE INDEX IF NOT EXISTS idx_bookings_room_id
  ON bookings (room_id);

-- 3. ตั้งค่า Row Level Security (RLS)
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read rooms" ON rooms FOR SELECT USING (true);
CREATE POLICY "Public read bookings" ON bookings FOR SELECT USING (true);
CREATE POLICY "Public insert bookings" ON bookings FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update bookings" ON bookings FOR UPDATE USING (true);

-- 4. เปิดใช้งาน Supabase Realtime สำหรับตาราง bookings
ALTER PUBLICATION supabase_realtime ADD TABLE bookings;
