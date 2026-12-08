import {
  AlertTriangle,
  Building2,
  Calendar,
  Clock,
  KeyRound,
  Loader2,
  Phone,
  Tv,
  User,
  Users,
  X,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  TIMELINE_SLOTS,
  TIME_OPTIONS,
  combineDateAndTimeToIso,
  getDefaultEndTime,
  toDateInputValue,
} from '../lib/dateUtils';
import { createBooking, fetchDepartments } from '../lib/supabase';
import {
  buildNewBookingTelegramMessage,
  sendTelegramNotification,
} from '../lib/telegram';
import {
  DEFAULT_DEPARTMENTS,
  type Booking,
  type Room,
} from '../types/database';

interface BookingModalProps {
  isOpen: boolean;
  rooms: Room[];
  departments?: string[];
  initialRoomId?: number;
  initialDate: Date;
  initialStartTime?: string;
  onClose: () => void;
  onSuccess: (booking: Booking) => void;
}

export default function BookingModal({
  isOpen,
  rooms,
  departments,
  initialRoomId,
  initialDate,
  initialStartTime = '09:00',
  onClose,
  onSuccess,
}: BookingModalProps) {
  const [fetchedDepartments, setFetchedDepartments] = useState<string[]>([
    ...DEFAULT_DEPARTMENTS,
  ]);

  const activeDepartmentNames = useMemo(() => {
    if (departments && departments.length > 0) {
      return departments;
    }
    return fetchedDepartments.length > 0
      ? fetchedDepartments
      : [...DEFAULT_DEPARTMENTS];
  }, [departments, fetchedDepartments]);

  const firstActiveRoomId = useMemo(
    () => rooms.find((r) => r.is_active)?.id ?? rooms[0]?.id ?? 1,
    [rooms],
  );

  const [roomId, setRoomId] = useState<number>(
    initialRoomId ?? firstActiveRoomId,
  );
  const [dateStr, setDateStr] = useState<string>(() =>
    toDateInputValue(initialDate),
  );
  const [startTime, setStartTime] = useState<string>(initialStartTime);
  const [endTime, setEndTime] = useState<string>(() =>
    getDefaultEndTime(initialStartTime),
  );
  const [title, setTitle] = useState<string>('');
  const [department, setDepartment] = useState<string>(
    activeDepartmentNames[0] ?? DEFAULT_DEPARTMENTS[0],
  );
  const [bookedBy, setBookedBy] = useState<string>('');
  const [phoneExt, setPhoneExt] = useState<string>('');
  const [pinCode, setPinCode] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Dynamically fetch active departments if parent did not supply them
  useEffect(() => {
    if (!isOpen || (departments && departments.length > 0)) return;
    let cancelled = false;
    void fetchDepartments(false)
      .then((rows) => {
        if (!cancelled && rows.length > 0) {
          const names = rows.map((d) => d.name);
          setFetchedDepartments(names);
          setDepartment((prev) => (names.includes(prev) ? prev : names[0]));
        }
      })
      .catch(() => {
        // Fallback array already loaded
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, departments]);

  useEffect(() => {
    if (isOpen) {
      const requestedRoom = rooms.find((r) => r.id === initialRoomId);
      const validInitialRoomId =
        requestedRoom && requestedRoom.is_active
          ? requestedRoom.id
          : firstActiveRoomId;

      const start = initialStartTime || '09:00';
      setRoomId(validInitialRoomId);
      setDateStr(toDateInputValue(initialDate));
      setStartTime(start);
      setEndTime(getDefaultEndTime(start));
      setTitle('');
      setDepartment(activeDepartmentNames[0] ?? DEFAULT_DEPARTMENTS[0]);
      setBookedBy('');
      setPhoneExt('');
      setPinCode('');
      setErrorMsg(null);
      setIsSubmitting(false);
    }
  }, [
    isOpen,
    initialRoomId,
    initialDate,
    initialStartTime,
    rooms,
    firstActiveRoomId,
    activeDepartmentNames,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const hasAnyActiveRoom = rooms.some((r) => r.is_active);
  const selectedRoom = rooms.find((r) => r.id === roomId);
  const isSelectedRoomInactive = selectedRoom ? !selectedRoom.is_active : false;

  const handleStartTimeChange = (newStart: string) => {
    setStartTime(newStart);
    if (endTime <= newStart) {
      setEndTime(getDefaultEndTime(newStart));
    }
  };

  const validEndTimeOptions = TIME_OPTIONS.filter((t) => t > startTime);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!hasAnyActiveRoom || isSelectedRoomInactive) {
      setErrorMsg(
        'ห้องประชุมที่เลือกอยู่ระหว่างปิดปรับปรุง (Maintenance) กรุณาเลือกห้องอื่น',
      );
      return;
    }
    if (!title.trim()) {
      setErrorMsg('กรุณาระบุหัวข้อการประชุม');
      return;
    }
    if (!department) {
      setErrorMsg('กรุณาเลือกแผนก');
      return;
    }
    if (!bookedBy.trim()) {
      setErrorMsg('กรุณาระบุชื่อผู้จอง');
      return;
    }
    if (endTime <= startTime) {
      setErrorMsg('เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น');
      return;
    }
    if (!/^\d{4}$/.test(pinCode)) {
      setErrorMsg('กรุณาตั้งรหัส PIN เป็นตัวเลข 4 หลัก (เช่น 1234)');
      return;
    }

    const startIso = combineDateAndTimeToIso(dateStr, startTime);
    const endIso = combineDateAndTimeToIso(dateStr, endTime);

    setIsSubmitting(true);
    try {
      const created = await createBooking({
        room_id: roomId,
        title: title.trim(),
        department,
        booked_by: bookedBy.trim(),
        phone_ext: phoneExt.trim() || null,
        pin_code: pinCode,
        start_time: startIso,
        end_time: endIso,
      });

      const tgMsg = buildNewBookingTelegramMessage(created, selectedRoom);
      void sendTelegramNotification(tgMsg);

      onSuccess(created);
      onClose();
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'เกิดข้อผิดพลาดในการบันทึกข้อมูล กรุณาลองใหม่อีกครั้ง';
      setErrorMsg(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span
              className="w-3.5 h-3.5 rounded-full shrink-0"
              style={{ backgroundColor: selectedRoom?.color_code ?? '#2563EB' }}
            />
            <h2
              id="booking-modal-title"
              className="text-lg font-bold text-slate-900"
            >
              จองห้องประชุม (New Booking)
            </h2>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
          {!hasAnyActiveRoom && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-sm"
            >
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <span className="font-medium">
                ขณะนี้ห้องประชุมทั้งหมดอยู่ระหว่างปิดปรับปรุง (Maintenance) ไม่สามารถทำการจองได้ชั่วคราว
              </span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm"
            >
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <span className="font-medium">{errorMsg}</span>
            </div>
          )}

          {/* Room Selection */}
          <div>
            <label
              htmlFor="booking-room"
              className="block text-sm font-semibold text-slate-700 mb-1.5"
            >
              ห้องประชุม <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="booking-room"
                value={roomId}
                onChange={(e) => setRoomId(Number(e.target.value))}
                required
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                {rooms.map((room) => (
                  <option
                    key={room.id}
                    value={room.id}
                    disabled={!room.is_active}
                  >
                    {room.name}{' '}
                    {room.is_active
                      ? `(รองรับ ${room.capacity} ที่นั่ง)`
                      : '— [ปิดปรับปรุง / Maintenance]'}
                  </option>
                ))}
              </select>
            </div>
            {selectedRoom && (
              <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  ความจุ {selectedRoom.capacity} ที่นั่ง
                </span>
                {selectedRoom.equipment && (
                  <span className="inline-flex items-center gap-1">
                    <Tv className="w-3.5 h-3.5 text-slate-400" />
                    {selectedRoom.equipment}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Date & Start/End Time */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="booking-date"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                วันที่ <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="booking-date"
                  type="date"
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  required
                  className="w-full pl-9 pr-2.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="booking-start"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                เวลาเริ่มต้น <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="booking-start"
                  value={startTime}
                  onChange={(e) => handleStartTimeChange(e.target.value)}
                  required
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {TIMELINE_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot} น.
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="booking-end"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                เวลาสิ้นสุด <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="booking-end"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  required
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {validEndTimeOptions.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot} น.
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Meeting Title */}
          <div>
            <label
              htmlFor="booking-title"
              className="block text-sm font-semibold text-slate-700 mb-1.5"
            >
              หัวข้อการประชุม <span className="text-rose-500">*</span>
            </label>
            <input
              id="booking-title"
              type="text"
              required
              maxLength={120}
              placeholder="เช่น ประชุมสรุปยอดขายประจำเดือน / สัมภาษณ์งาน"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Department & Booker */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="booking-department"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                แผนก <span className="text-rose-500">*</span>
              </label>
              <select
                id="booking-department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {activeDepartmentNames.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="booking-booker"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                ชื่อผู้จอง <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="booking-booker"
                  type="text"
                  required
                  maxLength={80}
                  placeholder="ระบุชื่อ-นามสกุล หรือชื่อเล่น"
                  value={bookedBy}
                  onChange={(e) => setBookedBy(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Phone Ext & 4-Digit PIN */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="booking-phone"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                เบอร์ภายใน{' '}
                <span className="text-slate-400 font-normal">(ถ้ามี)</span>
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="booking-phone"
                  type="text"
                  maxLength={20}
                  placeholder="เช่น 1204"
                  value={phoneExt}
                  onChange={(e) => setPhoneExt(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="booking-pin"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                รหัส PIN 4 หลัก <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="booking-pin"
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  required
                  placeholder="ตัวเลข 4 หลัก"
                  value={pinCode}
                  onChange={(e) =>
                    setPinCode(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-mono tracking-widest text-slate-900 placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                ใช้สำหรับแก้ไขหรือยกเลิกการจองนี้
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={
                isSubmitting || !hasAnyActiveRoom || isSelectedRoomInactive
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {isSubmitting ? 'กำลังบันทึก...' : 'ยืนยันการจองห้องประชุม'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
