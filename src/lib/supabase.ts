import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { endOfDay, setHours, setMinutes, startOfDay } from 'date-fns';
import {
  DEFAULT_DEPARTMENTS,
  type AppSetting,
  type Booking,
  type CreateBookingPayload,
  type DepartmentRecord,
  type Room,
  type TelegramSettings,
  type UpdateBookingPayload,
  type UpdateRoomPayload,
} from '../types/database';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('your-anon-public-key'),
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export const DEFAULT_ROOMS: Room[] = [
  {
    id: 1,
    name: 'ห้องประชุม 1 (ใหญ่)',
    capacity: 20,
    equipment: 'โปรเจกเตอร์, เครื่องเสียง, Video Conf',
    color_code: '#2563EB',
    is_active: true,
  },
  {
    id: 2,
    name: 'ห้องประชุม 2 (กลาง)',
    capacity: 12,
    equipment: 'ทีวี 65", กระดานไวท์บอร์ด',
    color_code: '#059669',
    is_active: true,
  },
  {
    id: 3,
    name: 'ห้องประชุม 3 (กลาง)',
    capacity: 12,
    equipment: 'ทีวี 65", กระดานไวท์บอร์ด',
    color_code: '#D97706',
    is_active: true,
  },
  {
    id: 4,
    name: 'ห้องประชุม 4 (ย่อย)',
    capacity: 6,
    equipment: 'ทีวี 55"',
    color_code: '#7C3AED',
    is_active: true,
  },
  {
    id: 5,
    name: 'ห้องประชุม 5 (ย่อย)',
    capacity: 6,
    equipment: 'ทีวี 55"',
    color_code: '#DB2777',
    is_active: true,
  },
  {
    id: 6,
    name: 'ห้องประชุม 6 (รับรอง)',
    capacity: 8,
    equipment: 'ชุดโซฟา, ทีวี 65"',
    color_code: '#0891B2',
    is_active: true,
  },
];

const MOCK_BOOKINGS_STORAGE_KEY = 'tpp_meet_demo_bookings_v1';
const MOCK_ROOMS_STORAGE_KEY = 'tpp_meet_demo_rooms_v1';
const MOCK_DEPARTMENTS_STORAGE_KEY = 'tpp_meet_demo_departments_v1';
const MOCK_SETTINGS_STORAGE_KEY = 'tpp_meet_demo_settings_v1';
const DEMO_CHANNEL_NAME = 'tpp_meet_demo_sync';
const ADMIN_SESSION_KEY = 'tpp_meet_admin_authenticated';

// ============================================================
// Admin Session Helpers (sessionStorage)
// ============================================================

export function getConfiguredAdminPin(): string {
  return (import.meta.env.VITE_ADMIN_PIN ?? '9999').trim() || '9999';
}

export function isAdminAuthenticated(): boolean {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
  } catch {
    return false;
  }
}

export function verifyAdminPin(inputPin: string): boolean {
  const isValid = inputPin.trim() === getConfiguredAdminPin();
  if (isValid) {
    try {
      sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
    } catch {
      // Ignore storage error
    }
  }
  return isValid;
}

export function clearAdminSession(): void {
  try {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    // Ignore storage error
  }
}

// ============================================================
// Demo Mode Local Storage Helpers
// ============================================================

function notifyDemoBroadcast(): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(DEMO_CHANNEL_NAME);
      channel.postMessage({ type: 'DATA_UPDATED', timestamp: Date.now() });
      channel.close();
    }
  } catch {
    // Ignore BroadcastChannel error
  }
}

function readMockRooms(): Room[] {
  try {
    const raw = localStorage.getItem(MOCK_ROOMS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(MOCK_ROOMS_STORAGE_KEY, JSON.stringify(DEFAULT_ROOMS));
      return [...DEFAULT_ROOMS];
    }
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return (parsed as Room[]).sort((a, b) => a.id - b.id);
    }
    return [...DEFAULT_ROOMS];
  } catch {
    return [...DEFAULT_ROOMS];
  }
}

function writeMockRooms(rooms: Room[]): void {
  try {
    localStorage.setItem(MOCK_ROOMS_STORAGE_KEY, JSON.stringify(rooms));
    notifyDemoBroadcast();
  } catch {
    // Ignore storage error
  }
}

function buildFallbackDepartments(): DepartmentRecord[] {
  return DEFAULT_DEPARTMENTS.map((name, index) => ({
    id: index + 1,
    name,
    sort_order: index + 1,
    is_active: true,
  }));
}

