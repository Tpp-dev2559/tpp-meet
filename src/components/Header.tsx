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
import { Link } from 'react-router-dom';
import {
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

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
      {!isSupabaseConfigured && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-1.5 text-xs text-amber-900 flex flex-wrap items-center justify-center gap-2 text-center">
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-200 text-amber-900">
            Demo Mode
          </span>
          <span>
            ยังไม่ได้ตั้งค่า{' '}
            <code className="font-mono font-semibold">VITE_SUPABASE_URL</code>{' '}
            และ{' '}
            <code className="font-mono font-semibold">
              VITE_SUPABASE_ANON_KEY
            </code>{' '}
            (PIN ตัวอย่าง: <code className="font-mono font-semibold">1234</code>{' '}
            / Admin PIN: <code className="font-mono font-semibold">9999</code>)
          </span>
        </div>
      )}

      <div className="max-w-[1600px] mx-auto px-3.5 sm:px-6 py-3">
        {/* Top Row: Brand + Quick Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={`${import.meta.env.BASE_URL}logo.png`}
              alt="TPP Meet Logo"
              className="h-10 w-auto object-contain rounded-lg shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-bold text-slate-900 tracking-tight truncate">
                ระบบจองห้องประชุม (Meeting Room Booking)
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block">
                คลิกช่องเวลาว่างบนตารางเพื่อจองทันที หรือคลิกรายการจองเพื่อดูรายละเอียด / แก้ไข / ยกเลิก
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              title="รีเฟรชข้อมูลล่าสุด"
              aria-label="รีเฟรชข้อมูลล่าสุด"
              className="inline-flex items-center justify-center p-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`}
              />
            </button>

            <Link
              to="/kiosk"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-400 text-xs sm:text-sm font-medium transition-colors"
            >
              <Monitor className="w-4 h-4 text-slate-600 shrink-0" />
              <span>โหมดจอหน้าห้อง (Kiosk)</span>
            </Link>

            <button
              type="button"
              onClick={onOpenNewBooking}
              disabled={activeRoomsCount === 0}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Plus className="w-4 h-4 stroke-[2.5] shrink-0" />
              <span>จองห้องประชุม</span>
            </button>

            {/* Compact, subtle Admin gear icon on the far right */}
            <button
              type="button"
              onClick={onOpenAdmin}
              title="ผู้ดูแลระบบ"
              aria-label="ผู้ดูแลระบบ"
              className="relative inline-flex items-center justify-center p-2.5 rounded-xl border border-slate-200/80 bg-white text-slate-400 hover:text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors cursor-pointer ml-auto sm:ml-0.5"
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

        {/* Bottom Compact Toolbar: [< วันนี้ >] + Date Picker + Prominent Thai Date Badge + Inline Status Pills */}
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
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
                className={`px-3 h-8 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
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
                className="pl-8 pr-2.5 h-9 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 cursor-pointer"
              />
            </div>
          </div>

          {/* Right/Center Group: Prominent Thai Date Pill + Compact Stats Pills */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
            {/* Prominent Selected Thai Buddhist Date Display */}
            <div className="inline-flex items-center gap-2 bg-blue-50 border border-blue-200 px-3.5 py-1.5 rounded-xl max-w-full">
              <CalendarDays className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600 shrink-0" />
              <span className="text-base sm:text-lg md:text-xl font-bold text-blue-800 leading-tight truncate">
                {formatThaiProminentDate(selectedDate)}
              </span>
            </div>

            {/* Compact Inline Status Pills */}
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
