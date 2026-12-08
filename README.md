# 🏢 TPP Meet — ระบบจองห้องประชุมออนไลน์ (6 ห้องประชุม)

ระบบจองห้องประชุมภายในองค์กร รองรับห้องประชุม **6 ห้อง** ออกแบบให้พนักงานแต่ละแผนกสามารถเข้ามาตรวจสอบตารางว่างและคีย์จองด้วยตนเองได้อย่างรวดเร็ว พร้อมระบบป้องกันการจองเวลาซ้อนทับระดับฐานข้อมูล (Database-level Exclusion Constraint)

---

## ✨ ฟีเจอร์หลัก (Key Features)

* **📅 Daily Timeline View:** แสดงตารางการใช้ห้องประชุมทั้ง 6 ห้องในหน้าเดียว (08:00 – 18:00 น. ช่องละ 30 นาที) มองเห็นช่วงเวลาว่างและคลิกจองได้ทันที
* **⚡ Real-time Sync:** อัปเดตสถานะการจองบนหน้าจออัตโนมัติทันทีเมื่อมีแผนกอื่นทำรายการ (ด้วย Supabase Realtime)
* **🛡️ Double-Booking Prevention:** ป้องกันการจองเวลาซ้อนทับ 100% ด้วย PostgreSQL `EXCLUDE USING gist` แม้กดบันทึกพร้อมกัน
* **🔐 Department + 4-Digit PIN:** พนักงานไม่ต้องสมัครสมาชิก แค่เลือกแผนก ระบุชื่อผู้จอง เบอร์ภายใน และตั้งรหัส PIN 4 หลักเพื่อใช้ยกเลิกภายหลัง (พร้อมรหัส `VITE_ADMIN_PIN` สำหรับผู้ดูแลระบบ)
* **📺 Room Kiosk Mode (`/kiosk`):** หน้าจอแสดงสถานะหน้าห้องประชุมแบบ Full-screen สำหรับเปิดบนแท็บเล็ตหน้าห้อง (`/kiosk?room=1` ถึง `6`)
* **🔔 Telegram Notification:** แจ้งเตือนเข้ากลุ่ม Telegram ธุรการ/แม่บ้านอัตโนมัติเมื่อมีการจองใหม่หรือยกเลิก
* **🧪 Demo Fallback Mode:** หากยังไม่ได้ตั้งค่า Supabase ใน `.env` ระบบจะสลับเข้าโหมดทดลองใช้งานในเบราว์เซอร์โดยอัตโนมัติ

---

## 🛠️ Tech Stack

* **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide React, React Router v7, date-fns
* **Backend & Database:** Supabase (`@supabase/supabase-js` + PostgreSQL `btree_gist` + Realtime + Row Level Security)
* **Deployment:** GitHub Pages (`base: '/tpp-meet/'` พร้อม SPA `404.html` redirect)

---

## 🚀 การติดตั้งและเริ่มต้นใช้งาน (Getting Started)

### 1. เตรียมฐานข้อมูลบน Supabase

1. สร้างโปรเจกต์ใหม่บน [Supabase](https://supabase.com/)
2. ไปที่เมนู **SQL Editor** แล้วคัดลอกคำสั่ง SQL ทั้งหมดจากไฟล์ [`supabase/schema.sql`](./supabase/schema.sql) ไปรันเพื่อสร้างตาราง `rooms`, `bookings`, กฎ `EXCLUDE USING gist`, RLS Policies และเปิดใช้งาน `supabase_realtime`

---

### 2. ติดตั้งโปรเจกต์ Frontend

```bash
# 1. ติดตั้ง Dependencies
npm install

# 2. คัดลอกไฟล์ตั้งค่า Environment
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

### 3. รันโหมดพัฒนา (Development) และ Build Production

```bash
# รันเซิร์ฟเวอร์พัฒนา (http://localhost:5173/tpp-meet/)
npm run dev

# ตรวจสอบ TypeScript และ Build สำหรับ Production (เช่น GitHub Pages)
npm run build
```

---

## 📁 โครงสร้างโฟลเดอร์ (Project Structure)

```text
tpp-meet/
├── public/
│   └── 404.html                  # SPA Redirect สำหรับ GitHub Pages (/tpp-meet/)
├── supabase/
│   └── schema.sql                # คำสั่ง SQL สร้างตาราง, Exclusion Constraint, RLS และ Realtime
├── src/
│   ├── components/
│   │   ├── BookingModal.tsx      # ฟอร์มสร้างการจองใหม่
│   │   ├── BookingDetailModal.tsx# หน้าต่างดูรายละเอียด & ยกเลิกด้วย PIN 4 หลัก
│   │   ├── TimelineGrid.tsx      # ตารางแสดงเวลา 6 ห้องประชุม (08:00 - 18:00)
│   │   ├── Header.tsx            # แถบเลือกวันที่ภาษาไทยและเมนูสลับโหมด
│   │   └── ToastContainer.tsx    # ระบบแจ้งเตือน Toast แบบไม่ใช้ alert()
│   ├── pages/
│   │   ├── HomePage.tsx          # หน้าหลักสำหรับพนักงานจองห้อง
│   │   └── KioskPage.tsx         # หน้าจอแสดงสถานะหน้าห้องประชุม (/kiosk)
│   ├── lib/
│   │   ├── dateUtils.ts          # ฟังก์ชันจัดการวันเวลา พ.ศ. และช่องเวลา 30 นาที
│   │   ├── supabase.ts           # Supabase Client, API Wrappers & Demo Fallback
│   │   └── telegram.ts           # ฟังก์ชันส่งแจ้งเตือนเข้า Telegram
│   ├── types/
│   │   └── database.ts           # TypeScript Interfaces & รายชื่อแผนก
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── .env.example
└── vite.config.ts                # ตั้งค่า base: '/tpp-meet/' และ Tailwind CSS v4
```
## Deployment Rule
After completing any code changes and verifying `npm run build` passes, always run `git status` and ask the user whether to commit and push (`git add . && git commit && git push origin main`) to deploy to GitHub Pages.