function readMockDepartments(): DepartmentRecord[] {
  try {
    const raw = localStorage.getItem(MOCK_DEPARTMENTS_STORAGE_KEY);
    if (!raw) {
      const seeded = buildFallbackDepartments();
      localStorage.setItem(MOCK_DEPARTMENTS_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return (parsed as DepartmentRecord[]).sort(
        (a, b) => a.sort_order - b.sort_order || a.id - b.id,
      );
    }
    return buildFallbackDepartments();
  } catch {
    return buildFallbackDepartments();
  }
}

function writeMockDepartments(departments: DepartmentRecord[]): void {
  try {
    localStorage.setItem(
      MOCK_DEPARTMENTS_STORAGE_KEY,
      JSON.stringify(departments),
    );
    notifyDemoBroadcast();
  } catch {
    // Ignore storage error
  }
}

function readMockSettings(): TelegramSettings {
  try {
    const raw = localStorage.getItem(MOCK_SETTINGS_STORAGE_KEY);
    if (!raw) {
      return { telegram_bot_token: '', telegram_chat_id: '' };
    }
    const parsed = JSON.parse(raw) as Partial<TelegramSettings>;
    return {
      telegram_bot_token: parsed.telegram_bot_token ?? '',
      telegram_chat_id: parsed.telegram_chat_id ?? '',
    };
  } catch {
    return { telegram_bot_token: '', telegram_chat_id: '' };
  }
}

function writeMockSettings(settings: TelegramSettings): void {
  try {
    localStorage.setItem(MOCK_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage error
  }
}

function buildInitialMockBookings(): Booking[] {
  const today = startOfDay(new Date());
  const makeIso = (hour: number, minute: number): string =>
    setMinutes(setHours(today, hour), minute).toISOString();

  return [
    {
      id: 'demo-booking-1',
      room_id: 1,
      title: 'ประชุมวางแผนกลยุทธ์ประจำสัปดาห์',
      department: 'ผู้บริหาร (Management)',
      booked_by: 'คุณสมชาย (MD Office)',
      phone_ext: '1001',
      pin_code: '1234',
      start_time: makeIso(9, 0),
      end_time: makeIso(10, 30),
      status: 'confirmed',
      edit_count: 0,
      created_at: new Date().toISOString(),
    },
    {
      id: 'demo-booking-2',
      room_id: 2,
      title: 'อัปเดตระบบ ERP และโครงสร้างเครือข่าย',
      department: 'IT',
      booked_by: 'คุณกิตติพงศ์',
      phone_ext: '1204',
      pin_code: '1234',
      start_time: makeIso(13, 0),
      end_time: makeIso(14, 30),
      status: 'confirmed',
      edit_count: 0,
      created_at: new Date().toISOString(),
    },
    {
      id: 'demo-booking-3',
      room_id: 4,
      title: 'สัมภาษณ์ผู้สมัครงานตำแหน่งวิศวกร',
      department: 'HR / ธุรการ',
      booked_by: 'คุณวิภาดา',
      phone_ext: '1102',
      pin_code: '1234',
      start_time: makeIso(10, 30),
      end_time: makeIso(11, 30),
      status: 'confirmed',
      edit_count: 0,
      created_at: new Date().toISOString(),
    },
  ];
}

function readMockBookings(): Booking[] {
  try {
    const raw = localStorage.getItem(MOCK_BOOKINGS_STORAGE_KEY);
    if (!raw) {
      const seeded = buildInitialMockBookings();
      localStorage.setItem(MOCK_BOOKINGS_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as Booking[];
    }
    return [];
  } catch {
    return buildInitialMockBookings();
  }
}

function writeMockBookings(bookings: Booking[]): void {
  try {
    localStorage.setItem(MOCK_BOOKINGS_STORAGE_KEY, JSON.stringify(bookings));
    notifyDemoBroadcast();
  } catch {
    // Ignore storage error
  }
}

function attachRoom(booking: Booking, roomsMap: Map<number, Room>): Booking {
  const matched = roomsMap.get(booking.room_id);
  const withCount: Booking = {
    ...booking,
    edit_count: typeof booking.edit_count === 'number' ? booking.edit_count : 0,
  };
  return matched ? { ...withCount, rooms: matched } : withCount;
}

function normalizeBookingRow(
  row: Omit<Booking, 'rooms' | 'edit_count'> & {
    edit_count?: number | null;
    rooms?: Room | Room[] | null;
    meet_rooms?: Room | Room[] | null;
  },
): Booking {
  const rawJoined = row.rooms ?? row.meet_rooms;
  const joinedRoom = Array.isArray(rawJoined)
    ? rawJoined[0]
    : (rawJoined ?? undefined);
  return {
    ...row,
    edit_count: typeof row.edit_count === 'number' ? row.edit_count : 0,
    rooms: joinedRoom,
  };
}

function isMissingTableError(code?: string, message?: string): boolean {
  if (!code && !message) return false;
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    Boolean(message && message.includes('does not exist')) ||
    Boolean(message && message.includes('schema cache'))
  );
}

// ============================================================
// Rooms API (Public Read + Admin Update)
// ============================================================

export async function fetchRooms(): Promise<Room[]> {
  if (!supabase) {
    return readMockRooms().sort((a, b) => a.id - b.id);
  }

  const { data, error } = await supabase
    .from('meet_rooms')
    .select('id, name, capacity, equipment, color_code, is_active')
    .order('id', { ascending: true });

  if (error) {
    throw new Error(`ไม่สามารถดึงข้อมูลห้องประชุมได้: ${error.message}`);
  }

  return (data ?? []) as Room[];
}

export async function updateRoom(
  id: number,
  payload: UpdateRoomPayload,
): Promise<Room> {
  const cleanName = payload.name.trim();
  if (!cleanName) {
    throw new Error('กรุณาระบุชื่อห้องประชุม');
  }
  if (!Number.isFinite(payload.capacity) || payload.capacity < 1) {
    throw new Error('ความจุห้องประชุมต้องมากกว่า 0 ที่นั่ง');
  }

  const sanitized: UpdateRoomPayload = {
    name: cleanName,
    capacity: Math.round(payload.capacity),
    equipment: payload.equipment?.trim() ? payload.equipment.trim() : null,
    color_code: payload.color_code.trim() || '#2563EB',
    is_active: payload.is_active,
  };

  if (!supabase) {
    const rooms = readMockRooms();
    const target = rooms.find((r) => r.id === id);
    if (!target) {
      throw new Error('ไม่พบห้องประชุมที่ต้องการแก้ไข');
    }
    const updated: Room = { ...target, ...sanitized };
    writeMockRooms(rooms.map((r) => (r.id === id ? updated : r)));
    return updated;
  }

  const { data, error } = await supabase
    .from('meet_rooms')
    .update(sanitized)
    .eq('id', id)
    .select('id, name, capacity, equipment, color_code, is_active')
    .single();

  if (error || !data) {
    throw new Error(
      `บันทึกข้อมูลห้องประชุมไม่สำเร็จ: ${error?.message ?? 'ตรวจสอบ RLS Policy ของตาราง meet_rooms'}`,
    );
  }

  return data as Room;
}

// ============================================================
// Departments API (Dynamic List + Admin CRUD & Reorder)
// ============================================================

export async function fetchDepartments(
  includeInactive = false,
): Promise<DepartmentRecord[]> {
  if (!supabase) {
    const all = readMockDepartments();
    return includeInactive ? all : all.filter((d) => d.is_active);
  }

  let query = supabase
    .from('departments')
    .select('id, name, sort_order, is_active')
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true });

  if (!includeInactive) {
    query = query.eq('is_active', true);
  }

  const { data, error } = await query;

  if (error) {
    // Safe fallback if migration_admin.sql hasn't been executed yet
    if (isMissingTableError(error.code, error.message)) {
      return buildFallbackDepartments();
    }
    throw new Error(`ไม่สามารถดึงข้อมูลรายชื่อแผนกได้: ${error.message}`);
  }

  const rows = (data ?? []) as DepartmentRecord[];
  if (rows.length === 0 && !includeInactive) {
    return buildFallbackDepartments();
  }
  return rows;
}

