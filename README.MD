# 🏢 Meeting Room Booking System (ระบบจองห้องประชุมออนไลน์)

ระบบจองห้องประชุมภายในองค์กร รองรับห้องประชุม **6 ห้อง** ออกแบบให้พนักงานแต่ละแผนกสามารถเข้ามาตรวจสอบตารางว่างและคีย์จองด้วยตนเองได้อย่างรวดเร็ว พร้อมระบบป้องกันการจองเวลาซ้อนทับระดับฐานข้อมูล (Database-level Exclusion Constraint)

---

## ✨ ฟีเจอร์หลัก (Key Features)

* **📅 Daily Timeline View:** แสดงตารางการใช้ห้องประชุมทั้ง 6 ห้องในหน้าเดียว (08:00 – 18:00 น.) มองเห็นช่วงเวลาว่างได้ทันที
* **⚡ Real-time Sync:** อัปเดตสถานะการจองบนหน้าจออัตโนมัติทันทีเมื่อมีแผนกอื่นทำรายการ (ด้วย Supabase Realtime)
* **🛡️ Double-Booking Prevention:** ป้องกันการจองเวลาซ้อนทับ 100% ด้วย PostgreSQL `EXCLUDE USING gist` แม้กดบันทึกพร้อมกัน
* **🔐 Department + 4-Digit PIN:** พนักงานไม่ต้องสมัครสมาชิก แค่เลือกแผนก ระบุชื่อผู้จอง เบอร์ภายใน และตั้งรหัส PIN 4 หลักเพื่อใช้แก้ไขหรือยกเลิกภายหลัง
* **📺 Room Kiosk Mode (`/kiosk`):** หน้าจอแสดงสถานะหน้าห้องประชุมแบบ Full-screen สำหรับเปิดบนแท็บเล็ตหน้าห้อง
* **🔔 Telegram Notification:** แจ้งเตือนเข้ากลุ่ม Telegram ธุรการ/แม่บ้านอัตโนมัติเมื่อมีการจองใหม่หรือยกเลิก

---

## 🛠️ Tech Stack

* **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons
* **Backend & Database:** Supabase (PostgreSQL + Realtime + Row Level Security)
* **Deployment:** GitHub Pages / Vercel / Internal Docker Nginx

---

## 🚀 การติดตั้งและเริ่มต้นใช้งาน (Getting Started)

### 1. เตรียมฐานข้อมูลบน Supabase

1. สร้างโปรเจกต์ใหม่บน [Supabase](https://supabase.com/)
2. ไปที่เมนู **SQL Editor** แล้วรันคำสั่ง SQL ด้านล่างนี้เพื่อสร้างตารางห้องประชุม ตารางการจอง และกฎป้องกันเวลาซ้อน:

```sql
-- เปิด Extension สำหรับเช็กช่วงเวลาซ้อนทับ
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1. ตารางห้องประชุม (ตั้งต้น 6 ห้อง)
CREATE TABLE rooms (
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
CREATE TABLE bookings (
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
  created_at TIMESTAMPTZ DEFAULT NOW(),

  CONSTRAINT valid_time_range CHECK (end_time > start_time),

  -- ป้องกันการจองห้องเดียวกันในช่วงเวลาที่ซ้อนทับกัน
  CONSTRAINT no_overlapping_bookings EXCLUDE USING gist (
    room_id WITH =,
    tstzrange(start_time, end_time) WITH &&
  ) WHERE (status = 'confirmed')
);

-- 3. ตั้งค่า Security Policies (RLS)
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read rooms" ON rooms FOR SELECT USING (true);
CREATE POLICY "Public read bookings" ON bookings FOR SELECT USING (true);
CREATE POLICY "Public insert bookings" ON bookings FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update bookings" ON bookings FOR UPDATE USING (true);

-- 4. เปิดใช้งาน Realtime สำหรับตาราง bookings
ALTER PUBLICATION supabase_realtime ADD TABLE bookings;
```

---

### 2. ติดตั้งโปรเจกต์ Frontend

```bash
# 1. Clone repository
git clone https://github.com/your-org/meeting-room-booking.git
cd meeting-room-booking

# 2. ติดตั้ง Dependencies
npm install

# 3. สร้างไฟล์ตั้งค่า Environment
cp .env.example .env
```

แก้ไขไฟล์ `.env` โดยนำค่ามาจาก **Project Settings > API** ในหน้า Dashboard ของ Supabase:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key

# รหัส PIN กลางสำหรับ Admin / IT ใช้ยกเลิกรายการฉุกเฉิน
VITE_ADMIN_PIN=9999

# (Optional) ตั้งค่าแจ้งเตือน Telegram
VITE_TELEGRAM_BOT_TOKEN=
VITE_TELEGRAM_CHAT_ID=
```

### 3. รันโหมดพัฒนา (Development)

```bash
npm run dev
```

เปิดเบราว์เซอร์ไปที่ `http://localhost:5173`

---

## 📁 โครงสร้างโฟลเดอร์ (Project Structure)

```text
src/
├── components/
│   ├── BookingModal.tsx      # ฟอร์มสร้างการจองใหม่
│   ├── BookingDetailModal.tsx# หน้าต่างดูรายละเอียด & ยกเลิกด้วย PIN
│   ├── TimelineGrid.tsx      # ตารางแสดงเวลา 6 ห้องประชุม
│   └── Header.tsx            # แถบเลือกวันที่และเมนูสลับโหมด
├── pages/
│   ├── HomePage.tsx          # หน้าหลักสำหรับพนักงานจองห้อง
│   └── KioskPage.tsx         # หน้าจอแสดงสถานะหน้าห้องประชุม (/kiosk)
├── lib/
│   ├── supabase.ts           # Supabase Client & Helper Functions
│   └── telegram.ts           # ฟังก์ชันส่งแจ้งเตือนเข้า Telegram
├── types/
│   └── database.ts           # TypeScript Interfaces
└── App.tsx
```

---

## 📌 แผนพัฒนาเพิ่มเติม (Roadmap)

- [x] ตาราง Timeline 6 ห้องประชุมแบบ Real-time
- [x] ระบบยืนยันตัวตนด้วยรหัส PIN 4 หลัก
- [x] โหมดหน้าจอ Kiosk แสดงสถานะหน้าห้อง (`/kiosk`)
- [ ] รองรับการจองต่อเนื่องรายสัปดาห์ (Recurring Booking)
- [ ] เพิ่มตัวเลือกจองอุปกรณ์เสริม / ชุดเบรกอาหารว่าง
- [ ] สรุปสถิติการใช้งานห้องประชุมแยกตามแผนก (Export Excel/CSV)