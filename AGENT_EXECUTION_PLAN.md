# 🤖 AI Agent Execution Plan: Meeting Room Booking System (6 Rooms)

> **Instructions for AI Agent:** 
> Read this entire specification before starting. Execute the project strictly phase-by-phase (`Phase 1` through `Phase 6`). Do not skip verification steps at the end of each phase. Keep all UI labels, error messages, and notifications in clear, natural **Thai language**.

---

## 🎯 Project Overview & Architecture
Build an internal corporate **Meeting Room Booking Web Application** supporting **6 meeting rooms**. Employees from various departments can view daily availability on a visual timeline and self-book rooms using a **Department + 4-Digit PIN** flow (no user registration required).

* **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS v4 + Lucide React
* **Backend/DB:** Supabase (`@supabase/supabase-js`) with PostgreSQL `EXCLUDE USING gist` overlap prevention & Supabase Realtime
* **Routing:** `react-router-dom` (`/` for Main Timeline, `/kiosk` for Room Display Kiosk)
* **Date Handling:** `date-fns` (with Thai locale `th`)

---

## 📋 Phase-by-Phase Execution Roadmap

### Phase 1: Project Initialization & Environment Setup
**Objective:** Scaffold the Vite React TypeScript project, install dependencies, and configure environment variables.

1. **Initialize Project:**
   * Create a Vite + React + TypeScript project if not already initialized.
   * Install required packages:
     ```bash
     npm install @supabase/supabase-js lucide-react date-fns react-router-dom clsx tailwind-merge
     ```
2. **Configure Tailwind CSS:**
   * Ensure Tailwind CSS is properly configured and imported in `src/index.css`.
   * Set default font family to support Thai cleanly (`Inter`, `Noto Sans Thai`, sans-serif).
3. **Environment & Database Reference Files:**
   * Create `.env.example` and `.env` with placeholders:
     ```env
     VITE_SUPABASE_URL=
     VITE_SUPABASE_ANON_KEY=
     VITE_ADMIN_PIN=9999
     VITE_TELEGRAM_BOT_TOKEN=
     VITE_TELEGRAM_CHAT_ID=
     ```
   * Save the complete PostgreSQL schema (tables `rooms`, `bookings`, `btree_gist` exclusion constraint, RLS policies, and `supabase_realtime` publication) into `supabase/schema.sql` for easy reference.

**✅ Phase 1 Verification:** `npm run build` compiles without errors, and folder structure (`src/components`, `src/pages`, `src/lib`, `src/types`) is created.

---

### Phase 2: Data Layer, Types & Supabase Service
**Objective:** Define strict TypeScript interfaces, mock fallback data (in case `.env` is empty during preview), and Supabase API wrappers.

1. **Create `src/types/database.ts`:**
   * Define `Room` (`id`, `name`, `capacity`, `equipment`, `color_code`, `is_active`).
   * Define `Booking` (`id`, `room_id`, `title`, `department`, `booked_by`, `phone_ext`, `pin_code`, `start_time`, `end_time`, `status`, `created_at`, plus optional joined `rooms?: Room`).
   * Define `DEPARTMENTS` constant array: `['IT', 'HR & Admin', 'บัญชีและการเงิน (ACC)', 'จัดซื้อ (PU)', 'ขายและการตลาด (Sales)', 'ผลิต (Production)', 'ควบคุมคุณภาพ (QA/QC)', 'วิศวกรรม (ENG)', 'คลังสินค้า (WH)', 'ผู้บริหาร (Management)']`.
2. **Create `src/lib/supabase.ts`:**
   * Initialize Supabase client using `import.meta.env.VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
   * Implement graceful fallback/warning banner state if Supabase credentials are missing.
   * Implement `fetchRooms()`: returns active rooms ordered by `id`.
   * Implement `fetchBookingsByDate(date: Date)`: fetches `confirmed` bookings overlapping the selected day (`00:00:00` to `23:59:59`).
   * Implement `createBooking(payload)`: inserts booking and catches PostgreSQL error code `23P01` (Exclusion Constraint Violation), throwing a user-friendly Thai error: `"ช่วงเวลานี้มีแผนกอื่นจองตัดหน้าไปแล้ว กรุณาเลือกเวลาหรือห้องอื่น"`.
   * Implement `cancelBooking(id: string, inputPin: string)`: verifies `inputPin === booking.pin_code || inputPin === import.meta.env.VITE_ADMIN_PIN`, then updates `status` to `'cancelled'`.
3. **Create `src/lib/telegram.ts`:**
   * Implement `sendTelegramNotification(message: string)` that calls `https://api.telegram.org/bot<TOKEN>/sendMessage` silently if `VITE_TELEGRAM_BOT_TOKEN` and `VITE_TELEGRAM_CHAT_ID` are configured.

**✅ Phase 2 Verification:** TypeScript types have zero `any` types, and all Supabase service functions handle network and constraint errors cleanly.

---

### Phase 3: Main Daily Timeline Grid UI (6 Rooms)
**Objective:** Build an intuitive, responsive visual schedule grid displaying all 6 rooms across working hours (`08:00` to `18:00`).