export async function createDepartment(
  name: string,
): Promise<DepartmentRecord> {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error('กรุณาระบุชื่อแผนก');
  }

  if (!supabase) {
    const current = readMockDepartments();
    if (
      current.some((d) => d.name.toLowerCase() === trimmed.toLowerCase())
    ) {
      throw new Error('มีชื่อแผนกนี้อยู่ในระบบแล้ว');
    }
    const nextId =
      current.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    const nextOrder =
      current.reduce((max, item) => Math.max(max, item.sort_order), 0) + 1;
    const created: DepartmentRecord = {
      id: nextId,
      name: trimmed,
      sort_order: nextOrder,
      is_active: true,
    };
    writeMockDepartments([...current, created]);
    return created;
  }

  const existing = await fetchDepartments(true);
  const nextOrder =
    existing.reduce((max, item) => Math.max(max, item.sort_order), 0) + 1;

  const { data, error } = await supabase
    .from('departments')
    .insert([{ name: trimmed, sort_order: nextOrder, is_active: true }])
    .select('id, name, sort_order, is_active')
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      throw new Error('มีชื่อแผนกนี้อยู่ในระบบแล้ว');
    }
    if (isMissingTableError(error?.code, error?.message)) {
      throw new Error(
        'ยังไม่มีตาราง departments ในฐานข้อมูล กรุณารันไฟล์ supabase/migration_admin.sql ใน SQL Editor',
      );
    }
    throw new Error(`เพิ่มแผนกไม่สำเร็จ: ${error?.message ?? 'ไม่ทราบสาเหตุ'}`);
  }

  return data as DepartmentRecord;
}

