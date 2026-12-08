import { format } from 'date-fns';
import {
  ChevronRight,
  Clock,
  Plus,
  Tv,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getRoomDayAvailability, isTodayDate } from '../lib/dateUtils';
import type { Booking, Room } from '../types/database';

interface MobileRoomListProps {
  rooms: Room[];
  bookings: Booking[];
  selectedDate: Date;
  isLoading?: boolean;
  onQuickBookRoom: (roomId: number, nextAvailableSlot: string) => void;
  onSelectBooking: (booking: Booking) => void;
}

export default function MobileRoomList({
  rooms,
  bookings,
  selectedDate,
  isLoading = false,
  onQuickBookRoom,
  onSelectBooking,
}: MobileRoomListProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  if (isLoading) {
    return (
      <div
        aria-busy="true"
        aria-label="กำลังโหลดรายการห้องประชุม"
        className="space-y-3.5"
      >
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
          >
            <div className="bg-slate-900 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="h-4 w-40 bg-slate-700 rounded animate-pulse" />
                <div className="h-5 w-20 bg-slate-800 rounded-full animate-pulse" />
              </div>
              <div className="h-3.5 w-52 bg-slate-800 rounded animate-pulse" />
            </div>
            <div className="p-3.5 space-y-2">
              <div className="h-10 bg-slate-100 rounded-xl animate-pulse" />
              <div className="h-8 bg-slate-50 rounded-xl animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const isToday = isTodayDate(selectedDate);
  const nowMs = now.getTime();

  return (
    <div className="space-y-3.5">
      {rooms.map((room) => {
        const isMaintenance = !room.is_active;
        const roomBookings = bookings
          .filter((b) => b.room_id === room.id && b.status === 'confirmed')
          .sort(
            (a, b) =>
              new Date(a.start_time).getTime() -
              new Date(b.start_time).getTime(),
          );

        const availability = getRoomDayAvailability(
          roomBookings,
          selectedDate,
          now,
        );

        return (
          <article
            key={room.id}
            className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
          >
            {/* Dark Slate Card Header with Left Room Color Accent */}
            <div
              style={{
                borderLeftColor: isMaintenance ? '#64748b' : room.color_code,
              }}
              className="bg-slate-900 text-white border-l-4 px-3.5 py-3 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 mt-1.5 ring-2 ring-white/15"
                    style={{
                      backgroundColor: isMaintenance
                        ? '#94a3b8'
                        : room.color_code,
                    }}
                  />
                  <h2
                    className={`font-bold text-sm leading-snug break-words ${
                      isMaintenance ? 'text-slate-400' : 'text-white'
                    }`}
                  >
                    {room.name}
                  </h2>
                </div>

                {/* Live Status Badge */}
                {isMaintenance ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40 shrink-0">
                    <Wrench className="w-3 h-3" />
                    ปิดปรับปรุง
                  </span>
                ) : isToday ? (
                  availability.isBusyNow && availability.busyUntilLabel ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-200 border border-rose-400/40 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
                      ไม่ว่างถึง {availability.busyUntilLabel}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      ว่างตอนนี้
                    </span>
                  )
                ) : roomBookings.length === 0 ? (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                    ว่างทั้งวัน
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-800 text-slate-300 border border-slate-700 shrink-0">
                    จอง {roomBookings.length} รายการ
                  </span>
                )}
              </div>

              {/* Capacity Pill & Equipment */}
              <div className="flex flex-wrap items-center gap-2 pl-4.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-800 text-slate-200 border border-slate-700 shrink-0">
                  <Users className="w-3 h-3 text-slate-400" />
                  {room.capacity} ที่นั่ง
                </span>

                {room.equipment && (
                  <span className="inline-flex items-center gap-1 text-xs text-slate-300 min-w-0">
                    <Tv className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{room.equipment}</span>
                  </span>
                )}
              </div>
            </div>

            {/* Chronological Bookings List inside Card */}
            {roomBookings.length > 0 && (
              <div className="divide-y divide-slate-100">
                {roomBookings.map((booking) => {
                  const start = new Date(booking.start_time);
                  const end = new Date(booking.end_time);
                  const isHappeningNow =
                    isToday &&
                    nowMs >= start.getTime() &&
                    nowMs < end.getTime();

                  return (
                    <button
                      key={booking.id}
                      type="button"
                      onClick={() => onSelectBooking(booking)}
                      className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2.5 transition-colors active:bg-slate-100 cursor-pointer ${
                        isHappeningNow ? 'bg-rose-50/50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md">
                            <Clock className="w-3 h-3 text-slate-500" />
                            {format(start, 'HH:mm')} - {format(end, 'HH:mm')}
                          </span>

                          {isHappeningNow && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-600 text-white">
                              กำลังใช้งาน
                            </span>
                          )}

                          <span
                            className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold text-white truncate max-w-[140px]"
                            style={{ backgroundColor: room.color_code }}
                          >
                            {booking.department}
                          </span>
                        </div>

                        <p className="text-sm font-bold text-slate-900 leading-snug break-words">
                          {booking.title}
                        </p>

                        <div className="flex items-center gap-1 text-xs text-slate-500">
                          <User className="w-3 h-3 shrink-0 text-slate-400" />
                          <span className="truncate">
                            {booking.booked_by}
                            {booking.phone_ext
                              ? ` (ต่อ ${booking.phone_ext})`
                              : ''}
                          </span>
                        </div>
                      </div>

                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quick Book Footer */}
            <div className="px-3.5 py-2.5 bg-slate-50/90 border-t border-slate-100 flex items-center justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                {isMaintenance ? (
                  <span className="text-xs font-medium text-amber-700">
                    ปิดปรับปรุงชั่วคราว (งดรับการจอง)
                  </span>
                ) : (
                  <p
                    className={`text-xs font-medium leading-relaxed break-words ${
                      availability.isFreeAllDay
                        ? 'text-emerald-700 font-semibold'
                        : availability.isFullyBooked
                          ? 'text-rose-600'
                          : 'text-slate-600'
                    }`}
                  >
                    {availability.freeSummary}
                  </p>
                )}
              </div>

              {!isMaintenance && (
                <button
                  type="button"
                  disabled={availability.isFullyBooked}
                  onClick={() =>
                    onQuickBookRoom(room.id, availability.nextAvailableSlot)
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-bold shadow-2xs transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>จองห้องนี้</span>
                </button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
