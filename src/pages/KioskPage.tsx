import { format } from 'date-fns';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  Maximize2,
  Minimize2,
  Phone,
  Plus,
  Radio,
  Tv,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import BookingModal from '../components/BookingModal';
import ToastContainer, {
  type ToastItem,
  type ToastType,
} from '../components/ToastContainer';
import {
  WORK_END_HOUR,
  WORK_START_HOUR,
  formatThaiFullDate,
} from '../lib/dateUtils';
import {
  fetchBookingsByDate,
  fetchRooms,
  isSupabaseConfigured,
  subscribeToBookings,
} from '../lib/supabase';
import type { Booking, Room } from '../types/database';

const KIOSK_ROOM_STORAGE_KEY = 'tpp_meet_kiosk_room_id';

function formatCountdownThai(targetEnd: Date, now: Date): string {
  const diffSeconds = Math.max(
    0,
    Math.floor((targetEnd.getTime() - now.getTime()) / 1000),
  );
  const hours = Math.floor(diffSeconds / 3600);
  const minutes = Math.floor((diffSeconds % 3600) / 60);
  const seconds = diffSeconds % 60;

  if (hours > 0) {
    return `เหลือเวลาอีก ${hours} ชม. ${minutes} นาที`;
  }
  if (minutes > 0) {
    return `เหลือเวลาอีก ${minutes} นาที ${String(seconds).padStart(2, '0')} วินาที`;
  }
  return `กำลังจะสิ้นสุดใน ${seconds} วินาที`;
}

function getNearestHalfHourSlot(now: Date): string {
  const h = now.getHours();
  const m = now.getMinutes();
  const totalMinutes = h * 60 + m;
  const rounded = Math.ceil(totalMinutes / 30) * 30;
  const clamped = Math.min(
    (WORK_END_HOUR - 1) * 60 + 30,
    Math.max(WORK_START_HOUR * 60, rounded),
  );
  const slotH = Math.floor(clamped / 60);
  const slotM = clamped % 60;
  return `${String(slotH).padStart(2, '0')}:${String(slotM).padStart(2, '0')}`;
}