export async function updateDepartment(
  id: number,
  payload: Partial<Pick<DepartmentRecord, 'name' | 'sort_order' | 'is_active'>>,
): Promise<DepartmentRecord> {
  if (payload.name !== undefined && !payload.name.trim()) {
    throw new Error('ชื่อแผนกต้องไม่เป็นค่าว่าง');
  }

  const sanitized: Partial<
    Pick<DepartmentRecord, 'name' | 'sort_order' | 'is_active'>
  > = {
    ...payload,
    ...(payload.name !== undefined ? { name: payload.name.trim() } : {}),
  };

  if (!supabase) {
    const current = readMockDepartments();
    if (
      sanitized.name &&
      current.some(
        (d) =>
          d.id !== id &&
          d.name.toLowerCase() === sanitized.name!.toLowerCase(),
      )
    ) {
      throw new Error('มีชื่อแผนกนี้อยู่ในระบบแล้ว');
    }
    const target = current.find((d) => d.id === id);
    if (!target) {
      throw new Error('ไม่พบข้อมูลแผนกที่ต้องการแก้ไข');
    }
    const updated: DepartmentRecord = { ...target, ...sanitized };
    writeMockDepartments(current.map((d) => (d.id === id ? updated : d)));
    return updated;
  }

  const { data, error } = await supabase
    .from('departments')
    .update(sanitized)
    .eq('id', id)
    .select('id, name, sort_order, is_active')
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      throw new Error('มีชื่อแผนกนี้อยู่ในระบบแล้ว');
    }
    if (isMissingTableError(error?.code, error?.message)) {
      throw new Error(
        'ยังไม่มีตาราง departments ในฐานข้อมูล กรุณารันไฟล์ supabase/migration_admin.sql ใน SQL Editor',
      );
    }
    throw new Error(`แก้ไขแผนกไม่สำเร็จ: ${error?.message ?? 'ไม่ทราบสาเหตุ'}`);
  }

  return data as DepartmentRecord;
}

export async function reorderDepartments(orderedIds: number[]): Promise<void> {
  if (!supabase) {
    const current = readMockDepartments();
    const map = new Map(current.map((d) => [d.id, d]));
    const reordered: DepartmentRecord[] = [];
    orderedIds.forEach((id, index) => {
      const item = map.get(id);
      if (item) {
        reordered.push({ ...item, sort_order: index + 1 });
      }
    });
    writeMockDepartments(reordered);
    return;
  }

  const updates = orderedIds.map((id, index) =>
    supabase
      .from('departments')
      .update({ sort_order: index + 1 })
      .eq('id', id),
  );

  const results = await Promise.all(updates);
  const firstError = results.find((r) => r.error)?.error;
  if (firstError) {
    if (isMissingTableError(firstError.code, firstError.message)) {
      throw new Error(
        'ยังไม่มีตาราง departments ในฐานข้อมูล กรุณารันไฟล์ supabase/migration_admin.sql ใน SQL Editor',
      );
    }
    throw new Error(`จัดลำดับแผนกไม่สำเร็จ: ${firstError.message}`);
  }
}

export async function deleteDepartment(id: number): Promise<void> {
  if (!supabase) {
    const current = readMockDepartments();
    writeMockDepartments(current.filter((d) => d.id !== id));
    return;
  }

  const { error } = await supabase.from('departments').delete().eq('id', id);
  if (error) {
    if (isMissingTableError(error.code, error.message)) {
      throw new Error(
        'ยังไม่มีตาราง departments ในฐานข้อมูล กรุณารันไฟล์ supabase/migration_admin.sql ใน SQL Editor',
      );
    }
    throw new Error(`ลบแผนกไม่สำเร็จ: ${error.message}`);
  }
}

