import {
  ArrowDown,
  ArrowUp,
  Check,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import type { ToastType } from '../ToastContainer';
import {
  createDepartment,
  deleteDepartment,
  fetchDepartments,
  reorderDepartments,
  updateDepartment,
} from '../../lib/supabase';
import type { DepartmentRecord } from '../../types/database';

interface DepartmentsAdminTabProps {
  onDepartmentsUpdated: () => Promise<void> | void;
  onNotify: (type: ToastType, message: string) => void;
}

export default function DepartmentsAdminTab({
  onDepartmentsUpdated,
  onNotify,
}: DepartmentsAdminTabProps) {
  const [departments, setDepartments] = useState<DepartmentRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [newName, setNewName] = useState<string>('');
  const [isAdding, setIsAdding] = useState<boolean>(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadAllDepartments = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await fetchDepartments(true);
      setDepartments(list);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'ไม่สามารถดึงข้อมูลแผนกได้';
      onNotify('error', msg);
    } finally {
      setIsLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadAllDepartments();
  }, [loadAllDepartments]);

  const handleAddDepartment = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    setIsAdding(true);
    try {
      const created = await createDepartment(newName);
      setNewName('');
      await loadAllDepartments();
      await onDepartmentsUpdated();
      onNotify('success', `เพิ่มแผนก "${created.name}" เรียบร้อยแล้ว`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'เพิ่มแผนกไม่สำเร็จ';
      onNotify('error', msg);
    } finally {
      setIsAdding(false);
    }
  };

  const handleSaveName = async (id: number) => {
    if (!editingName.trim()) {
      onNotify('error', 'ชื่อแผนกต้องไม่เป็นค่าว่าง');
      return;
    }
    setBusyId(id);
    try {
      await updateDepartment(id, { name: editingName.trim() });
      setEditingId(null);
      await loadAllDepartments();
      await onDepartmentsUpdated();
      onNotify('success', 'แก้ไขชื่อแผนกเรียบร้อยแล้ว');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'แก้ไขชื่อแผนกไม่สำเร็จ';
      onNotify('error', msg);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (dept: DepartmentRecord) => {
    setBusyId(dept.id);
    try {
      const next = !dept.is_active;
      await updateDepartment(dept.id, { is_active: next });
      await loadAllDepartments();
      await onDepartmentsUpdated();
      onNotify(
        'info',
        next
          ? `เปิดแสดงแผนก "${dept.name}" ในแบบฟอร์มจองแล้ว`
          : `ซ่อนแผนก "${dept.name}" จากแบบฟอร์มจองแล้ว`,
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'เปลี่ยนสถานะแผนกไม่สำเร็จ';
      onNotify('error', msg);
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= departments.length) return;

    const reordered = [...departments];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    // Optimistic UI update
    setDepartments(reordered);
    setBusyId(moved.id);

    try {
      await reorderDepartments(reordered.map((d) => d.id));
      await loadAllDepartments();
      await onDepartmentsUpdated();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'จัดลำดับแผนกไม่สำเร็จ';
      onNotify('error', msg);
      await loadAllDepartments();
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async (dept: DepartmentRecord) => {
    setBusyId(dept.id);
    try {
      await deleteDepartment(dept.id);
      setConfirmDeleteId(null);
      await loadAllDepartments();
      await onDepartmentsUpdated();
      onNotify('info', `ลบแผนก "${dept.name}" เรียบร้อยแล้ว`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ลบแผนกไม่สำเร็จ';
      onNotify('error', msg);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-bold text-slate-900">
          จัดการรายชื่อแผนก ({departments.length} แผนก)
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          เพิ่ม แก้ไข จัดเรียงลำดับ หรือปิดการแสดงผลแผนกที่จะปรากฏในตัวเลือกฟอร์มจองห้องประชุม
        </p>
      </div>

      {/* Add Department Form */}
      <form
        onSubmit={(e) => void handleAddDepartment(e)}
        className="flex flex-col sm:flex-row gap-2.5 bg-slate-50 p-3.5 rounded-2xl border border-slate-200"
      >
        <input
          type="text"
          maxLength={80}
          placeholder="ระบุชื่อแผนกใหม่ เช่น วิจัยและพัฒนา (R&D)"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          disabled={isAdding || !newName.trim()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-50 shrink-0"
        >
          {isAdding ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Plus className="w-4 h-4" />
          )}
          <span>เพิ่มแผนก</span>
        </button>
      </form>

      {/* Department List */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-12 rounded-xl bg-slate-100 animate-pulse"
            />
          ))}
        </div>
      ) : departments.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-2xl">
          ยังไม่มีข้อมูลแผนกในระบบ
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
          {departments.map((dept, index) => {
            const isEditing = editingId === dept.id;
            const isConfirmingDelete = confirmDeleteId === dept.id;
            const isBusy = busyId === dept.id;

            return (
              <div
                key={dept.id}
                className={`px-4 py-3 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                  dept.is_active ? 'bg-white' : 'bg-slate-50/80'
                }`}
              >
                {/* Left: Reorder + Order Number + Name */}
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="flex flex-col gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={index === 0 || isBusy}
                      onClick={() => void handleMove(index, -1)}
                      title="เลื่อนขึ้น"
                      aria-label="เลื่อนขึ้น"
                      className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700 disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index === departments.length - 1 || isBusy}
                      onClick={() => void handleMove(index, 1)}
                      title="เลื่อนลง"
                      aria-label="เลื่อนลง"
                      className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700 disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <span className="w-6 text-center text-xs font-mono font-semibold text-slate-400 shrink-0">
                    {index + 1}.
                  </span>

                  {isEditing ? (
                    <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        maxLength={80}
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleSaveName(dept.id);
                          } else if (e.key === 'Escape') {
                            setEditingId(null);
                          }
                        }}
                        className="flex-1 px-3 py-1.5 rounded-lg border border-blue-400 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleSaveName(dept.id)}
                        className="p-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                        title="บันทึก"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setEditingId(null)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
                        title="ยกเลิก"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`text-sm font-semibold truncate ${
                          dept.is_active
                            ? 'text-slate-900'
                            : 'text-slate-400 line-through'
                        }`}
                      >
                        {dept.name}
                      </span>
                      {!dept.is_active && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200 text-slate-600">
                          ซ่อนอยู่
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Right: Controls */}
                {!isEditing && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleActive(dept)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        dept.is_active
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      {dept.is_active ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setConfirmDeleteId(null);
                        setEditingId(dept.id);
                        setEditingName(dept.name);
                      }}
                      title="แก้ไขชื่อแผนก"
                      className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    {isConfirmingDelete ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleConfirmDelete(dept)}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                        >
                          ยืนยันลบ
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-600 text-xs font-medium cursor-pointer"
                        >
                          ยกเลิก
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(dept.id)}
                        title="ลบแผนก"
                        className="p-1.5 rounded-lg border border-slate-200 bg-white text-rose-600 hover:bg-rose-50 hover:border-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
