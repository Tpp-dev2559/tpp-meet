import { format } from 'date-fns';
import { Clock, Plus, Tv, Users, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  SLOT_MINUTES,
  TIMELINE_SLOTS,
  TOTAL_SLOTS,
  WORK_END_HOUR,
  WORK_START_HOUR,
  isTodayDate,
} from '../lib/dateUtils';
import type { Booking, Room } from '../types/database';

interface TimelineGridProps {
  rooms: Room[];
  bookings: Booking[];
  selectedDate: Date;
  isLoading?: boolean;
  onSelectEmptySlot: (roomId: number, startTime: string) => void;
  onSelectBooking: (booking: Booking) => void;
}

const TOTAL_WORK_MINUTES = (WORK_END_HOUR - WORK_START_HOUR) * 60; // 600 minutes (08:00 - 18:00)

function getMinutesSinceStartOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) {
    return `rgba(37, 99, 235, ${alpha})`;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function TimelineGrid({
  rooms,
  bookings,
  selectedDate,
  isLoading = false,
  onSelectEmptySlot,
  onSelectBooking,
}: TimelineGridProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const isToday = isTodayDate(selectedDate);
  const currentMinutes = getMinutesSinceStartOfDay(now);
  const workStartMinutes = WORK_START_HOUR * 60;
  const workEndMinutes = WORK_END_HOUR * 60;

  const showLiveIndicator =
    isToday &&
    currentMinutes >= workStartMinutes &&
    currentMinutes <= workEndMinutes;

  const livePercent = showLiveIndicator
    ? ((currentMinutes - workStartMinutes) / TOTAL_WORK_MINUTES) * 100
    : 0;

  if (isLoading) {
    return (
      <div
        aria-busy="true"
        aria-label="กำลังโหลดตารางการใช้ห้องประชุม"
        className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
      >
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-4">
          <div className="h-4 w-52 bg-slate-200 rounded animate-pulse" />
          <div className="hidden sm:flex items-center gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-3.5 w-24 bg-slate-200 rounded animate-pulse"
              />
            ))}
          </div>
        </div>
        <div>
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="flex items-stretch">
              <div className="w-[220px] md:w-[250px] shrink-0 bg-slate-900 border-b border-slate-800 p-4 space-y-2.5">
                <div className="h-4 w-36 bg-slate-700 rounded animate-pulse" />
                <div className="h-3 w-28 bg-slate-800 rounded animate-pulse" />
              </div>
              <div className="flex-1 p-4 border-b border-slate-100">
                <div className="h-16 bg-slate-100/80 rounded-xl animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Legend & Quick Info Bar */}
      <div className="px-4 sm:px-6 py-3 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <span className="font-semibold text-slate-700">
            เวลาทำการ: 08:00 – 18:00 น. (ช่องละ 30 นาที)
          </span>
          {showLiveIndicator && (
            <span className="inline-flex items-center gap-1.5 text-rose-600 font-semibold">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
              ขณะนี้ {format(now, 'HH:mm')} น.
            </span>
          )}
        </div>
        <div className="hidden md:flex flex-wrap items-center gap-3">
          {rooms.map((room) => (
            <span
              key={room.id}
              className={`inline-flex items-center gap-1.5 ${
                room.is_active ? '' : 'opacity-55'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{
                  backgroundColor: room.is_active ? room.color_code : '#94a3b8',
                }}
              />
              <span className="text-slate-700 font-medium">
                {room.name}
                {!room.is_active ? ' (ปิดปรับปรุง)' : ''}
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* Scrollable Timeline Container */}
      <div className="overflow-x-auto">
        <div className="min-w-[1020px] lg:min-w-[1180px]">
          {/* Header Row: Dark Slate Top-Left Cell + 20 half-hour time columns */}
          <div className="flex">
            <div className="w-[220px] md:w-[250px] shrink-0 sticky left-0 z-20 bg-slate-950 text-white border-b border-r border-slate-800 px-3.5 md:px-4 py-3 flex items-center justify-between">
              <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-white">
                ห้องประชุม
              </span>
              <span className="text-[11px] text-slate-400 font-medium">
                {bookings.length} รายการ
              </span>
            </div>

            <div className="flex-1 relative bg-slate-50 border-b border-slate-200">
              <div
                className="grid"
                style={{
                  gridTemplateColumns: `repeat(${TOTAL_SLOTS}, minmax(0, 1fr))`,
                }}
              >
                {TIMELINE_SLOTS.map((slot, index) => {
                  const isFullHour = slot.endsWith(':00');
                  return (
                    <div
                      key={slot}
                      className={`py-3 px-0.5 sm:px-1 border-r border-slate-200/70 last:border-r-0 text-left select-none ${
                        isFullHour ? 'bg-slate-50' : 'bg-slate-50/40'
                      }`}
                    >
                      <span
                        className={`block pl-1 text-[10px] sm:text-[11px] leading-none ${
                          isFullHour
                            ? 'font-bold text-slate-700'
                            : 'font-medium text-slate-400'
                        }`}
                      >
                        {slot}
                      </span>
                      {index === TOTAL_SLOTS - 1 && (
                        <span className="sr-only">ถึง 18:00</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Room Rows */}
          <div className="relative">
            {rooms.map((room, rowIndex) => {
              const isMaintenance = !room.is_active;
              const isLastRow = rowIndex === rooms.length - 1;
              const roomBookings = bookings.filter(
                (b) => b.room_id === room.id && b.status === 'confirmed',
              );

              return (
                <div
                  key={room.id}
                  className={`flex items-stretch group/row transition-colors ${
                    isMaintenance
                      ? 'bg-slate-100/80'
                      : 'hover:bg-slate-50/40'
                  }`}
                >
                  {/* Sticky Dark Slate Navy Left Column: Room Info */}
                  <div
                    style={{
                      borderLeftColor: isMaintenance
                        ? '#64748b'
                        : room.color_code,
                    }}
                    className={`w-[220px] md:w-[250px] shrink-0 sticky left-0 z-20 bg-slate-900 group-hover/row:bg-slate-800/95 border-l-4 border-r border-r-slate-800 ${
                      isLastRow ? '' : 'border-b border-b-slate-800'
                    } px-3 md:px-4 py-3 flex flex-col justify-center gap-1.5 transition-colors shadow-[2px_0_8px_rgba(15,23,42,0.08)]`}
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
                          className={`font-semibold text-xs sm:text-sm leading-snug line-clamp-2 break-words ${
                            isMaintenance ? 'text-slate-400' : 'text-white'
                          }`}
                          title={room.name}
                        >
                          {room.name}
                        </h2>
                      </div>

                      {isMaintenance ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40 shrink-0">
                          <Wrench className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                          ปิดปรับปรุง
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-semibold bg-slate-800 text-slate-200 border border-slate-700 shrink-0">
                          <Users className="w-3 h-3 text-slate-400" />
                          {room.capacity} ที่นั่ง
                        </span>
                      )}
                    </div>

                    {isMaintenance ? (
                      <div className="flex items-center gap-1 text-[11px] font-medium text-amber-300/90 pl-4.5">
                        ปิดปรับปรุง (Maintenance)
                      </div>
                    ) : (
                      room.equipment && (
                        <div
                          className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-300 truncate pl-4.5"
                          title={`อุปกรณ์: ${room.equipment}`}
                        >
                          <Tv className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{room.equipment}</span>
                        </div>
                      )
                    )}
                  </div>

                  {/* Right Timeline Area */}
                  <div
                    className={`flex-1 relative min-h-24 ${
                      isLastRow ? '' : 'border-b border-slate-200'
                    }`}
                  >
                    {/* Interactive 30-min Background Slots */}
                    <div
                      className="grid h-full min-h-24"
                      style={{
                        gridTemplateColumns: `repeat(${TOTAL_SLOTS}, minmax(0, 1fr))`,
                      }}
                    >
                      {TIMELINE_SLOTS.map((slot) => {
                        const isFullHour = slot.endsWith(':00');

                        if (isMaintenance) {
                          return (
                            <div
                              key={slot}
                              title={`${room.name} — ปิดปรับปรุง (Maintenance)`}
                              className={`h-full border-r last:border-r-0 bg-slate-100/90 cursor-not-allowed ${
                                isFullHour
                                  ? 'border-slate-200/80'
                                  : 'border-slate-200/40'
                              }`}
                            />
                          );
                        }

                        return (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => onSelectEmptySlot(room.id, slot)}
                            title={`จอง ${room.name} เวลา ${slot} น.`}
                            className={`group/slot relative h-full border-r last:border-r-0 transition-colors cursor-pointer focus:outline-none focus:bg-blue-50/70 hover:bg-blue-50/60 ${
                              isFullHour
                                ? 'border-slate-200/80'
                                : 'border-slate-100'
                            }`}
                          >
                            <span className="opacity-0 group-hover/slot:opacity-100 transition-opacity inset-0 absolute flex flex-col items-center justify-center pointer-events-none">
                              <span className="inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-blue-600 text-white shadow-xs">
                                <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                              </span>
                              <span className="mt-0.5 text-[10px] font-semibold text-blue-700 bg-white/90 px-1 rounded">
                                {slot}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Maintenance Banner Overlay across Timeline Row */}
                    {isMaintenance && (
                      <div className="absolute inset-0 z-12 pointer-events-none flex items-center justify-center bg-[repeating-linear-gradient(-45deg,rgba(241,245,249,0.65),rgba(241,245,249,0.65)_12px,rgba(226,232,240,0.65)_12px,rgba(226,232,240,0.65)_24px)]">
                        <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-50/95 border border-amber-300 text-amber-900 text-xs font-bold shadow-2xs">
                          <Wrench className="w-3.5 h-3.5 text-amber-700" />
                          <span>
                            ปิดปรับปรุง (Maintenance) — งดรับการจองชั่วคราว
                          </span>
                        </span>
                      </div>
                    )}

                    {/* Live Current Time Vertical Indicator */}
                    {showLiveIndicator && (
                      <div
                        className="absolute top-0 bottom-0 z-15 pointer-events-none"
                        style={{ left: `${livePercent}%` }}
                      >
                        <div className="w-0.5 h-full bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.6)]" />
                      </div>
                    )}

                    {/* Confirmed Booking Blocks */}
                    {roomBookings.map((booking) => {
                      const startDate = new Date(booking.start_time);
                      const endDate = new Date(booking.end_time);

                      const startMin =
                        startDate.getHours() * 60 + startDate.getMinutes();
                      const endMin =
                        endDate.getHours() * 60 + endDate.getMinutes();

                      const clampedStart = Math.max(workStartMinutes, startMin);
                      const clampedEnd = Math.min(workEndMinutes, endMin);

                      if (clampedEnd <= clampedStart) {
                        return null;
                      }

                      const leftPercent =
                        ((clampedStart - workStartMinutes) /
                          TOTAL_WORK_MINUTES) *
                        100;
                      const widthPercent =
                        ((clampedEnd - clampedStart) / TOTAL_WORK_MINUTES) *
                        100;

                      const durationSlots =
                        (clampedEnd - clampedStart) / SLOT_MINUTES;
                      const isCompact = durationSlots <= 1;

                      const timeLabel = `${format(startDate, 'HH:mm')} - ${format(endDate, 'HH:mm')}`;

                      return (
                        <button
                          key={booking.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectBooking(booking);
                          }}
                          title={`${booking.title}\nแผนก: ${booking.department} (${booking.booked_by})\nเวลา: ${timeLabel} น.`}
                          style={{
                            left: `calc(${leftPercent}% + 2px)`,
                            width: `calc(${widthPercent}% - 4px)`,
                            backgroundColor: hexToRgba(room.color_code, 0.14),
                            borderColor: hexToRgba(room.color_code, 0.45),
                            borderLeftColor: room.color_code,
                          }}
                          className="absolute top-1.5 bottom-1.5 z-13 rounded-lg border border-l-4 px-2 py-1.5 text-left overflow-hidden shadow-2xs hover:shadow-md hover:brightness-98 transition-all cursor-pointer flex flex-col justify-between"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-bold text-xs leading-snug truncate text-slate-900">
                                {booking.title}
                              </span>
                            </div>

                            {!isCompact && (
                              <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
                                <span
                                  className="inline-block px-1.5 py-0.2 rounded text-[10px] font-semibold text-white truncate max-w-[110px]"
                                  style={{ backgroundColor: room.color_code }}
                                >
                                  {booking.department}
                                </span>
                                <span className="text-[11px] text-slate-700 font-medium truncate">
                                  {booking.booked_by}
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-600 truncate">
                            <Clock className="w-3 h-3 shrink-0 opacity-75" />
                            <span className="truncate">{timeLabel}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mobile Scroll Hint */}
      <div className="md:hidden px-4 py-2 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 text-center">
        เลื่อนตารางไปทางซ้าย–ขวาเพื่อดูช่วงเวลาทั้งหมด หรือแตะช่องว่างเพื่อจองห้องประชุม
      </div>
    </div>
  );
}