// ============================================================
// App Settings API (Dynamic Telegram Configuration)
// ============================================================

export async function fetchTelegramSettings(): Promise<TelegramSettings> {
  if (!supabase) {
    return readMockSettings();
  }

  const { data, error } = await supabase
    .from('meet_app_settings')
    .select('key, value')
    .in('key', ['telegram_bot_token', 'telegram_chat_id']);

  if (error) {
    if (isMissingTableError(error.code, error.message)) {
      return { telegram_bot_token: '', telegram_chat_id: '' };
    }
    throw new Error(`ไม่สามารถดึงการตั้งค่าระบบได้: ${error.message}`);
  }

  const rows = (data ?? []) as AppSetting[];
  const map = new Map(rows.map((r) => [r.key, r.value ?? '']));

  return {
    telegram_bot_token: map.get('telegram_bot_token') ?? '',
    telegram_chat_id: map.get('telegram_chat_id') ?? '',
  };
}

export async function saveTelegramSettings(
  settings: TelegramSettings,
): Promise<void> {
  const clean: TelegramSettings = {
    telegram_bot_token: settings.telegram_bot_token.trim(),
    telegram_chat_id: settings.telegram_chat_id.trim(),
  };

  if (!supabase) {
    writeMockSettings(clean);
    return;
  }

  const rows: AppSetting[] = [
    { key: 'telegram_bot_token', value: clean.telegram_bot_token },
    { key: 'telegram_chat_id', value: clean.telegram_chat_id },
  ];

  const { error } = await supabase
    .from('meet_app_settings')
    .upsert(rows, { onConflict: 'key' });

  if (error) {
    if (isMissingTableError(error.code, error.message)) {
      throw new Error(
        'ยังไม่มีตาราง meet_app_settings ในฐานข้อมูล กรุณาสร้างตารางใน Supabase SQL Editor',
      );
    }
    throw new Error(`บันทึกการตั้งค่า Telegram ไม่สำเร็จ: ${error.message}`);
  }
}

// ============================================================
// Bookings API (Timeline + Create + Cancel + Admin History)
// ============================================================

export async function fetchBookingsByDate(date: Date): Promise<Booking[]> {
  const dayStart = startOfDay(date);
  const dayEnd = endOfDay(date);
  const dayStartIso = dayStart.toISOString();
  const dayEndIso = dayEnd.toISOString();

  if (!supabase) {
    const roomsMap = new Map(readMockRooms().map((r) => [r.id, r]));
    const all = readMockBookings();
    return all
      .filter((b) => {
        if (b.status !== 'confirmed') return false;
        const bStart = new Date(b.start_time).getTime();
        const bEnd = new Date(b.end_time).getTime();
        return bStart < dayEnd.getTime() && bEnd > dayStart.getTime();
      })
      .sort(
        (a, b) =>
          new Date(a.start_time).getTime() - new Date(b.start_time).getTime(),
      )
      .map((b) => attachRoom(b, roomsMap));
  }

  const { data, error } = await supabase
    .from('meet_bookings')
    .select(
      '*, rooms:meet_rooms(id, name, capacity, equipment, color_code, is_active)',
    )
    .eq('status', 'confirmed')
    .lt('start_time', dayEndIso)
    .gt('end_time', dayStartIso)
    .order('start_time', { ascending: true });

  if (error) {
    throw new Error(`ไม่สามารถดึงข้อมูลตารางการจองได้: ${error.message}`);
  }

  const rows = (data ?? []) as unknown as Array<
    Omit<Booking, 'rooms'> & { rooms?: Room | Room[] | null }
  >;

  return rows.map(normalizeBookingRow);
}

