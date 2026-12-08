import { format, isSameDay } from 'date-fns';
import { Clock, Monitor, Plus, User } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminPanelModal from '../components/AdminPanelModal';
import AdminPinModal from '../components/AdminPinModal';
import BookingDetailModal from '../components/BookingDetailModal';
import BookingModal from '../components/BookingModal';
import Header from '../components/Header';
import MobileRoomList from '../components/MobileRoomList';
import TimelineGrid from '../components/TimelineGrid';
import ToastContainer, {
  type ToastItem,
  type ToastType,
} from '../components/ToastContainer';
import { getRoomDayAvailability, isTodayDate } from '../lib/dateUtils';
import {
  fetchBookingsByDate,
  fetchDepartments,
  fetchRooms,
  isAdminAuthenticated,
  subscribeToBookings,
} from '../lib/supabase';
import {
  DEFAULT_DEPARTMENTS,
  type Booking,
  type Room,
} from '../types/database';

export default function HomePage() {
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [rooms, setRooms] = useState<Room[]>([]);
  const [departmentNames, setDepartmentNames] = useState<string[]>([
    ...DEFAULT_DEPARTMENTS,
  ]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Booking Creation Modal State
  const [isBookingModalOpen, setIsBookingModalOpen] = useState<boolean>(false);
  const [prefillRoomId, setPrefillRoomId] = useState<number | undefined>(
    undefined,
  );
  const [prefillStartTime, setPrefillStartTime] = useState<string>('09:00');

  // Booking Detail, 1-Time Edit & PIN Cancellation Modal State
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);

  // Admin Auth & Panel Modal State
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(() =>
    isAdminAuthenticated(),
  );
  const [isAdminPinModalOpen, setIsAdminPinModalOpen] =
    useState<boolean>(false);
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState<boolean>(false);

  // Toast Notifications
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Keep a ref to selectedDate for realtime subscription callback
  const selectedDateRef = useRef<Date>(selectedDate);
  selectedDateRef.current = selectedDate;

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

  const loadRooms = useCallback(async () => {
    try {
      const roomsData = await fetchRooms();
      setRooms(roomsData);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'ไม่สามารถดึงข้อมูลห้องประชุมได้';
      setErrorMessage(msg);
    }
  }, []);

  const loadDepartments = useCallback(async () => {
    try {
      const list = await fetchDepartments(false);
      if (list.length > 0) {
        setDepartmentNames(list.map((d) => d.name));
      } else {
        setDepartmentNames([...DEFAULT_DEPARTMENTS]);
      }
    } catch {
      setDepartmentNames([...DEFAULT_DEPARTMENTS]);
    }
  }, []);

  const loadBookings = useCallback(async (date: Date, silent = false) => {
    if (!silent) {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setErrorMessage(null);

    try {
      const bookingsData = await fetchBookingsByDate(date);
      setBookings(bookingsData);
      setSelectedBooking((current) => {
        if (!current) return null;
        const stillExists = bookingsData.find((b) => b.id === current.id);
        return stillExists ?? null;
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'เกิดข้อผิดพลาดในการโหลดข้อมูลตารางห้องประชุม';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadRooms();
    void loadDepartments();
  }, [loadRooms, loadDepartments]);

  useEffect(() => {
    void loadBookings(selectedDate);
  }, [selectedDate, loadBookings]);

  // Supabase Realtime Subscription (and multi-tab BroadcastChannel sync in demo mode)
  useEffect(() => {
    const unsubscribe = subscribeToBookings(() => {
      void loadRooms();
      void loadDepartments();
      void loadBookings(selectedDateRef.current, true);
    });
    return unsubscribe;
  }, [loadBookings, loadRooms, loadDepartments]);

  const activeRooms = useMemo(
    () => rooms.filter((r) => r.is_active),
    [rooms],
  );

  const handleOpenNewBooking = () => {
    const now = new Date();
    let targetRoomId = activeRooms[0]?.id ?? rooms[0]?.id ?? 1;
    let targetSlot = '09:00';

    // Prefer an active room that currently has an available slot
    for (const r of activeRooms) {
      const rBookings = bookings.filter(
        (b) => b.room_id === r.id && b.status === 'confirmed',
      );
      const avail = getRoomDayAvailability(rBookings, selectedDate, now);
      if (!avail.isFullyBooked) {
        targetRoomId = r.id;
        targetSlot = avail.nextAvailableSlot;
        break;
      }
    }

    setPrefillRoomId(targetRoomId);
    setPrefillStartTime(targetSlot);
    setIsBookingModalOpen(true);
  };

  const handleSelectEmptySlot = (roomId: number, startTime: string) => {
    const targetRoom = rooms.find((r) => r.id === roomId);
    if (targetRoom && !targetRoom.is_active) {
      addToast('info', `${targetRoom.name} อยู่ระหว่างปิดปรับปรุงชั่วคราว`);
      return;
    }
    setPrefillRoomId(roomId);
    setPrefillStartTime(startTime);
    setIsBookingModalOpen(true);
  };

  const handleOpenAdmin = () => {
    if (isAdminAuthenticated()) {
      setIsAdminLoggedIn(true);
      setIsAdminPanelOpen(true);
    } else {
      setIsAdminPinModalOpen(true);
    }
  };

  const handleBookingCreated = (created: Booking) => {
    const bookedDate = new Date(created.start_time);
    addToast('success', `จองห้องประชุมสำเร็จ: "${created.title}"`);
    if (isSameDay(bookedDate, selectedDate)) {
      void loadBookings(selectedDate, true);
    } else {
      setSelectedDate(bookedDate);
    }
  };

  const handleBookingUpdated = (updated: Booking) => {
    const updatedDate = new Date(updated.start_time);
    addToast('success', `แก้ไขข้อมูลการจองสำเร็จ: "${updated.title}"`);
    if (isSameDay(updatedDate, selectedDate)) {
      void loadBookings(selectedDate, true);
    } else {
      setSelectedDate(updatedDate);
    }
  };

  const handleBookingCancelled = (cancelled: Booking) => {
    addToast('info', `ยกเลิกการจอง "${cancelled.title}" เรียบร้อยแล้ว`);
    void loadBookings(selectedDate, true);
  };

  const isViewingToday = isTodayDate(selectedDate);

  const availableRoomsRightNow = useMemo(() => {
    if (!isViewingToday || activeRooms.length === 0) return activeRooms.length;
    const nowMs = Date.now();
    const busyRoomIds = new Set(
      bookings
        .filter((b) => {
          if (b.status !== 'confirmed') return false;
          const s = new Date(b.start_time).getTime();
          const e = new Date(b.end_time).getTime();
          return nowMs >= s && nowMs < e;
        })
        .map((b) => b.room_id),
    );
    return activeRooms.filter((r) => !busyRoomIds.has(r.id)).length;
  }, [isViewingToday, activeRooms, bookings]);

  const roomsMap = useMemo(
    () => new Map(rooms.map((r) => [r.id, r])),
    [rooms],
  );

  const isAnyModalOpen =
    isBookingModalOpen ||
    Boolean(selectedBooking) ||
    isAdminPinModalOpen ||
    isAdminPanelOpen;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header
        selectedDate={selectedDate}
        onDateChange={setSelectedDate}
        onOpenNewBooking={handleOpenNewBooking}
        onOpenAdmin={handleOpenAdmin}
        onRefresh={() => {
          void loadRooms();
          void loadDepartments();
          void loadBookings(selectedDate, true);
        }}
        isRefreshing={isRefreshing}
        isAdminLoggedIn={isAdminLoggedIn}
        isLoadingStats={isLoading && rooms.length === 0}
        availableRoomsRightNow={availableRoomsRightNow}
        activeRoomsCount={activeRooms.length}
        totalRoomsCount={rooms.length || 6}
        bookingsCount={bookings.length}
      />

      <main className="flex-1 max-w-[1600px] w-full mx-auto px-3 sm:px-6 pt-3.5 pb-20 md:py-5 space-y-5">
        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800 flex items-center justify-between gap-3"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => void loadBookings(selectedDate)}
              className="px-3 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-900 text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              ลองอีกครั้ง
            </button>
          </div>
        )}

        {/* MOBILE VIEW (< 768px): Stacked Vertical Room Cards */}
        <div className="block md:hidden">
          <MobileRoomList
            rooms={rooms}
            bookings={bookings}
            selectedDate={selectedDate}
            isLoading={isLoading || rooms.length === 0}
            onQuickBookRoom={handleSelectEmptySlot}
            onSelectBooking={(booking) => setSelectedBooking(booking)}
          />
        </div>

        {/* DESKTOP VIEW (md: and above): 6-Room Horizontal Timeline Grid */}
        <div className="hidden md:block">
          <TimelineGrid
            rooms={rooms}
            bookings={bookings}
            selectedDate={selectedDate}
            isLoading={isLoading || rooms.length === 0}
            onSelectEmptySlot={handleSelectEmptySlot}
            onSelectBooking={(booking) => setSelectedBooking(booking)}
          />
        </div>

        {/* DESKTOP Daily Agenda List (hidden on mobile since MobileRoomList already shows per-room bookings) */}
        <section className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              สรุปรายการจองประจำวัน ({bookings.length} รายการ)
            </h2>
            <span className="text-xs text-slate-500">
              คลิกที่รายการเพื่อดูรายละเอียด แก้ไข (1 ครั้ง) หรือยกเลิกด้วยรหัส PIN
            </span>
          </div>

          {isLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-14 rounded-xl bg-slate-100 animate-pulse"
                />
              ))}
            </div>
          ) : bookings.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-slate-200 rounded-xl text-sm text-slate-500">
              ยังไม่มีรายการจองห้องประชุมในวันนี้ — คลิกช่องเวลาบนตารางหรือกดปุ่ม{' '}
              <button
                type="button"
                onClick={handleOpenNewBooking}
                disabled={activeRooms.length === 0}
                className="text-blue-600 font-semibold hover:underline cursor-pointer disabled:opacity-50"
              >
                + จองห้องประชุม
              </button>{' '}
              เพื่อเริ่มต้น
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {bookings.map((booking) => {
                const room = booking.rooms ?? roomsMap.get(booking.room_id);
                const color = room?.color_code ?? '#2563EB';
                const start = new Date(booking.start_time);
                const end = new Date(booking.end_time);

                return (
                  <button
                    key={booking.id}
                    type="button"
                    onClick={() => setSelectedBooking(booking)}
                    className="text-left p-3.5 rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-xs bg-white transition-all cursor-pointer flex items-start gap-3"
                  >
                    <span
                      className="w-1.5 self-stretch rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-xs font-bold truncate"
                          style={{ color }}
                        >
                          {room?.name ?? `ห้องประชุม #${booking.room_id}`}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-slate-600 shrink-0">
                          <Clock className="w-3 h-3" />
                          {format(start, 'HH:mm')}–{format(end, 'HH:mm')}
                        </span>
                      </div>

                      <h3 className="mt-1 text-sm font-bold text-slate-900 truncate">
                        {booking.title}
                      </h3>

                      <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold truncate max-w-[140px]">
                          {booking.department}
                        </span>
                        <span className="inline-flex items-center gap-1 truncate">
                          <User className="w-3 h-3 shrink-0" />
                          {booking.booked_by}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Mobile Sticky Bottom-Right Floating Action Button (FAB) */}
      {!isAnyModalOpen && (
        <button
          type="button"
          onClick={handleOpenNewBooking}
          disabled={activeRooms.length === 0}
          style={{
            bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))',
          }}
          className="md:hidden fixed right-4 z-30 inline-flex items-center gap-1.5 px-4 py-3 rounded-full bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-sm font-bold shadow-lg shadow-blue-600/35 transition-all cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>จองห้อง</span>
        </button>
      )}

      <footer className="border-t border-slate-200 bg-white py-4 px-4 sm:px-6 text-center text-xs text-slate-500 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
        <span>ระบบจองห้องประชุมออนไลน์ (TPP Meet) • รองรับ 6 ห้องประชุมแบบ Real-time</span>
        <Link
          to="/kiosk"
          className="inline-flex items-center gap-1 text-slate-600 hover:text-blue-600 font-medium underline-offset-2 hover:underline"
        >
          <Monitor className="w-3.5 h-3.5" />
          <span>โหมดจอหน้าห้อง (Kiosk)</span>
        </Link>
      </footer>

      <BookingModal
        isOpen={isBookingModalOpen}
        rooms={rooms}
        departments={departmentNames}
        initialRoomId={prefillRoomId}
        initialDate={selectedDate}
        initialStartTime={prefillStartTime}
        onClose={() => setIsBookingModalOpen(false)}
        onSuccess={handleBookingCreated}
      />

      <BookingDetailModal
        booking={selectedBooking}
        rooms={rooms}
        departments={departmentNames}
        onClose={() => setSelectedBooking(null)}
        onUpdated={handleBookingUpdated}
        onCancelled={handleBookingCancelled}
      />

      <AdminPinModal
        isOpen={isAdminPinModalOpen}
        onClose={() => setIsAdminPinModalOpen(false)}
        onAuthenticated={() => {
          setIsAdminLoggedIn(true);
          setIsAdminPinModalOpen(false);
          setIsAdminPanelOpen(true);
          addToast('success', 'เข้าสู่โหมดผู้ดูแลระบบเรียบร้อยแล้ว');
        }}
      />

      <AdminPanelModal
        isOpen={isAdminPanelOpen}
        rooms={rooms}
        onClose={() => setIsAdminPanelOpen(false)}
        onLogoutAdmin={() => {
          setIsAdminLoggedIn(false);
          setIsAdminPanelOpen(false);
          addToast('info', 'ออกจากเซสชันผู้ดูแลระบบแล้ว');
        }}
        onRoomsUpdated={loadRooms}
        onDepartmentsUpdated={loadDepartments}
        onNotify={addToast}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
