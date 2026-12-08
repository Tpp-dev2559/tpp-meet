import { format } from 'date-fns';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  Clock,
  KeyRound,
  Loader2,
  Pencil,
  Phone,
  ShieldAlert,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  TIMELINE_SLOTS,
  TIME_OPTIONS,
  combineDateAndTimeToIso,
  formatThaiFullDate,
  getDefaultEndTime,
  toDateInputValue,
} from '../lib/dateUtils';
import {
  cancelBooking,
  fetchDepartments,
  getConfiguredAdminPin,
  updateBooking,
} from '../lib/supabase';
import {
  buildCancelBookingTelegramMessage,
  buildUpdateBookingTelegramMessage,
  sendTelegramNotification,
} from '../lib/telegram';
import {
  DEFAULT_DEPARTMENTS,
  type Booking,
  type Room,
} from '../types/database';

interface BookingDetailModalProps {
  booking: Booking | null;
  rooms: Room[];
  departments?: string[];
  onClose: () => void;
  onUpdated: (updatedBooking: Booking) => void;
  onCancelled: (cancelledBooking: Booking) => void;
}

export default function BookingDetailModal({
  booking,
  rooms,
  departments,
  onClose,
  onUpdated,
  onCancelled,
}: BookingDetailModalProps) {
  const [pinInput, setPinInput] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState<boolean>(false);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);

  // Edit Form State
  const [editRoomId, setEditRoomId] = useState<number>(1);
  const [editDateStr, setEditDateStr] = useState<string>('');
  const [editStartTime, setEditStartTime] = useState<string>('09:00');
  const [editEndTime, setEditEndTime] = useState<string>('10:00');
  const [editTitle, setEditTitle] = useState<string>('');
  const [editDepartment, setEditDepartment] = useState<string>(
    DEFAULT_DEPARTMENTS[0],
  );
  const [editBookedBy, setEditBookedBy] = useState<string>('');
  const [editPhoneExt, setEditPhoneExt] = useState<string>('');

  const [fetchedDepartments, setFetchedDepartments] = useState<string[]>([
    ...DEFAULT_DEPARTMENTS,
  ]);

  useEffect(() => {
    if (!booking || (departments && departments.length > 0)) return;
    let cancelled = false;
    void fetchDepartments(false)
      .then((rows) => {
        if (!cancelled && rows.length > 0) {
          setFetchedDepartments(rows.map((d) => d.name));
        }
      })
      .catch(() => {
        // Fallback array already loaded
      });
    return () => {
      cancelled = true;
    };
  }, [booking, departments]);

  const availableDepartments = useMemo(() => {
    const base =
      departments && departments.length > 0
        ? departments
        : fetchedDepartments.length > 0
          ? fetchedDepartments
          : [...DEFAULT_DEPARTMENTS];
    if (booking && !base.includes(booking.department)) {
      return [booking.department, ...base];
    }
    return base;
  }, [departments, fetchedDepartments, booking]);

  useEffect(() => {
    if (booking) {
      setPinInput('');
      setErrorMsg(null);
      setIsCancelling(false);
      setIsEditing(false);
      setIsSavingEdit(false);

      const start = new Date(booking.start_time);
      const end = new Date(booking.end_time);
      setEditRoomId(booking.room_id);
      setEditDateStr(toDateInputValue(start));
      setEditStartTime(format(start, 'HH:mm'));
      setEditEndTime(format(end, 'HH:mm'));
      setEditTitle(booking.title);
      setEditDepartment(booking.department);
      setEditBookedBy(booking.booked_by);
      setEditPhoneExt(booking.phone_ext ?? '');
    }
  }, [booking]);

  useEffect(() => {
    if (!booking) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isCancelling && !isSavingEdit) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [booking, isCancelling, isSavingEdit, onClose]);

  if (!booking) return null;

  const matchedRoom =
    rooms.find((r) => r.id === (isEditing ? editRoomId : booking.room_id)) ??
    booking.rooms ??
    rooms.find((r) => r.id === booking.room_id);
  const roomColor = matchedRoom?.color_code ?? '#2563EB';
  const roomName =
    (booking.rooms ?? rooms.find((r) => r.id === booking.room_id))?.name ??
    `ห้องประชุม #${booking.room_id}`;

  const startDate = new Date(booking.start_time);
  const endDate = new Date(booking.end_time);
  const timeRange = `${format(startDate, 'HH:mm')} - ${format(endDate, 'HH:mm')} น.`;

  const editCount =
    typeof booking.edit_count === 'number' ? booking.edit_count : 0;
  const adminPin = getConfiguredAdminPin();
  const trimmedPin = pinInput.trim();
  const isAdminPinEntered = trimmedPin.length === 4 && trimmedPin === adminPin;
  const isEditLimitReached = editCount >= 1 && !isAdminPinEntered;

  const handleStartEditClick = () => {
    setErrorMsg(null);

    if (!/^\d{4}$/.test(trimmedPin)) {
      setErrorMsg('กรุณากรอกรหัส PIN 4 หลักก่อนกดแก้ไขข้อมูล');
      return;
    }

    const isOwnerPin = trimmedPin === booking.pin_code;
    if (!isOwnerPin && !isAdminPinEntered) {
      setErrorMsg('รหัส PIN ไม่ถูกต้อง ไม่สามารถแก้ไขการจองนี้ได้');
      return;
    }

    if (editCount >= 1 && !isAdminPinEntered) {
      setErrorMsg('รายการจองนี้แก้ไขครบสิทธิ์แล้ว (1/1)');
      return;
    }

    setIsEditing(true);
  };

  const handleEditStartTimeChange = (newStart: string) => {
    setEditStartTime(newStart);
    if (editEndTime <= newStart) {
      setEditEndTime(getDefaultEndTime(newStart));
    }
  };

  const validEndTimeOptions = TIME_OPTIONS.filter((t) => t > editStartTime);

  const handleSaveEditSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!editTitle.trim()) {
      setErrorMsg('กรุณาระบุหัวข้อการประชุม');
      return;
    }
    if (!editBookedBy.trim()) {
      setErrorMsg('กรุณาระบุชื่อผู้จอง');
      return;
    }
    if (editEndTime <= editStartTime) {
      setErrorMsg('เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น');
      return;
    }

    const startIso = combineDateAndTimeToIso(editDateStr, editStartTime);
    const endIso = combineDateAndTimeToIso(editDateStr, editEndTime);

    setIsSavingEdit(true);
    try {
      const updated = await updateBooking(booking.id, trimmedPin, {
        room_id: editRoomId,
        title: editTitle.trim(),
        department: editDepartment,
        booked_by: editBookedBy.trim(),
        phone_ext: editPhoneExt.trim() || null,
        start_time: startIso,
        end_time: endIso,
      });

      const targetRoom = rooms.find((r) => r.id === updated.room_id);
      const tgMsg = buildUpdateBookingTelegramMessage(updated, targetRoom);
      void sendTelegramNotification(tgMsg);

      onUpdated(updated);
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'ไม่สามารถบันทึกการแก้ไขได้ กรุณาลองใหม่อีกครั้ง';
      setErrorMsg(msg);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleCancelBooking = async () => {
    setErrorMsg(null);

    if (!/^\d{4}$/.test(trimmedPin)) {
      setErrorMsg('กรุณากรอกรหัส PIN 4 หลักเพื่อยืนยันการยกเลิก');
      return;
    }

    setIsCancelling(true);
    try {
      const cancelled = await cancelBooking(booking.id, trimmedPin);
      const tgMsg = buildCancelBookingTelegramMessage(cancelled, matchedRoom);
      void sendTelegramNotification(tgMsg);

      onCancelled(cancelled);
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'ไม่สามารถยกเลิกการจองได้ กรุณาลองใหม่อีกครั้ง';
      setErrorMsg(msg);
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto"
      onClick={() => {
        if (!isCancelling && !isSavingEdit) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-modal-title"
        className={`bg-white rounded-2xl shadow-2xl border border-slate-200 w-full ${
          isEditing ? 'max-w-lg' : 'max-w-md'
        } overflow-hidden my-auto transition-all`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Colored Top Banner */}
        <div
          className="px-6 py-4 text-white flex items-start justify-between gap-3 transition-colors"
          style={{ backgroundColor: roomColor }}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/20 backdrop-blur-2xs">
                <Building2 className="w-3.5 h-3.5" />
                {isEditing ? matchedRoom?.name ?? roomName : roomName}
              </span>
              {editCount >= 1 && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-black/25 text-white/95">
                  แก้ไขแล้ว ({Math.min(editCount, 1)}/1)
                </span>
              )}
            </div>
            <h2
              id="detail-modal-title"
              className="mt-2 text-lg font-bold leading-snug break-words"
            >
              {isEditing ? 'แก้ไขข้อมูลการจองห้องประชุม' : booking.title}
            </h2>
          </div>

          <button
            type="button"
            disabled={isCancelling || isSavingEdit}
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isEditing ? (
          /* INLINE EDIT FORM */
          <form
            onSubmit={(e) => void handleSaveEditSubmit(e)}
            className="p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800 font-medium">
              <span>
                {isAdminPinEntered
                  ? 'กำลังแก้ไขด้วยสิทธิ์ผู้ดูแลระบบ (Admin PIN)'
                  : 'สิทธิ์การแก้ไขข้อมูล: แก้ไขได้ 1 ครั้งต่อรายการจอง (ครั้งที่ 1/1)'}
              </span>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm"
              >
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <span className="font-medium">{errorMsg}</span>
              </div>
            )}

            {/* Room */}
            <div>
              <label
                htmlFor="edit-booking-room"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                ห้องประชุม <span className="text-rose-500">*</span>
              </label>
              <select
                id="edit-booking-room"
                value={editRoomId}
                onChange={(e) => setEditRoomId(Number(e.target.value))}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {rooms.map((room) => (
                  <option
                    key={room.id}
                    value={room.id}
                    disabled={!room.is_active && room.id !== booking.room_id}
                  >
                    {room.name}{' '}
                    {room.is_active
                      ? `(รองรับ ${room.capacity} ที่นั่ง)`
                      : '— [ปิดปรับปรุง]'}
                  </option>
                ))}
              </select>
            </div>

            {/* Date & Time */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="edit-booking-date"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  วันที่ <span className="text-rose-500">*</span>
                </label>
                <input
                  id="edit-booking-date"
                  type="date"
                  value={editDateStr}
                  onChange={(e) => setEditDateStr(e.target.value)}
                  required
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-booking-start"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  เวลาเริ่มต้น <span className="text-rose-500">*</span>
                </label>
                <select
                  id="edit-booking-start"
                  value={editStartTime}
                  onChange={(e) => handleEditStartTimeChange(e.target.value)}
                  required
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {TIMELINE_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot} น.
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="edit-booking-end"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  เวลาสิ้นสุด <span className="text-rose-500">*</span>
                </label>
                <select
                  id="edit-booking-end"
                  value={editEndTime}
                  onChange={(e) => setEditEndTime(e.target.value)}
                  required
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {validEndTimeOptions.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot} น.
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Title */}
            <div>
              <label
                htmlFor="edit-booking-title"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                หัวข้อการประชุม <span className="text-rose-500">*</span>
              </label>
              <input
                id="edit-booking-title"
                type="text"
                required
                maxLength={120}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Department & Booker */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="edit-booking-dept"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  แผนก <span className="text-rose-500">*</span>
                </label>
                <select
                  id="edit-booking-dept"
                  value={editDepartment}
                  onChange={(e) => setEditDepartment(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {availableDepartments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="edit-booking-booker"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  ชื่อผู้จอง <span className="text-rose-500">*</span>
                </label>
                <input
                  id="edit-booking-booker"
                  type="text"
                  required
                  maxLength={80}
                  value={editBookedBy}
                  onChange={(e) => setEditBookedBy(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Phone Ext */}
            <div>
              <label
                htmlFor="edit-booking-phone"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                เบอร์ภายใน{' '}
                <span className="text-slate-400 font-normal">(ถ้ามี)</span>
              </label>
              <input
                id="edit-booking-phone"
                type="text"
                maxLength={20}
                placeholder="เช่น 1204"
                value={editPhoneExt}
                onChange={(e) => setEditPhoneExt(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Edit Form Actions */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2.5">
              <button
                type="button"
                disabled={isSavingEdit}
                onClick={() => {
                  setErrorMsg(null);
                  setIsEditing(false);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>ย้อนกลับ</span>
              </button>

              <button
                type="submit"
                disabled={isSavingEdit}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSavingEdit ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>
                  {isSavingEdit ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
                </span>
              </button>
            </div>
          </form>
        ) : (
          /* DETAILS VIEW + PIN ACTION SECTION */
          <div className="p-6 space-y-5">
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <Calendar className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-slate-500">วันที่ประชุม</p>
                  <p className="font-semibold text-slate-900">
                    {formatThaiFullDate(startDate)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-slate-500">ช่วงเวลา</p>
                  <p className="font-semibold text-slate-900">{timeRange}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <User className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-slate-500">ผู้จอง / แผนก</p>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5">
                    <span className="font-semibold text-slate-900">
                      {booking.booked_by}
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700">
                      {booking.department}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-slate-500">เบอร์โทรภายใน</p>
                  <p className="font-semibold text-slate-900">
                    {booking.phone_ext || '-'}
                  </p>
                </div>
              </div>
            </div>

            {/* PIN Verification + Edit (1-time) & Cancel Actions */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wide">
                  <ShieldAlert className="w-4 h-4 text-blue-600" />
                  <span>จัดการการจองด้วยรหัส PIN</span>
                </div>
                <span className="text-[11px] font-semibold text-slate-500">
                  สิทธิ์แก้ไข: {Math.min(editCount, 1)}/1 ครั้ง
                </span>
              </div>

              <p className="text-xs text-slate-500">
                กรอกรหัส PIN 4 หลักที่ตั้งไว้ตอนจอง (หรือรหัส Admin PIN) เพื่อแก้ไขข้อมูลการจอง (ได้ 1 ครั้ง) หรือยกเลิกการจอง
              </p>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  placeholder="กรอกรหัส PIN 4 หลัก"
                  aria-label="รหัส PIN 4 หลักสำหรับแก้ไขหรือยกเลิกการจอง"
                  value={pinInput}
                  onChange={(e) => {
                    setErrorMsg(null);
                    setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (!isEditLimitReached) {
                        handleStartEditClick();
                      }
                    }
                  }}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-mono tracking-widest text-slate-900 placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={
                    isCancelling ||
                    pinInput.length !== 4 ||
                    isEditLimitReached
                  }
                  onClick={handleStartEditClick}
                  className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shadow-2xs transition-colors ${
                    isEditLimitReached
                      ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                      : 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
                  }`}
                >
                  <Pencil className="w-4 h-4 shrink-0" />
                  <span>
                    {isEditLimitReached
                      ? 'แก้ไขครบสิทธิ์แล้ว (1/1)'
                      : 'แก้ไขข้อมูล'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isCancelling || pinInput.length !== 4}
                  onClick={() => void handleCancelBooking()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isCancelling ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <Trash2 className="w-4 h-4 shrink-0" />
                  )}
                  <span>ยกเลิกการจอง</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
