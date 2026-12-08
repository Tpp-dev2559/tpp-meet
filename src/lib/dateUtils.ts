import { format, isSameDay } from 'date-fns';
import { th } from 'date-fns/locale';
import type { Booking } from '../types/database';

export const WORK_START_HOUR = 8;
export const WORK_END_HOUR = 18;
export const SLOT_MINUTES = 30;
export const TOTAL_SLOTS =
  ((WORK_END_HOUR - WORK_START_HOUR) * 60) / SLOT_MINUTES; // 20 slots (08:00..17:30)

/**
 * Time slot start labels for timeline columns: ["08:00", "08:30", ..., "17:30"]
 */
export const TIMELINE_SLOTS: string[] = Array.from(
  { length: TOTAL_SLOTS },
  (_, idx) => {
    const totalMinutes = WORK_START_HOUR * 60 + idx * SLOT_MINUTES;
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  },
);

/**
 * Time points for form dropdowns: ["08:00", "08:30", ..., "18:00"]
 */
export const TIME_OPTIONS: string[] = [
  ...TIMELINE_SLOTS,
  `${String(WORK_END_HOUR).padStart(2, '0')}:00`,
];

/**
 * Format Date in Thai Buddhist year, e.g. "วันอังคารที่ 8 ธันวาคม 2569"
 */
export function formatThaiFullDate(date: Date): string {
  const prefix = format(date, 'EEEEที่ d MMMM', { locale: th });
  const buddhistYear = date.getFullYear() + 543;
  return `${prefix} ${buddhistYear}`;
}

/**
 * Format Date in prominent compact Thai Buddhist year, e.g. "อังคารที่ 8 ธันวาคม 2569"
 */
export function formatThaiProminentDate(date: Date): string {
  const prefix = format(date, 'EEEEที่ d MMMM', { locale: th }).replace(
    /^วัน/,
    '',
  );
  const buddhistYear = date.getFullYear() + 543;
  return `${prefix} ${buddhistYear}`;
}

/**
 * Format Date in short Thai Buddhist format, e.g. "7 ธ.ค. 2569"
 */
export function formatThaiShortDate(date: Date): string {
  const prefix = format(date, 'd MMM', { locale: th });
  const buddhistYear = date.getFullYear() + 543;
  return `${prefix} ${buddhistYear}`;
}

const THAI_SHORT_WEEKDAYS = [
  'อา.',
  'จ.',
  'อ.',
  'พ.',
  'พฤ.',
  'ศ.',
  'ส.',
] as const;

/**
 * Format Date in ultra-compact Thai mobile format, e.g. "อ. 8 ธ.ค. 69"
 */
export function formatThaiMobileCompactDate(date: Date): string {
  const weekday = THAI_SHORT_WEEKDAYS[date.getDay()];
  const dayMonth = format(date, 'd MMM', { locale: th });
  const shortBuddhistYear = String(date.getFullYear() + 543).slice(-2);
  return `${weekday} ${dayMonth} ${shortBuddhistYear}`;
}

/**
 * Format Date for native <input type="date" /> value: "YYYY-MM-DD"
 */
