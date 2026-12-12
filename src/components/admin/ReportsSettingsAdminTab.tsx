import { addDays, format, subDays } from 'date-fns';
import {
  Bell,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Loader2,
  Save,
  Search,
  Send,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import type { ToastType } from '../ToastContainer';
import {
  formatThaiShortDate,
  parseDateInputValue,
  toDateInputValue,
} from '../../lib/dateUtils';
import {
  fetchBookingHistory,
  fetchTelegramSettings,
  saveTelegramSettings,
} from '../../lib/supabase';
import {
  getEnvTelegramFallback,
  sendTestTelegramNotification,
} from '../../lib/telegram';
import type { Booking, Room } from '../../types/database';

interface ReportsSettingsAdminTabProps {
  rooms: Room[];
  onNotify: (type: ToastType, message: string) => void;
}

function escapeCsvCell(value: string): string {
  const normalized = value.replace(/\r?\n/g, ' ');
  if (
    normalized.includes(',') ||
    normalized.includes('"') ||
    normalized.includes('\n')
  ) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

export default function ReportsSettingsAdminTab({
  rooms,
  onNotify,
}: ReportsSettingsAdminTabProps) {
  // Booking History Filters
  const [startDateStr, setStartDateStr] = useState<string>(() =>
    toDateInputValue(subDays(new Date(), 30)),
  );
  const [endDateStr, setEndDateStr] = useState<string>(() =>
    toDateInputValue(addDays(new Date(), 30)),
  );
  const [roomFilter, setRoomFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [history, setHistory] = useState<Booking[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(true);

  // Telegram Settings State
  const [botToken, setBotToken] = useState<string>('');
  const [chatId, setChatId] = useState<string>('');
  const [showToken, setShowToken] = useState<boolean>(false);
  const [isLoadingSettings, setIsLoadingSettings] = useState<boolean>(true);
  const [isSavingSettings, setIsSavingSettings] = useState<boolean>(false);
  const [isTestingTelegram, setIsTestingTelegram] = useState<boolean>(false);

  const { envBotToken, envChatId } = getEnvTelegramFallback();

  const loadHistory = useCallback(async () => {
    setIsLoadingHistory(true);
    try {
      const start = startDateStr ? parseDateInputValue(startDateStr) : undefined;
      const end = endDateStr ? parseDateInputValue(endDateStr) : undefined;
      const rows = await fetchBookingHistory(start, end);
      setHistory(rows);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'ไม่สามารถโหลดประวัติการจองห้องประชุมได้';
      onNotify('error', msg);
    } finally {
      setIsLoadingHistory(false);
    }
  }, [startDateStr, endDateStr, onNotify]);

  const loadTelegram = useCallback(async () => {
    setIsLoadingSettings(true);
    try {
      const settings = await fetchTelegramSettings();
      setBotToken(settings.telegram_bot_token);
      setChatId(settings.telegram_chat_id);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'ไม่สามารถดึงการตั้งค่า Telegram ได้';
      onNotify('error', msg);
    } finally {
      setIsLoadingSettings(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    void loadTelegram();
  }, [loadTelegram]);

  const roomsMap = useMemo(
    () => new Map(rooms.map((r) => [r.id, r])),
    [rooms],
  );

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history.filter((b) => {
      if (roomFilter !== 'all' && b.room_id !== Number(roomFilter)) {
        return false;
      }
      if (statusFilter !== 'all' && b.status !== statusFilter) {
        return false;
      }
      if (q) {
        const matchTitle = b.title.toLowerCase().includes(q);
        const matchBooker = b.booked_by.toLowerCase().includes(q);
        const matchDept = b.department.toLowerCase().includes(q);
        if (!matchTitle && !matchBooker && !matchDept) {
          return false;
        }
      }
      return true;
    });
  }, [history, roomFilter, statusFilter, searchQuery]);

  const handleExportCsv = () => {
    if (filteredBookings.length === 0) {
      onNotify('info', 'ไม่มีรายการจองตามเงื่อนไขที่เลือกสำหรับส่งออก CSV');
      return;
    }

    const headers = [
      'ลำดับ',
      'วันที่ประชุม',
      'เวลาเริ่มต้น',
      'เวลาสิ้นสุด',
      'ห้องประชุม',
      'หัวข้อการประชุม',
      'แผนก',
      'ผู้จอง',
      'เบอร์ภายใน',
      'สถานะ',
      'เวลาที่ทำรายการ',
    ];

    const rows = filteredBookings.map((b, index) => {
      const start = new Date(b.start_time);
      const end = new Date(b.end_time);
      const created = new Date(b.created_at);
      const roomName =
        b.rooms?.name ??
        roomsMap.get(b.room_id)?.name ??
        `ห้องประชุม #${b.room_id}`;
      const dateBuddhist = `${format(start, 'dd/MM/')}${start.getFullYear() + 543}`;
      const createdBuddhist = `${format(created, 'dd/MM/')}${created.getFullYear() + 543} ${format(created, 'HH:mm')}`;
      const statusThai =
        b.status === 'confirmed' ? 'ยืนยันแล้ว' : 'ยกเลิกแล้ว';

      return [
        String(index + 1),
        dateBuddhist,
        format(start, 'HH:mm'),
        format(end, 'HH:mm'),
        roomName,
        b.title,
        b.department,
        b.booked_by,
        b.phone_ext ?? '',
        statusThai,
        createdBuddhist,
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    const csvContent = [headers.map(escapeCsvCell).join(','), ...rows].join(
      '\r\n',
    );

    // UTF-8 with BOM (\uFEFF) so Thai characters open cleanly in Microsoft Excel
    const blob = new Blob(['\uFEFF' + csvContent], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tpp-meet-bookings-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    onNotify(
      'success',
      `ส่งออกไฟล์ CSV จำนวน ${filteredBookings.length} รายการเรียบร้อยแล้ว`,
    );
  };

  const handleSaveTelegram = async (e: FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    try {
      await saveTelegramSettings({
        telegram_bot_token: botToken,
        telegram_chat_id: chatId,
      });
      onNotify('success', 'บันทึกการตั้งค่า Telegram เรียบร้อยแล้ว');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'บันทึกการตั้งค่า Telegram ไม่สำเร็จ';
      onNotify('error', msg);
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleTestTelegram = async () => {
    setIsTestingTelegram(true);
    try {
      const result = await sendTestTelegramNotification(botToken, chatId);
      onNotify(result.ok ? 'success' : 'error', result.message);
    } finally {
      setIsTestingTelegram(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Section 1: Booking History & CSV Export */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
              <span>ประวัติการจองห้องประชุม & ส่งออกรายงาน</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              แสดงรายการจองทั้งหมด (ทั้งยืนยันแล้วและยกเลิกแล้ว) พร้อมส่งออกไฟล์ CSV รองรับภาษาไทยใน Excel
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={isLoadingHistory || filteredBookings.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV ({filteredBookings.length})</span>
          </button>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              ตั้งแต่วันที่
            </label>
            <input
              type="date"
              value={startDateStr}
              onChange={(e) => setStartDateStr(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              ถึงวันที่
            </label>
            <input
              type="date"
              value={endDateStr}
              onChange={(e) => setEndDateStr(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              ห้องประชุม
            </label>
            <select
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">ทุกห้องประชุม</option>
              {rooms.map((r) => (
                <option key={r.id} value={String(r.id)}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              สถานะการจอง
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">ทุกสถานะ</option>
              <option value="confirmed">ยืนยันแล้ว (Confirmed)</option>
              <option value="cancelled">ยกเลิกแล้ว (Cancelled)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              ค้นหาหัวข้อ / ผู้จอง
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="พิมพ์คำค้นหา..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* History Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {isLoadingHistory ? (
            <div className="p-6 space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-11 rounded-xl bg-slate-100 animate-pulse"
                />
              ))}
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              ไม่พบรายการจองห้องประชุมตามเงื่อนไขที่เลือก
            </div>
          ) : (
            <div className="overflow-x-auto max-h-80">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10 text-xs text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap">
                      วัน–เวลา
                    </th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap">
                      ห้องประชุม
                    </th>
                    <th className="py-3 px-4 font-semibold">หัวข้อการประชุม</th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap">
                      แผนก / ผู้จอง
                    </th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap">
                      สถานะ
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBookings.map((b) => {
                    const start = new Date(b.start_time);
                    const end = new Date(b.end_time);
                    const room = b.rooms ?? roomsMap.get(b.room_id);
                    const isConfirmed = b.status === 'confirmed';

                    return (
                      <tr
                        key={b.id}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">
                            {formatThaiShortDate(start)}
                          </div>
                          <div className="font-mono text-xs text-slate-500">
                            {format(start, 'HH:mm')} – {format(end, 'HH:mm')} น.
                          </div>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{
                                backgroundColor: room?.color_code ?? '#2563EB',
                              }}
                            />
                            {room?.name ?? `ห้องประชุม #${b.room_id}`}
                          </span>
                        </td>

                        <td className="py-3 px-4 max-w-[240px]">
                          <div
                            className="font-semibold text-slate-900 truncate"
                            title={b.title}
                          >
                            {b.title}
                          </div>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-medium text-slate-900">
                            {b.booked_by}
                            {b.phone_ext ? (
                              <span className="text-slate-400 text-xs">
                                {' '}
                                (ต่อ {b.phone_ext})
                              </span>
                            ) : null}
                          </div>
                          <div className="text-xs text-slate-500">
                            {b.department}
                          </div>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              isConfirmed
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {isConfirmed ? 'ยืนยันแล้ว' : 'ยกเลิกแล้ว'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Telegram Dynamic Settings */}
      <section className="pt-6 border-t border-slate-200">
        <div className="mb-4">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Bell className="w-5 h-5 text-blue-600" />
            <span>ตั้งค่าการแจ้งเตือน Telegram (Telegram Bot Notification)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            บันทึกค่าในตาราง <code className="font-mono">meet_app_settings</code> เพื่อส่งแจ้งเตือนอัตโนมัติเมื่อมีการจองหรือยกเลิกห้องประชุม (หากเว้นว่างไว้ ระบบจะใช้ค่าจาก <code className="font-mono">.env</code> แทน)
          </p>
        </div>

        {isLoadingSettings ? (
          <div className="h-32 rounded-2xl bg-slate-100 animate-pulse" />
        ) : (
          <form
            onSubmit={(e) => void handleSaveTelegram(e)}
            className="bg-slate-50 rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="admin-tg-token"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Telegram Bot Token
                </label>
                <div className="relative">
                  <input
                    id="admin-tg-token"
                    type={showToken ? 'text' : 'password'}
                    placeholder={
                      envBotToken
                        ? 'มีการตั้งค่าสำรองใน .env แล้ว (กรอกใหม่เพื่อใช้ค่าจาก DB)'
                        : 'เช่น 123456789:ABCdefGHIjklMNOpqrsTUVwxyz'
                    }
                    value={botToken}
                    onChange={(e) => setBotToken(e.target.value)}
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((prev) => !prev)}
                    aria-label={showToken ? 'ซ่อน Bot Token' : 'แสดง Bot Token'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showToken ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-tg-chat-id"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Telegram Chat ID (กลุ่มหรือผู้ใช้)
                </label>
                <input
                  id="admin-tg-chat-id"
                  type="text"
                  placeholder={
                    envChatId
                      ? `ค่าสำรองใน .env: ${envChatId}`
                      : 'เช่น -1001234567890'
                  }
                  value={chatId}
                  onChange={(e) => setChatId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isTestingTelegram || isSavingSettings}
                onClick={() => void handleTestTelegram()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-blue-300 bg-white hover:bg-blue-50 text-blue-700 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {isTestingTelegram ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>ทดสอบส่งข้อความ (Test Notification)</span>
              </button>

              <button
                type="submit"
                disabled={isSavingSettings || isTestingTelegram}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSavingSettings ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>บันทึกการตั้งค่า</span>
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
