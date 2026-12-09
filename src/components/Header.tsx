import { addDays, subDays } from 'date-fns';
import {
  Calendar as CalendarIcon,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Monitor,
  Plus,
  RefreshCw,
  Settings,
} from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  formatThaiMobileCompactDate,
  formatThaiProminentDate,
  isTodayDate,
  parseDateInputValue,
  toDateInputValue,
} from '../lib/dateUtils';
import { isSupabaseConfigured } from '../lib/supabase';

interface HeaderProps {
  selectedDate: Date;
  onDateChange: (date: Date) => void;
  onOpenNewBooking: () => void;
  onOpenAdmin: () => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
  isAdminLoggedIn?: boolean;
  isLoadingStats?: boolean;
  availableRoomsRightNow?: number;
  activeRoomsCount?: number;
  totalRoomsCount?: number;
  bookingsCount?: number;
}

export default function Header({
  selectedDate,
  onDateChange,
  onOpenNewBooking,
  onOpenAdmin,
  onRefresh,
  isRefreshing = false,
  isAdminLoggedIn = false,
  isLoadingStats = false,
  availableRoomsRightNow = 6,
  activeRoomsCount = 6,
  totalRoomsCount = 6,
  bookingsCount = 0,
}: HeaderProps) {
  const isToday = isTodayDate(selectedDate);
  const maintenanceCount = Math.max(0, totalRoomsCount - activeRoomsCount);
  const mobileDateInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
      {!isSupabaseConfigured && (
        <div className="bg-amber-50 border-b border-amber-200 px-3 py-1 text-[11px] sm:text-xs text-amber-900 flex flex-wrap items-center justify-center gap-1.5 text-center">
          <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-200 text-amber-900">
            Demo Mode
          </span>
          <span className="hidden sm:inline">
            ยังไม่ได้ตั้งค่า{' '}
            <code className="font-mono font-semibold">VITE_SUPABASE_URL</code>{' '}
            และ{' '}
            <code className="font-mono font-semibold">
              VITE_SUPABASE_ANON_KEY
            </code>{' '}
            (PIN: <code className="font-mono font-semibold">1234</code> / Admin:{' '}
            <code className="font-mono font-semibold">9999</code>)
          </span>
          <span className="sm:hidden">
            ข้อมูลจำลอง (PIN:{' '}
            <code className="font-mono font-semibold">1234</code> / Admin:{' '}
            <code className="font-mono font-semibold">9999</code>)
          </span>
        </div>
      )}

      <div className="max-w-[1600px] mx-auto px-3 sm:px-6 py-2.5 md:py-3">
        {/* Top Row: Single Horizontal Row on Mobile (<768px) & Desktop */}
        <div className="flex items-center justify-between gap-2">
          {/* Brand Logo + Title */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <a
              href="https://portal.tpppack.com/"
              title="กลับหน้าหลัก TPP Portal"
              aria-label="กลับหน้าหลัก TPP Portal"
              className="shrink-0 cursor-pointer transition-opacity hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
            >
              <img
                src={`${import.meta.env.BASE_URL}logo.png`}
                alt="TPP Meet Logo"
                title="กลับหน้าหลัก TPP Portal"
                className="h-8 md:h-10 w-auto object-contain rounded-lg cursor-pointer"
              />
            </a>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base md:text-xl font-bold text-slate-900 tracking-tight truncate">
                <span className="md:hidden">จองห้องประชุม</span>
                <span className="hidden md:inline">
                  ระบบจองห้องประชุม (Meeting Room Booking)
                </span>
              </h1>
              <p className="text-xs text-slate-500 hidden md:block">
                คลิกช่องเวลาว่างบนตารางเพื่อจองทันที หรือคลิกรายการจองเพื่อดูรายละเอียด / แก้ไข / ยกเลิก
              </p>
            </div>
          </div>

          {/* Right Quick Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              title="รีเฟรชข้อมูลล่าสุด"
              aria-label="รีเฟรชข้อมูลล่าสุด"
              className="inline-flex items-center justify-center p-2 md:p-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`}
              />
            </button>

            {/* Kiosk link hidden on mobile (<768px), moved to footer & Admin Panel */}
            <Link
              to="/kiosk"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-400 text-sm font-medium transition-colors"
            >
              <Monitor className="w-4 h-4 text-slate-600 shrink-0" />
              <span>โหมดจอหน้าห้อง (Kiosk)</span>
            </Link>

            <button
              type="button"
              onClick={onOpenNewBooking}
              disabled={activeRoomsCount === 0}
              className="inline-flex items-center gap-1 md:gap-1.5 px-3 md:px-4 py-1.5 md:py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs md:text-sm font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Plus className="w-3.5 h-3.5 md:w-4 md:h-4 stroke-[2.5] shrink-0" />
              <span className="md:hidden">จอง</span>
              <span className="hidden md:inline">จองห้องประชุม</span>
            </button>

            {/* Compact, subtle Admin gear icon on the far right */}
            <button
              type="button"
              onClick={onOpenAdmin}
              title="ผู้ดูแลระบบ"
              aria-label="ผู้ดูแลระบบ"
              className="relative inline-flex items-center justify-center p-2 md:p-2.5 rounded-xl border border-slate-200/80 bg-white text-slate-400 hover:text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              {isAdminLoggedIn && (
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white absolute top-1.5 right-1.5"
                />
              )}
            </button>
          </div>
        </div>

        {/* MOBILE Date Navigation Bar (< 768px): [< | อ. 8 ธ.ค. 69 | >] [วันนี้] [ว่าง X/Y ห้อง] */}
        <div className="mt-2.5 pt-2 border-t border-slate-100 flex md:hidden flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            {/* Stepper with Clickable Thai Date Picker Trigger in Center */}
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                title="วันก่อนหน้า"
                aria-label="วันก่อนหน้า"
                onClick={() => onDateChange(subDays(selectedDate, 1))}
                className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-700 hover:bg-white active:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div
                onClick={() => {
                  try {
                    mobileDateInputRef.current?.showPicker?.();
                  } catch {
                    // Fallback handled by overlaid native input tap
                  }
                }}
                className="relative inline-flex items-center gap-1 px-2.5 h-7 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 font-bold text-xs whitespace-nowrap cursor-pointer"
              >
                <CalendarDays className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>{formatThaiMobileCompactDate(selectedDate)}</span>
                <input
                  ref={mobileDateInputRef}
                  type="date"
                  aria-label="เลือกวันที่ต้องการดูตารางห้องประชุม"
                  value={toDateInputValue(selectedDate)}
                  onChange={(e) => {
                    if (e.target.value) {
                      onDateChange(parseDateInputValue(e.target.value));
                    }
                  }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>

              <button
                type="button"
                title="วันถัดไป"
                aria-label="วันถัดไป"
                onClick={() => onDateChange(addDays(selectedDate, 1))}
                className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-700 hover:bg-white active:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Today Jump Button */}
            <button
              type="button"
              onClick={() => onDateChange(new Date())}
              className={`px-2.5 h-8 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                isToday
                  ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              วันนี้
            </button>
          </div>

          {/* Mobile Compact Room Availability Badge */}
          <span
            title={
              maintenanceCount > 0
                ? `เปิดใช้งาน ${activeRoomsCount} ห้อง (ปิดปรับปรุง ${maintenanceCount} ห้อง)`
                : 'จำนวนห้องประชุมที่ว่างในขณะนี้'
            }
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap ml-auto"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
            {isLoadingStats
              ? 'โหลด...'
              : isToday
                ? `ว่าง ${availableRoomsRightNow}/${activeRoomsCount} ห้อง`
                : `เปิดใช้ ${activeRoomsCount}/${totalRoomsCount} ห้อง`}
          </span>
        </div>

        {/* DESKTOP Date Navigation Bar (md: and above) */}
        <div className="hidden md:flex mt-3 pt-2.5 border-t border-slate-100 flex-wrap items-center justify-between gap-2.5">
          {/* Left Group: Stepper [< วันนี้ >] & Native Date Input */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                title="วันก่อนหน้า"
                aria-label="วันก่อนหน้า"
                onClick={() => onDateChange(subDays(selectedDate, 1))}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-700 hover:bg-white hover:shadow-2xs transition-all cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onDateChange(new Date())}
                className={`px-3 h-8 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                  isToday
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                วันนี้
              </button>

              <button
                type="button"
                title="วันถัดไป"
                aria-label="วันถัดไป"
                onClick={() => onDateChange(addDays(selectedDate, 1))}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-700 hover:bg-white hover:shadow-2xs transition-all cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="relative inline-flex items-center">
              <CalendarIcon className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 pointer-events-none" />
              <input
                type="date"
                aria-label="เลือกวันที่ต้องการดูตารางห้องประชุม"
                value={toDateInputValue(selectedDate)}
                onChange={(e) => {
                  if (e.target.value) {
                    onDateChange(parseDateInputValue(e.target.value));
                  }
                }}
                className="pl-8 pr-2.5 h-9 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 cursor-pointer"
              />
            </div>
          </div>

          {/* Right Group: Prominent Thai Date Pill + Compact Stats Pills */}
          <div className="flex flex-wrap items-center gap-2 justify-end">
            <div className="inline-flex items-center gap-2 bg-blue-50 border border-blue-200 px-3.5 py-1.5 rounded-xl">
              <CalendarDays className="w-5 h-5 text-blue-600 shrink-0" />
              <span className="text-lg md:text-xl font-bold text-blue-800 leading-tight">
                {formatThaiProminentDate(selectedDate)}
              </span>
            </div>

            <div className="inline-flex flex-wrap items-center gap-1.5">
              <span
                title={
                  maintenanceCount > 0
                    ? `เปิดใช้งาน ${activeRoomsCount} ห้อง (ปิดปรับปรุง ${maintenanceCount} ห้อง)`
                    : 'จำนวนห้องประชุมที่ว่างในขณะนี้'
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                {isLoadingStats
                  ? 'กำลังโหลด...'
                  : isToday
                    ? `ว่าง ${availableRoomsRightNow}/${activeRoomsCount} ห้อง`
                    : `เปิดใช้ ${activeRoomsCount}/${totalRoomsCount} ห้อง`}
              </span>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
                {isLoadingStats ? '...' : `จอง ${bookingsCount} รายการ`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