export function toDateInputValue(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

/**
 * Parse "YYYY-MM-DD" into local Date at midnight
 */
export function parseDateInputValue(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

/**
 * Combine "YYYY-MM-DD" and "HH:mm" into ISO string in local timezone
 */
export function combineDateAndTimeToIso(
  dateStr: string,
  timeStr: string,
): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
  return dt.toISOString();
}

/**
 * Given a start slot "HH:mm", compute default end time (+1 hour, capped at 18:00)
 */
export function getDefaultEndTime(startTime: string): string {
  const [hh, mm] = startTime.split(':').map(Number);
  const nextMinutes = Math.min(
    WORK_END_HOUR * 60,
    (hh || WORK_START_HOUR) * 60 + (mm || 0) + 60,
  );
  const endH = Math.floor(nextMinutes / 60);
  const endM = nextMinutes % 60;
  return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
}

export function isTodayDate(date: Date): boolean {
  return isSameDay(date, new Date());
}

export interface TimeRangeLabel {
  start: string;
  end: string;
}

export interface RoomDayAvailability {
  isBusyNow: boolean;
  busyUntilLabel: string | null;
  freeSummary: string;
  isFreeAllDay: boolean;
  isFullyBooked: boolean;
  nextAvailableSlot: string;
}

function minutesToTimeLabel(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function computeMergedBusyIntervals(
  roomBookings: Booking[],
  minMinute: number,
  maxMinute: number,
): Array<[number, number]> {
  const raw: Array<[number, number]> = [];
  for (const b of roomBookings) {
    if (b.status !== 'confirmed') continue;
    const sDate = new Date(b.start_time);
    const eDate = new Date(b.end_time);
    const sMin = Math.max(minMinute, sDate.getHours() * 60 + sDate.getMinutes());
    const eMin = Math.min(maxMinute, eDate.getHours() * 60 + eDate.getMinutes());
    if (eMin > sMin) {
      raw.push([sMin, eMin]);
    }
  }
  raw.sort((a, b) => a[0] - b[0]);

  const merged: Array<[number, number]> = [];
  for (const interval of raw) {
    if (merged.length === 0) {
      merged.push(interval);
    } else {
      const prev = merged[merged.length - 1];
      if (interval[0] <= prev[1]) {
        prev[1] = Math.max(prev[1], interval[1]);
      } else {
        merged.push(interval);
      }
    }
  }
  return merged;
}

function computeFreeIntervals(
  mergedBusy: Array<[number, number]>,
  fromMin: number,
  toMin: number,
): TimeRangeLabel[] {
  const free: TimeRangeLabel[] = [];
  let cursor = fromMin;

  for (const [bStart, bEnd] of mergedBusy) {
    if (bEnd <= cursor) continue;
    if (bStart > cursor) {
      free.push({
        start: minutesToTimeLabel(cursor),
        end: minutesToTimeLabel(bStart),
      });
    }
    cursor = Math.max(cursor, bEnd);
  }

  if (cursor < toMin) {
    free.push({
      start: minutesToTimeLabel(cursor),
      end: minutesToTimeLabel(toMin),
    });
  }

  return free;
}

export function getRoomDayAvailability(
  roomBookings: Booking[],
  selectedDate: Date,
  now: Date,
): RoomDayAvailability {
  const workStartMin = WORK_START_HOUR * 60; // 480 (08:00)
  const workEndMin = WORK_END_HOUR * 60; // 1080 (18:00)
  const isToday = isSameDay(selectedDate, now);
  const nowMs = now.getTime();

  const activeBooking = isToday
    ? (roomBookings.find((b) => {
        if (b.status !== 'confirmed') return false;
        const s = new Date(b.start_time).getTime();
        const e = new Date(b.end_time).getTime();
        return nowMs >= s && nowMs < e;
      }) ?? null)
    : null;

  const mergedBusy = computeMergedBusyIntervals(
    roomBookings,
    workStartMin,
    workEndMin,
  );

  const allDayFree = computeFreeIntervals(mergedBusy, workStartMin, workEndMin);
  const isFullyBooked = allDayFree.length === 0;

  const nowTotalMin = now.getHours() * 60 + now.getMinutes();
  const roundedNowSlot = Math.ceil(nowTotalMin / SLOT_MINUTES) * SLOT_MINUTES;
  const effectiveFromMin =
    isToday && roundedNowSlot > workStartMin && roundedNowSlot < workEndMin
      ? roundedNowSlot
      : workStartMin;

  const actionableFree = computeFreeIntervals(
    mergedBusy,
    effectiveFromMin,
    workEndMin,
  );

  const displayRanges = actionableFree.length > 0 ? actionableFree : allDayFree;
  const isFreeAllDay = mergedBusy.length === 0;

  let freeSummary: string;
  if (isFreeAllDay) {
    freeSummary = 'ว่างทั้งวัน';
  } else if (isFullyBooked) {
    freeSummary = 'เต็มทุกช่วงเวลา (08:00–18:00)';
  } else {
    freeSummary = `ว่าง ${displayRanges.map((r) => `${r.start}–${r.end}`).join(', ')}`;
  }

  const rawNextSlot =
    actionableFree[0]?.start ?? allDayFree[0]?.start ?? '09:00';
  const nextAvailableSlot = TIMELINE_SLOTS.includes(rawNextSlot)
    ? rawNextSlot
    : '09:00';

  return {
    isBusyNow: Boolean(activeBooking),
    busyUntilLabel: activeBooking
      ? format(new Date(activeBooking.end_time), 'HH:mm')
      : null,
    freeSummary,
    isFreeAllDay,
    isFullyBooked,
    nextAvailableSlot,
  };
}