export async function fetchBookingHistory(
  startDate?: Date,
  endDate?: Date,
): Promise<Booking[]> {
  if (!supabase) {
    const roomsMap = new Map(readMockRooms().map((r) => [r.id, r]));
    const all = readMockBookings();
    const minMs = startDate ? startOfDay(startDate).getTime() : null;
    const maxMs = endDate ? endOfDay(endDate).getTime() : null;

    return all
      .filter((b) => {
        const startMs = new Date(b.start_time).getTime();
        if (minMs !== null && startMs < minMs) return false;
        if (maxMs !== null && startMs > maxMs) return false;
        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.start_time).getTime() - new Date(a.start_time).getTime(),
      )
      .map((b) => attachRoom(b, roomsMap));
  }

  let query = supabase
    .from('meet_bookings')
    .select(
      '*, rooms:meet_rooms(id, name, capacity, equipment, color_code, is_active)',
    )
    .order('start_time', { ascending: false });

  if (startDate) {
    query = query.gte('start_time', startOfDay(startDate).toISOString());
  }
  if (endDate) {
    query = query.lte('start_time', endOfDay(endDate).toISOString());
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`ไม่สามารถดึงประวัติการจองห้องประชุมได้: ${error.message}`);
  }

  const rows = (data ?? []) as unknown as Array<
    Omit<Booking, 'rooms'> & { rooms?: Room | Room[] | null }
  >;

  return rows.map(normalizeBookingRow);
}

export const OVERLAP_ERROR_MESSAGE =
  'ช่วงเวลานี้มีแผนกอื่นจองตัดหน้าไปแล้ว กรุณาเลือกเวลาหรือห้องอื่น';

export async function createBooking(
  payload: CreateBookingPayload,
): Promise<Booking> {
  const startMs = new Date(payload.start_time).getTime();
  const endMs = new Date(payload.end_time).getTime();

  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    throw new Error('เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น');
  }

  if (!/^\d{4}$/.test(payload.pin_code)) {
    throw new Error('รหัส PIN ต้องเป็นตัวเลข 4 หลักเท่านั้น');
  }

  // Ensure selected room is not under maintenance
  const currentRooms = await fetchRooms();
  const selectedRoom = currentRooms.find((r) => r.id === payload.room_id);
  if (selectedRoom && !selectedRoom.is_active) {
    throw new Error(
      `${selectedRoom.name} อยู่ระหว่างปิดปรับปรุง ไม่สามารถทำการจองได้`,
    );
  }

  const sanitizedPayload = {
    room_id: payload.room_id,
    title: payload.title.trim(),
    department: payload.department.trim(),
    booked_by: payload.booked_by.trim(),
    phone_ext: payload.phone_ext?.trim() ? payload.phone_ext.trim() : null,
    pin_code: payload.pin_code.trim(),
    start_time: payload.start_time,
    end_time: payload.end_time,
    status: 'confirmed' as const,
  };

  if (!supabase) {
    const existing = readMockBookings();
    const hasOverlap = existing.some((b) => {
      if (b.status !== 'confirmed' || b.room_id !== sanitizedPayload.room_id) {
        return false;
      }
      const bStart = new Date(b.start_time).getTime();
      const bEnd = new Date(b.end_time).getTime();
      return startMs < bEnd && endMs > bStart;
    });

    if (hasOverlap) {
      throw new Error(OVERLAP_ERROR_MESSAGE);
    }

    const newBooking: Booking = {
      id:
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `demo-${Date.now()}`,
      ...sanitizedPayload,
      edit_count: 0,
      created_at: new Date().toISOString(),
      rooms: selectedRoom,
    };

    writeMockBookings([...existing, newBooking]);
    return newBooking;
  }

  const { data, error } = await supabase
    .from('meet_bookings')
    .insert([sanitizedPayload])
    .select(
      '*, rooms:meet_rooms(id, name, capacity, equipment, color_code, is_active)',
    )
    .single();

  if (error) {
    if (
      error.code === '23P01' ||
      error.message.includes('no_overlapping')
    ) {
      throw new Error(OVERLAP_ERROR_MESSAGE);
    }
    if (error.code === '23514') {
      throw new Error('เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น');
    }
    throw new Error(`บันทึกการจองไม่สำเร็จ: ${error.message}`);
  }

  const row = data as unknown as Omit<Booking, 'rooms'> & {
    rooms?: Room | Room[] | null;
  };
  return normalizeBookingRow(row);
}

