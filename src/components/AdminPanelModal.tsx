import {
  Building2,
  FileBarChart2,
  LogOut,
  Monitor,
  ShieldCheck,
  Users2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { clearAdminSession } from '../lib/supabase';
import type { Room } from '../types/database';
import type { ToastType } from './ToastContainer';
import DepartmentsAdminTab from './admin/DepartmentsAdminTab';
import ReportsSettingsAdminTab from './admin/ReportsSettingsAdminTab';
import RoomsAdminTab from './admin/RoomsAdminTab';

type AdminTabKey = 'rooms' | 'departments' | 'reports';

interface AdminPanelModalProps {
  isOpen: boolean;
  rooms: Room[];
  onClose: () => void;
  onLogoutAdmin: () => void;
  onRoomsUpdated: () => Promise<void> | void;
  onDepartmentsUpdated: () => Promise<void> | void;
  onNotify: (type: ToastType, message: string) => void;
}

export default function AdminPanelModal({
  isOpen,
  rooms,
  onClose,
  onLogoutAdmin,
  onRoomsUpdated,
  onDepartmentsUpdated,
  onNotify,
}: AdminPanelModalProps) {
  const [activeTab, setActiveTab] = useState<AdminTabKey>('rooms');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const tabs: Array<{
    key: AdminTabKey;
    label: string;
    icon: typeof Building2;
  }> = [
    { key: 'rooms', label: 'จัดการห้องประชุม', icon: Building2 },
    { key: 'departments', label: 'จัดการแผนก', icon: Users2 },
    { key: 'reports', label: 'รายงาน & ตั้งค่า', icon: FileBarChart2 },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4 bg-slate-900/65 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-panel-title"
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-5 sm:px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-600/25 border border-blue-400/30 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-blue-400" />
            </div>
            <div className="min-w-0">
              <h2
                id="admin-panel-title"
                className="text-base sm:text-lg font-bold truncate"
              >
                ผู้ดูแลระบบ (Admin Management Panel)
              </h2>
              <p className="text-xs text-slate-400 hidden sm:block">
                จัดการห้องประชุม รายชื่อแผนก ส่งออกรายงาน CSV และตั้งค่าแจ้งเตือน Telegram
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/kiosk"
              onClick={onClose}
              title="เปิดโหมดจอหน้าห้อง (Kiosk)"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
            >
              <Monitor className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">จอหน้าห้อง (Kiosk)</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                clearAdminSession();
                onLogoutAdmin();
              }}
              title="ล็อกเซสชันผู้ดูแลระบบ"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">ออกจากระบบผู้ดูแล</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างผู้ดูแลระบบ"
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 3-Tab Navigation Bar */}
        <div className="px-4 sm:px-6 pt-3 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-white text-blue-600 border-blue-600 shadow-2xs'
                    : 'text-slate-600 border-transparent hover:text-slate-900 hover:bg-slate-100/70'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {activeTab === 'rooms' && (
            <RoomsAdminTab
              rooms={rooms}
              onRoomsUpdated={onRoomsUpdated}
              onNotify={onNotify}
            />
          )}

          {activeTab === 'departments' && (
            <DepartmentsAdminTab
              onDepartmentsUpdated={onDepartmentsUpdated}
              onNotify={onNotify}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsSettingsAdminTab rooms={rooms} onNotify={onNotify} />
          )}
        </div>
      </div>
    </div>
  );
}
