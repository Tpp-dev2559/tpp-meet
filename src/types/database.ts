export interface Room {
  id: number;
  name: string;
  capacity: number;
  equipment: string | null;
  color_code: string;
  is_active: boolean;
}

export interface UpdateRoomPayload {
  name: string;
  capacity: number;
  equipment: string | null;
  color_code: string;
  is_active: boolean;
}

export type BookingStatus = 'confirmed' | 'cancelled';

export interface Booking {
  id: string;
  room_id: number;
  title: string;
  department: string;
  booked_by: string;
  phone_ext: string | null;
  pin_code: string;
  start_time: string;
  end_time: string;
  status: BookingStatus;
  edit_count: number;
  created_at: string;
  rooms?: Room;
}

export interface CreateBookingPayload {
  room_id: number;
  title: string;
  department: string;
  booked_by: string;
  phone_ext?: string | null;
  pin_code: string;
  start_time: string;
  end_time: string;
}

export interface UpdateBookingPayload {
  room_id: number;
  title: string;
  department: string;
  booked_by: string;
  phone_ext?: string | null;
  start_time: string;
  end_time: string;
}

export interface DepartmentRecord {
  id: number;
  name: string;
  sort_order: number;
  is_active: boolean;
}

export interface AppSetting {
  key: string;
  value: string | null;
}

export interface TelegramSettings {
  telegram_bot_token: string;
  telegram_chat_id: string;
}

export const DEFAULT_DEPARTMENTS = [
  'IT',
  'QA / QC',
  'HR / ธุรการ',
  'ฝ่ายผลิต (Production)',
  'วางแผน (Planning)',
  'จัดซื้อ (Purchase)',
  'ขายและการตลาด (Sales)',
  'บัญชีและการเงิน (Accounting)',
  'คลังสินค้า (Warehouse)',
  'วิศวกรรม (Engineering)',
  'ผู้บริหาร (Management)',
] as const;

/** Kept as alias for backward compatibility / safe fallback */
export const DEPARTMENTS = DEFAULT_DEPARTMENTS;
