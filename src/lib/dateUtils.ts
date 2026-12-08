import { format, isSameDay } from 'date-fns';
import { th } from 'date-fns/locale';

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