export async function cancelBooking(
  id: string,
  inputPin: string,
): Promise<Booking> {
  const trimmedPin = inputPin.trim();
  if (!/^\d{4}$/.test(trimmedPin)) {
    throw new Error('กรุณากรอกรหัส PIN 4 หลักให้ครบถ้วน');
  }

  const adminPin = getConfiguredAdminPin();

  if (!supabase) {
    const existing = readMockBookings();
    const target = existing.find((b) => b.id === id);

    if (!target) {
      throw new Error('ไม่พบรายการจองที่ต้องการยกเลิก');
    }
    if (target.status === 'cancelled') {
      throw new Error('รายการจองนี้ถูกยกเลิกไปแล้ว');
    }
    if (trimmedPin !== target.pin_code && trimmedPin !== adminPin) {
      throw new Error('รหัส PIN ไม่ถูกต้อง ไม่สามารถยกเลิกการจองนี้ได้');
    }

    const updatedBooking: Booking = { ...target, status: 'cancelled' };
    writeMockBookings(
      existing.map((b) => (b.id === id ? updatedBooking : b)),
    );
    return updatedBooking;
  }

  const { data: bookingData, error: fetchError } = await supabase
    .from('meet_bookings')
    .select(
      '*, rooms:meet_rooms(id, name, capacity, equipment, color_code, is_active)',
    )
    .eq('id', id)
    .single();

  if (fetchError || !bookingData) {
    throw new Error('ไม่พบรายการจองที่ต้องการยกเลิก');
  }

  const currentRow = bookingData as unknown as Omit<Booking, 'rooms'> & {
    rooms?: Room | Room[] | null;
  };

  if (currentRow.status === 'cancelled') {
    throw new Error('รายการจองนี้ถูกยกเลิกไปแล้ว');
  }

  if (trimmedPin !== currentRow.pin_code && trimmedPin !== adminPin) {
    throw new Error('รหัส PIN ไม่ถูกต้อง ไม่สามารถยกเลิกการจองนี้ได้');
  }

  const { data: updatedData, error: updateError } = await supabase
    .from('meet_bookings')
    .update({ status: 'cancelled' })
    .eq('id', id)
    .select(
      '*, rooms:meet_rooms(id, name, capacity, equipment, color_code, is_active)',
    )
    .single();

  if (updateError || !updatedData) {
    throw new Error(
      `ไม่สามารถยกเลิกการจองได้: ${updateError?.message ?? 'เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ'}`,
    );
  }

  const updatedRow = updatedData as unknown as Omit<Booking, 'rooms'> & {
    rooms?: Room | Room[] | null;
  };
  return normalizeBookingRow(updatedRow);
}