1. **Create `src/components/Header.tsx`:**
   * App title: **"ระบบจองห้องประชุม (Meeting Room Booking)"**.
   * Date navigation bar: `[ < เมื่อวาน ]`, `[ วันนี้ ]`, `[ พรุ่งนี้ > ]`, plus a native `<input type="date" />` picker showing Thai formatted date (e.g., `วันจันทร์ที่ 7 ธันวาคม 2569`).
   * Quick action button: **`+ จองห้องประชุม`** (Primary CTA) and link button **`โหมดจอหน้าห้อง (Kiosk)`**.
2. **Create `src/components/TimelineGrid.tsx`:**
   * Display time slots from `08:00` to `18:00` in 30-minute intervals (`08:00`, `08:30`, ..., `17:30`).
   * Display the **6 Meeting Rooms** clearly with room name, capacity badge (e.g., `20 ที่นั่ง`), and equipment tooltip/subtitle.
   * **Interactive Empty Slots:** Clicking any empty time slot opens the Booking Modal pre-filled with that `room_id`, selected `date`, `start_time` (clicked slot), and `end_time` (+1 hour default).
   * **Booking Blocks:** Render confirmed bookings positioned accurately by start/end time, color-coded by room (`color_code`), showing:
     * Meeting Title (`title`)
     * Department Badge (`department`) & Booker Name (`booked_by`)
     * Time range (`HH:mm - HH:mm`)
   * **Current Time Indicator:** Show a red live time line if viewing today's date.

**✅ Phase 3 Verification:** All 6 rooms render cleanly on desktop and horizontally scrollable on mobile without layout breaking.

---

### Phase 4: Booking Creation & PIN Cancellation Modals
**Objective:** Build smooth forms with client-side validation and PIN-protected cancellation.

1. **Create `src/components/BookingModal.tsx`:**
   * Fields:
     * **ห้องประชุม (Room):** Dropdown of 6 rooms.
     * **วันที่ (Date):** Date picker.
     * **เวลาเริ่มต้น - เวลาสิ้นสุด (Start - End Time):** 30-min interval dropdowns (`08:00` - `18:00`). Validate `end_time > start_time`.
     * **หัวข้อการประชุม (Meeting Title):** Text input (required).
     * **แผนก (Department):** Dropdown from `DEPARTMENTS` (required).
     * **ชื่อผู้จอง (Booked By):** Text input (required).
     * **เบอร์ภายใน (Phone Ext.):** Text input (optional, e.g., `1204`).
     * **รหัส PIN 4 หลัก (4-Digit PIN):** Numeric 4-digit input (`pattern="\d{4}"`, `maxLength={4}`, required) with helper text: *"ใช้สำหรับแก้ไขหรือยกเลิกการจองนี้"*.
   * On submit: Call `createBooking()`, trigger Telegram notification (`📅 จองห้องประชุมใหม่...`), show success toast, and close modal. Display clear inline error alert if `23P01` overlap occurs.
2. **Create `src/components/BookingDetailModal.tsx`:**
   * Opens when clicking an existing booking block on the timeline.
   * Displays full details: Room, Date/Time, Title, Department, Booker, Phone Ext.
   * **Cancel Booking Section:** Input box for 4-digit PIN + **`ยกเลิกการจอง (Cancel Booking)`** red button.
   * Validates PIN against booking PIN or `VITE_ADMIN_PIN`. If valid, cancels booking, triggers Telegram notification (`❌ ยกเลิกการจองห้องประชุม...`), and updates UI.

**✅ Phase 4 Verification:** Users can create a booking, receive immediate feedback on overlapping times, view details, and cancel only with the correct PIN.

---

### Phase 5: Real-time Sync & Kiosk Mode (`/kiosk`)
**Objective:** Enable live multi-user updates and a tablet-ready room display screen.

1. **Supabase Realtime Integration in `src/pages/HomePage.tsx`:**
   * Subscribe to `postgres_changes` on table `bookings` (`INSERT`, `UPDATE`, `DELETE`).
   * Automatically refresh the active day's bookings whenever another department adds or cancels a booking.
2. **Create `src/pages/KioskPage.tsx` (`/kiosk`):**
   * Full-screen dark/high-contrast display mode designed for tablets mounted outside meeting rooms.
   * Top bar: Room selector dropdown (Room 1 to 6, persisted in URL query `?room=1` or `localStorage`), live digital clock, and "กลับหน้าหลัก" button.
   * Main Status Card:
     * **Green (`ว่าง / AVAILABLE`):** Shows next upcoming meeting time (e.g., *"ว่างจนถึง 14:00 น."* or *"ว่างตลอดทั้งวัน"*).
     * **Red (`กำลังใช้งาน / IN USE`):** Shows current meeting title, department, booker name, and end time countdown.
   * Bottom list: Today's remaining schedule for that specific room.

**✅ Phase 5 Verification:** Opening two browser tabs shows instant updates when booking in Tab 1. Navigating to `/kiosk?room=1` displays the live room status cleanly.

---

### Phase 6: Final Polish, Error Handling & Build Verification
**Objective:** Ensure production readiness, clean UX, and zero build/lint errors.

1. Add loading skeletons while fetching rooms and bookings.
2. Add a clean toast notification system (no native `alert()` popups).
3. Verify responsive design on mobile (`375px`), tablet (`768px`), and desktop (`1440px`).
4. Run `npm run build` and verify zero TypeScript or Vite bundling errors.
5. Update `README.md` if any environment variables or setup commands changed during implementation.

---

## 🚀 Execution Command for Agent
Start immediately with **Phase 1**. Output a brief progress summary after completing each phase before moving to the next phase.