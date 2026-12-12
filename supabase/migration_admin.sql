-- ============================================================
-- TPP Meet: Admin Panel Migration Script (Shared tppmsg DB)
-- Run this script in Supabase SQL Editor after schema.sql
-- ============================================================

-- 1. อนุญาตให้แก้ไขข้อมูลห้องประชุม (ชื่อห้อง, ความจุ, อุปกรณ์, สี, สถานะเปิด/ปิดปรับปรุง)
DROP POLICY IF EXISTS "Public update meet_rooms" ON meet_rooms;
CREATE POLICY "Public update meet_rooms" ON meet_rooms FOR UPDATE USING (true) WITH CHECK (true);

-- 2. สร้างตารางแผนก (departments - ตารางกลางใช้ร่วมกันข้ามระบบ)
CREATE TABLE IF NOT EXISTS departments (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  sort_order INT DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE
);

INSERT INTO departments (name, sort_order, is_active) VALUES
  ('IT', 1, TRUE),
  ('QA / QC', 2, TRUE),
  ('HR / ธุรการ', 3, TRUE),
  ('ฝ่ายผลิต (Production)', 4, TRUE),
  ('วางแผน (Planning)', 5, TRUE),
  ('จัดซื้อ (Purchase)', 6, TRUE),
  ('ขายและการตลาด (Sales)', 7, TRUE),
  ('บัญชีและการเงิน (Accounting)', 8, TRUE),
  ('คลังสินค้า (Warehouse)', 9, TRUE),
  ('วิศวกรรม (Engineering)', 10, TRUE),
  ('ผู้บริหาร (Management)', 11, TRUE)
ON CONFLICT (name) DO NOTHING;

-- 3. สร้างตารางเก็บค่าตั้งค่าระบบแบบไดนามิก (meet_app_settings)
CREATE TABLE IF NOT EXISTS meet_app_settings (
  key TEXT PRIMARY KEY,
  value TEXT
);

INSERT INTO meet_app_settings (key, value) VALUES
  ('telegram_bot_token', ''),
  ('telegram_chat_id', '')
ON CONFLICT (key) DO NOTHING;

-- 4. เปิดใช้งาน Row Level Security (RLS) และ Policies สำหรับ departments และ meet_app_settings
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE meet_app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public select departments" ON departments;
DROP POLICY IF EXISTS "Public insert departments" ON departments;
DROP POLICY IF EXISTS "Public update departments" ON departments;
DROP POLICY IF EXISTS "Public delete departments" ON departments;

CREATE POLICY "Public select departments" ON departments FOR SELECT USING (true);
CREATE POLICY "Public insert departments" ON departments FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update departments" ON departments FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "Public delete departments" ON departments FOR DELETE USING (true);

DROP POLICY IF EXISTS "Public select meet_app_settings" ON meet_app_settings;
DROP POLICY IF EXISTS "Public insert meet_app_settings" ON meet_app_settings;
DROP POLICY IF EXISTS "Public update meet_app_settings" ON meet_app_settings;
DROP POLICY IF EXISTS "Public delete meet_app_settings" ON meet_app_settings;

CREATE POLICY "Public select meet_app_settings" ON meet_app_settings FOR SELECT USING (true);
CREATE POLICY "Public insert meet_app_settings" ON meet_app_settings FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update meet_app_settings" ON meet_app_settings FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "Public delete meet_app_settings" ON meet_app_settings FOR DELETE USING (true);