export default function KioskPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [now, setNow] = useState<Date>(() => new Date());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isQuickBookOpen, setIsQuickBookOpen] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const initialRoomId = useMemo(() => {
    const queryRoom = Number(searchParams.get('room'));
    if (Number.isInteger(queryRoom) && queryRoom >= 1) {
      return queryRoom;
    }
    try {
      const saved = Number(localStorage.getItem(KIOSK_ROOM_STORAGE_KEY));
      if (Number.isInteger(saved) && saved >= 1) {
        return saved;
      }
    } catch {
      // Ignore storage error
    }
    return 1;
  }, [searchParams]);

  const [selectedRoomId, setSelectedRoomId] = useState<number>(initialRoomId);

  const addToast = useCallback((type: ToastType, message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleRoomChange = (newRoomId: number) => {
    setSelectedRoomId(newRoomId);
    setSearchParams({ room: String(newRoomId) }, { replace: true });
    try {
      localStorage.setItem(KIOSK_ROOM_STORAGE_KEY, String(newRoomId));
    } catch {
      // Ignore storage error
    }
  };

  // Sync URL query param on initial load if missing
  useEffect(() => {
    if (!searchParams.get('room')) {
      setSearchParams({ room: String(selectedRoomId) }, { replace: true });
    }
  }, [searchParams, selectedRoomId, setSearchParams]);

  // Live 1-second digital clock
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Track browser fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen permission errors
    }
  };

  const todayKey = format(now, 'yyyy-MM-dd');

  const loadKioskData = useCallback(async (silent = false) => {
    if (!silent) {
      setIsLoading(true);
    }
    try {
      const [roomsData, bookingsData] = await Promise.all([
        fetchRooms(),
        fetchBookingsByDate(new Date()),
      ]);
      setRooms(roomsData);
      setBookings(bookingsData);
    } catch {
      // Keep displaying existing schedule if transient network hiccup occurs on tablet
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadKioskData();
  }, [todayKey, loadKioskData]);

  useEffect(() => {
    const unsubscribe = subscribeToBookings(() => {
      void loadKioskData(true);
    });
    return unsubscribe;
  }, [loadKioskData]);

  const activeRoom =
    rooms.find((r) => r.id === selectedRoomId) ?? rooms[0] ?? null;

  const isMaintenance = activeRoom ? !activeRoom.is_active : false;

  const roomBookings = useMemo(() => {
    if (!activeRoom) return [];
    return bookings
      .filter((b) => b.room_id === activeRoom.id && b.status === 'confirmed')
      .sort(
        (a, b) =>
          new Date(a.start_time).getTime() - new Date(b.start_time).getTime(),
      );
  }, [bookings, activeRoom]);

  const nowMs = now.getTime();

  const currentBooking = useMemo(
    () =>
      roomBookings.find((b) => {
        const s = new Date(b.start_time).getTime();
        const e = new Date(b.end_time).getTime();
        return nowMs >= s && nowMs < e;
      }) ?? null,
    [roomBookings, nowMs],
  );

  const upcomingBookings = useMemo(
    () =>
      roomBookings.filter((b) => new Date(b.start_time).getTime() > nowMs),
    [roomBookings, nowMs],
  );

  const remainingSchedule = useMemo(
    () => roomBookings.filter((b) => new Date(b.end_time).getTime() > nowMs),
    [roomBookings, nowMs],
  );

  const nextBooking = upcomingBookings[0] ?? null;
  const isInUse = Boolean(currentBooking);

  const progressPercent = useMemo(() => {
    if (!currentBooking) return 0;
    const s = new Date(currentBooking.start_time).getTime();
    const e = new Date(currentBooking.end_time).getTime();
    if (e <= s) return 100;
    return Math.min(100, Math.max(0, ((nowMs - s) / (e - s)) * 100));
  }, [currentBooking, nowMs]);

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col selection:bg-blue-500 selection:text-white">
      {/* Top Bar */}
      <header className="bg-slate-900/90 border-b border-slate-800 px-4 sm:px-8 py-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          {/* Room Selector */}
          <div className="flex items-center gap-3">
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
                className="h-11 w-auto object-contain rounded-lg cursor-pointer"
              />
            </a>

            <div>
              <div className="flex items-center gap-2">
                <label htmlFor="kiosk-room-select" className="sr-only">
                  เลือกห้องประชุมสำหรับแสดงหน้าจอ Kiosk
                </label>
                <select
                  id="kiosk-room-select"
                  value={activeRoom?.id ?? selectedRoomId}
                  onChange={(e) => handleRoomChange(Number(e.target.value))}
                  className="bg-slate-800 hover:bg-slate-750 border border-slate-700 text-white font-bold text-base sm:text-lg rounded-xl px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  {rooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.name}
                      {!room.is_active ? ' (ปิดปรับปรุง)' : ''}
                    </option>
                  ))}
                </select>

                {!isSupabaseConfigured && (
                  <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    Demo Mode
                  </span>
                )}
              </div>

              {activeRoom && (
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    ความจุ {activeRoom.capacity} ที่นั่ง
                  </span>
                  {activeRoom.equipment && (
                    <span className="inline-flex items-center gap-1">
                      <Tv className="w-3.5 h-3.5" />
                      {activeRoom.equipment}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Live Digital Clock & Navigation */}
          <div className="flex items-center gap-4 ml-auto">
            <div className="text-right">
              <div className="font-mono text-2xl sm:text-3xl font-bold tracking-wider text-white leading-none">
                {format(now, 'HH:mm:ss')}
              </div>
              <div className="text-xs text-slate-400 mt-1">
                {formatThaiFullDate(now)}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                title={isFullscreen ? 'ออกจากโหมดเต็มจอ' : 'แสดงเต็มหน้าจอ'}
                className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>

              <Link
                to="/"
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sm font-medium text-slate-200 hover:text-white transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>กลับหน้าหลัก</span>
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 flex flex-col gap-6">
        {isLoading ? (
          <div className="flex-1 rounded-3xl bg-slate-900 border border-slate-800 p-10 animate-pulse flex flex-col justify-center items-center gap-4 min-h-[320px]">
            <div className="h-10 w-48 bg-slate-800 rounded-full" />
            <div className="h-14 w-80 bg-slate-800 rounded-2xl" />
            <div className="h-6 w-64 bg-slate-800 rounded-xl" />
          </div>
        ) : isMaintenance ? (
          /* AMBER STATUS CARD: MAINTENANCE */
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-600 via-amber-700 to-stone-900 border border-amber-400/40 shadow-2xl p-6 sm:p-10 flex flex-col justify-between min-h-[320px]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/15 backdrop-blur-xs border border-white/25">
                <Wrench className="w-5 h-5 text-white" />
                <span className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  ปิดปรับปรุง / MAINTENANCE
                </span>
              </div>
            </div>

            <div className="my-6">
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
                ห้องประชุมปิดปรับปรุงชั่วคราว
              </h1>
              <p className="mt-3 text-lg sm:text-2xl text-amber-100 font-medium">
                งดให้บริการจองและใช้งานชั่วคราว กรุณาเลือกใช้ห้องประชุมอื่น
              </p>
            </div>

            <div className="text-sm text-amber-100/85">
              ติดต่อผู้ดูแลระบบหรือฝ่ายธุรการหากต้องการสอบถามกำหนดการเปิดให้บริการ
            </div>
          </section>
        ) : isInUse && currentBooking ? (
          /* RED STATUS CARD: IN USE */
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-rose-600 via-rose-700 to-red-900 border border-rose-400/40 shadow-2xl p-6 sm:p-10 flex flex-col justify-between min-h-[320px]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/15 backdrop-blur-xs border border-white/25">
                <Radio className="w-5 h-5 text-white animate-pulse" />
                <span className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  กำลังใช้งาน / IN USE
                </span>
              </div>

              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/25 text-rose-100 text-sm sm:text-base font-semibold">
                <Clock className="w-4 h-4" />
                <span>
                  {formatCountdownThai(new Date(currentBooking.end_time), now)}
                </span>
              </div>
            </div>

            <div className="my-6">
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight break-words">
                {currentBooking.title}
              </h1>

              <div className="mt-4 flex flex-wrap items-center gap-3 text-rose-100 text-sm sm:text-lg">
                <span className="inline-flex items-center px-3 py-1 rounded-lg bg-white/20 font-bold text-white">
                  {currentBooking.department}
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <User className="w-4 h-4 sm:w-5 sm:h-5 opacity-85" />
                  {currentBooking.booked_by}
                </span>
                {currentBooking.phone_ext && (
                  <span className="inline-flex items-center gap-1.5 font-medium opacity-90">
                    <Phone className="w-4 h-4 opacity-85" />
                    ต่อ {currentBooking.phone_ext}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-sm sm:text-base font-semibold text-rose-100">
                <span>
                  เวลาประชุม:{' '}
                  {format(new Date(currentBooking.start_time), 'HH:mm')} –{' '}
                  {format(new Date(currentBooking.end_time), 'HH:mm')} น.
                </span>
                <span>{Math.round(progressPercent)}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-black/30 overflow-hidden">
                <div
                  className="h-full bg-white rounded-full transition-all duration-1000"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </section>
        ) : (
          /* GREEN STATUS CARD: AVAILABLE */
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-900 border border-emerald-400/40 shadow-2xl p-6 sm:p-10 flex flex-col justify-between min-h-[320px]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/15 backdrop-blur-xs border border-white/25">
                <CheckCircle2 className="w-5 h-5 text-white" />
                <span className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                  ว่าง / AVAILABLE
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsQuickBookOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-emerald-900 hover:bg-emerald-50 font-bold text-sm shadow-md transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>จองห้องนี้ทันที</span>
              </button>
            </div>

            <div className="my-6">
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
                ห้องประชุมพร้อมใช้งาน
              </h1>
              <p className="mt-3 text-lg sm:text-2xl text-emerald-100 font-medium">
                {nextBooking
                  ? `ว่างจนถึงเวลา ${format(new Date(nextBooking.start_time), 'HH:mm')} น.`
                  : 'ว่างตลอดทั้งวันนี้'}
              </p>
            </div>

            {nextBooking ? (
              <div className="rounded-2xl bg-black/20 border border-white/15 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm text-emerald-50">
                <span>
                  <strong>คิวถัดไป:</strong> {nextBooking.title} (
                  {nextBooking.department})
                </span>
                <span className="font-mono font-bold">
                  {format(new Date(nextBooking.start_time), 'HH:mm')} –{' '}
                  {format(new Date(nextBooking.end_time), 'HH:mm')} น.
                </span>
              </div>
            ) : (
              <div className="text-sm text-emerald-100/85">
                ไม่มีคิวจองเพิ่มเติมสำหรับวันนี้ สามารถกดปุ่ม &ldquo;จองห้องนี้ทันที&rdquo; เพื่อเข้าใช้งานได้
              </div>
            )}
          </section>
        )}

        {/* Bottom List: Today's Remaining Schedule for this Room */}
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-5 h-5 text-blue-400" />
              <h2 className="text-base sm:text-lg font-bold text-white">
                ตารางการใช้ห้องที่เหลือในวันนี้ ({remainingSchedule.length}{' '}
                รายการ)
              </h2>
            </div>
            <span className="text-xs text-slate-400">
              อัปเดตอัตโนมัติแบบ Real-time
            </span>
          </div>

          {remainingSchedule.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-sm border border-dashed border-slate-800 rounded-xl">
              ไม่มีรายการจองห้องประชุมที่เหลือสำหรับวันนี้
            </div>
          ) : (
            <div className="divide-y divide-slate-800">
              {remainingSchedule.map((item) => {
                const start = new Date(item.start_time);
                const end = new Date(item.end_time);
                const activeNow =
                  nowMs >= start.getTime() && nowMs < end.getTime();

                return (
                  <div
                    key={item.id}
                    className={`py-3.5 px-3 rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 transition-colors ${
                      activeNow
                        ? 'bg-rose-950/40 border border-rose-800/50 my-1'
                        : ''
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                      <div className="font-mono text-sm sm:text-base font-bold text-slate-200 shrink-0">
                        {format(start, 'HH:mm')} – {format(end, 'HH:mm')}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm sm:text-base text-white truncate">
                            {item.title}
                          </span>
                          {activeNow && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500 text-white">
                              กำลังประชุม
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          แผนก {item.department} • ผู้จอง: {item.booked_by}
                          {item.phone_ext ? ` (โทร. ${item.phone_ext})` : ''}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Optional Quick Booking Modal directly on Kiosk */}
      <BookingModal
        isOpen={isQuickBookOpen}
        rooms={rooms}
        initialRoomId={activeRoom?.id ?? selectedRoomId}
        initialDate={now}
        initialStartTime={getNearestHalfHourSlot(now)}
        onClose={() => setIsQuickBookOpen(false)}
        onSuccess={(created) => {
          addToast('success', `จองห้องสำเร็จ: "${created.title}"`);
          void loadKioskData(true);
        }}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