export async function updateBooking(
  id: string,
  inputPin: string,
  payload: UpdateBookingPayload,
): Promise<Booking> {
  const trimmedPin = inputPin.trim();
  if (!/^\d{4}$/.test(trimmedPin)) {
    throw new Error('กรุณากรอกรหัส PIN 4 หลักให้ครบถ้วน');
  }

  const startMs = new Date(payload.start_time).getTime();
  const endMs = new Date(payload.end_time).getTime();

  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    throw new Error('เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น');
  }

  if (!payload.title.trim()) {
    throw new Error('กรุณาระบุหัวข้อการประชุม');
  }
  if (!payload.booked_by.trim()) {
    throw new Error('กรุณาระบุชื่อผู้จอง');
  }

  const currentRooms = await fetchRooms();
  const selectedRoom = currentRooms.find((r) => r.id === payload.room_id);
  if (selectedRoom && !selectedRoom.is_active) {
    throw new Error(
      `${selectedRoom.name} อยู่ระหว่างปิดปรับปรุง ไม่สามารถย้ายไปจองห้องนี้ได้`,
    );
  }

  const adminPin = getConfiguredAdminPin();

  if (!supabase) {
    const existing = readMockBookings();
    const target = existing.find((b) => b.id === id);

    if (!target) {
      throw new Error('ไม่พบรายการจองที่ต้องการแก้ไข');
    }
    if (target.status === 'cancelled') {
      throw new Error('ไม่สามารถแก้ไขรายการจองที่ถูกยกเลิกไปแล้ว');
    }

    const isAdmin = trimmedPin === adminPin;
    if (trimmedPin !== target.pin_code && !isAdmin) {
      throw new Error('รหัส PIN ไม่ถูกต้อง ไม่สามารถแก้ไขการจองนี้ได้');
    }

    const currentEditCount =
      typeof target.edit_count === 'number' ? target.edit_count : 0;
    if (currentEditCount >= 1 && !isAdmin) {
      throw new Error('รายการจองนี้แก้ไขครบสิทธิ์แล้ว (1/1)');
    }

    const hasOverlap = existing.some((b) => {
      if (
        b.id === id ||
        b.status !== 'confirmed' ||
        b.room_id !== payload.room_id
      ) {
        return false;
      }
      const bStart = new Date(b.start_time).getTime();
      const bEnd = new Date(b.end_time).getTime();
      return startMs < bEnd && endMs > bStart;
    });

    if (hasOverlap) {
      throw new Error(OVERLAP_ERROR_MESSAGE);
    }

    const updatedBooking: Booking = {
      ...target,
      room_id: payload.room_id,
      title: payload.title.trim(),
      department: payload.department.trim(),
      booked_by: payload.booked_by.trim(),
      phone_ext: payload.phone_ext?.trim() ? payload.phone_ext.trim() : null,
      start_time: payload.start_time,
      end_time: payload.end_time,
      edit_count: currentEditCount + 1,
      rooms: selectedRoom,
    };

    writeMockBookings(
      existing.map((b) => (b.id === id ? updatedBooking : b)),
    );
    return updatedBooking;
  }

  const { data: bookingData, error: fetchError } = await supabase
    .from('meet_bookings')
    .select(
      '*, rooms:meet_rooms(id, name, capacity, equipment, color_code, is_active)',
    )
    .eq('id', id)
    .single();

  if (fetchError || !bookingData) {
    throw new Error('ไม่พบรายการจองที่ต้องการแก้ไข');
  }

  const currentRow = normalizeBookingRow(
    bookingData as unknown as Omit<Booking, 'rooms'> & {
      rooms?: Room | Room[] | null;
    },
  );

  if (currentRow.status === 'cancelled') {
    throw new Error('ไม่สามารถแก้ไขรายการจองที่ถูกยกเลิกไปแล้ว');
  }

  const isAdmin = trimmedPin === adminPin;
  if (trimmedPin !== currentRow.pin_code && !isAdmin) {
    throw new Error('รหัส PIN ไม่ถูกต้อง ไม่สามารถแก้ไขการจองนี้ได้');
  }

  if (currentRow.edit_count >= 1 && !isAdmin) {
    throw new Error('รายการจองนี้แก้ไขครบสิทธิ์แล้ว (1/1)');
  }

  const updateFields = {
    room_id: payload.room_id,
    title: payload.title.trim(),
    department: payload.department.trim(),
    booked_by: payload.booked_by.trim(),
    phone_ext: payload.phone_ext?.trim() ? payload.phone_ext.trim() : null,
    start_time: payload.start_time,
    end_time: payload.end_time,
    edit_count: currentRow.edit_count + 1,
  };

  const { data: updatedData, error: updateError } = await supabase
    .from('meet_bookings')
    .update(updateFields)
    .eq('id', id)
    .select(
      '*, rooms:meet_rooms(id, name, capacity, equipment, color_code, is_active)',
    )
    .single();

  if (updateError || !updatedData) {
    if (
      updateError?.code === '23P01' ||
      updateError?.message.includes('no_overlapping')
    ) {
      throw new Error(OVERLAP_ERROR_MESSAGE);
    }
    if (updateError?.code === '23514') {
      throw new Error('เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น');
    }
    if (
      updateError?.code === '42703' ||
      updateError?.code === 'PGRST204' ||
      updateError?.message.includes('edit_count')
    ) {
      throw new Error(
        'ฐานข้อมูลยังไม่มีคอลัมน์ edit_count กรุณารันคำสั่ง SQL: ALTER TABLE meet_bookings ADD COLUMN IF NOT EXISTS edit_count INT NOT NULL DEFAULT 0;',
      );
    }
    throw new Error(
      `บันทึกการแก้ไขไม่สำเร็จ: ${updateError?.message ?? 'ไม่ทราบสาเหตุ'}`,
    );
  }

  const updatedRow = updatedData as unknown as Omit<Booking, 'rooms'> & {
    rooms?: Room | Room[] | null;
  };
  return normalizeBookingRow(updatedRow);
}

export function subscribeToBookings(onChange: () => void): () => void {
  if (!supabase) {
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(DEMO_CHANNEL_NAME);
      channel.onmessage = () => {
        onChange();
      };
    }

    const handleStorage = (event: StorageEvent) => {
      if (
        event.key === MOCK_BOOKINGS_STORAGE_KEY ||
        event.key === MOCK_ROOMS_STORAGE_KEY ||
        event.key === MOCK_DEPARTMENTS_STORAGE_KEY
      ) {
        onChange();
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      if (channel) {
        channel.close();
      }
      window.removeEventListener('storage', handleStorage);
    };
  }

  const realtimeChannel = supabase
    .channel(`meet-bookings-realtime-${Math.random().toString(36).slice(2, 9)}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'meet_bookings',
      },
      () => {
        onChange();
      },
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'meet_rooms',
      },
      () => {
        onChange();
      },
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(realtimeChannel);
  };
}
