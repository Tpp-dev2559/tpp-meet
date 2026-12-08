import {
  Check,
  Loader2,
  Pencil,
  Tv,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import type { ToastType } from '../ToastContainer';
import { updateRoom } from '../../lib/supabase';
import type { Room } from '../../types/database';

interface RoomsAdminTabProps {
  rooms: Room[];
  onRoomsUpdated: () => Promise<void> | void;
  onNotify: (type: ToastType, message: string) => void;
}

const PRESET_COLORS = [
  '#2563EB',
  '#059669',
  '#D97706',
  '#7C3AED',
  '#DB2777',
  '#0891B2',
  '#DC2626',
  '#4F46E5',
];

export default function RoomsAdminTab({
  rooms,
  onRoomsUpdated,
  onNotify,
}: RoomsAdminTabProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [nameInput, setNameInput] = useState<string>('');
  const [capacityInput, setCapacityInput] = useState<number>(10);
  const [equipmentInput, setEquipmentInput] = useState<string>('');
  const [colorInput, setColorInput] = useState<string>('#2563EB');
  const [isActiveInput, setIsActiveInput] = useState<boolean>(true);
  const [savingId, setSavingId] = useState<number | null>(null);

  const startEdit = (room: Room) => {
    setEditingId(room.id);
    setNameInput(room.name);
    setCapacityInput(room.capacity);
    setEquipmentInput(room.equipment ?? '');
    setColorInput(room.color_code || '#2563EB');
    setIsActiveInput(room.is_active);
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const handleQuickToggleActive = async (room: Room) => {
    setSavingId(room.id);
    try {
      const nextActive = !room.is_active;
      await updateRoom(room.id, {
        name: room.name,
        capacity: room.capacity,
        equipment: room.equipment,
        color_code: room.color_code,
        is_active: nextActive,
      });
      await onRoomsUpdated();
      onNotify(
        nextActive ? 'success' : 'info',
        nextActive
          ? `เปิดใช้งาน "${room.name}" เรียบร้อยแล้ว`
          : `เปลี่ยนสถานะ "${room.name}" เป็นปิดปรับปรุงแล้ว`,
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'ไม่สามารถเปลี่ยนสถานะห้องประชุมได้';
      onNotify('error', msg);
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveEdit = async (e: FormEvent, roomId: number) => {
    e.preventDefault();
    setSavingId(roomId);
    try {
      await updateRoom(roomId, {
        name: nameInput,
        capacity: Number(capacityInput),
        equipment: equipmentInput.trim() || null,
        color_code: colorInput,
        is_active: isActiveInput,
      });
      await onRoomsUpdated();
      setEditingId(null);
      onNotify('success', 'บันทึกข้อมูลห้องประชุมเรียบร้อยแล้ว');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'บันทึกข้อมูลห้องประชุมไม่สำเร็จ';
      onNotify('error', msg);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            จัดการห้องประชุมทั้งหมด ({rooms.length} ห้อง)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            แก้ไขชื่อห้อง ความจุ อุปกรณ์ สีประจำห้อง หรือสลับสถานะเปิดใช้งาน / ปิดปรับปรุงชั่วคราว
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {rooms.map((room) => {
          const isEditing = editingId === room.id;
          const isSaving = savingId === room.id;

          if (isEditing) {
            return (
              <form
                key={room.id}
                onSubmit={(e) => void handleSaveEdit(e, room.id)}
                className="rounded-2xl border-2 border-blue-500 bg-blue-50/30 p-4 space-y-3.5 shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                    แก้ไขห้องประชุม #{room.id}
                  </span>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={cancelEdit}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      ชื่อห้องประชุม <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      ความจุ (ที่นั่ง) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      required
                      value={capacityInput}
                      onChange={(e) => setCapacityInput(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    อุปกรณ์ภายในห้อง
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    placeholder="เช่น โปรเจกเตอร์, ทีวี 65 นิ้ว, ไวท์บอร์ด"
                    value={equipmentInput}
                    onChange={(e) => setEquipmentInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      สีประจำห้อง
                    </label>
                    <div className="flex items-center gap-2 flex-wrap">
                      <input
                        type="color"
                        value={colorInput}
                        onChange={(e) => setColorInput(e.target.value)}
                        aria-label="เลือกสีประจำห้อง"
                        className="w-8 h-8 rounded-lg border border-slate-300 cursor-pointer p-0.5 bg-white"
                      />
                      <div className="flex items-center gap-1.5">
                        {PRESET_COLORS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setColorInput(preset)}
                            aria-label={`เลือกสี ${preset}`}
                            style={{ backgroundColor: preset }}
                            className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                              colorInput.toLowerCase() === preset.toLowerCase()
                                ? 'ring-2 ring-offset-2 ring-slate-900 scale-110'
                                : 'opacity-80 hover:opacity-100'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      สถานะห้องประชุม
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsActiveInput((prev) => !prev)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        isActiveInput
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                          : 'bg-amber-50 text-amber-800 border-amber-300'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isActiveInput ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                      />
                      {isActiveInput ? 'เปิดใช้งานปกติ' : 'ปิดปรับปรุง (Maintenance)'}
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/80 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={cancelEdit}
                    className="px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-2xs cursor-pointer disabled:opacity-60"
                  >
                    {isSaving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    <span>บันทึกการแก้ไข</span>
                  </button>
                </div>
              </form>
            );
          }

          return (
            <div
              key={room.id}
              className={`rounded-2xl border p-4 transition-all flex flex-col justify-between gap-3 ${
                room.is_active
                  ? 'bg-white border-slate-200 hover:border-slate-300'
                  : 'bg-slate-100/80 border-amber-300/80'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className="w-4 h-4 rounded-full shrink-0 mt-1 ring-4 ring-slate-100"
                    style={{
                      backgroundColor: room.is_active
                        ? room.color_code
                        : '#94a3b8',
                    }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-sm sm:text-base text-slate-900 truncate">
                        {room.name}
                      </h4>
                      {!room.is_active && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                          <Wrench className="w-3 h-3" />
                          ปิดปรับปรุง
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {room.capacity} ที่นั่ง
                      </span>
                      <span className="inline-flex items-center gap-1 truncate">
                        <Tv className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">
                          {room.equipment || 'ไม่ได้ระบุอุปกรณ์'}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => startEdit(room)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>แก้ไข</span>
                </button>
              </div>

              {/* Bottom Toggle Bar */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500">รหัสสี:</span>
                  <code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px]">
                    {room.color_code}
                  </code>
                </div>

                {/* Switch Toggle */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={room.is_active}
                  disabled={isSaving}
                  onClick={() => void handleQuickToggleActive(room)}
                  className="inline-flex items-center gap-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <span
                    className={
                      room.is_active ? 'text-emerald-700' : 'text-amber-700'
                    }
                  >
                    {room.is_active ? 'เปิดใช้งาน' : 'ปิดปรับปรุง'}
                  </span>
                  <span
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      room.is_active ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                        room.is_active ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
