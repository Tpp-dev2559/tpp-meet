import { format } from 'date-fns';
import { th } from 'date-fns/locale';
import type { Booking, Room } from '../types/database';
import { fetchTelegramSettings } from './supabase';

function formatThaiBuddhistDate(date: Date): string {
  const dayMonth = format(date, 'EEEEที่ d MMMM', { locale: th });
  const buddhistYear = date.getFullYear() + 543;
  return `${dayMonth} ${buddhistYear}`;
}

export function buildNewBookingTelegramMessage(
  booking: Booking,
  room?: Room,
): string {
  const start = new Date(booking.start_time);
  const end = new Date(booking.end_time);
  const roomName =
    room?.name ?? booking.rooms?.name ?? `ห้องประชุม #${booking.room_id}`;
  const timeRange = `${format(start, 'HH:mm')} - ${format(end, 'HH:mm')} น.`;
  const phoneText = booking.phone_ext ? ` (โทรภายใน ${booking.phone_ext})` : '';

  return [
    '📅 <b>จองห้องประชุมใหม่</b>',
    `🏢 <b>ห้อง:</b> ${escapeHtml(roomName)}`,
    `📝 <b>หัวข้อ:</b> ${escapeHtml(booking.title)}`,
    `🗓️ <b>วันที่:</b> ${formatThaiBuddhistDate(start)}`,
    `⏰ <b>เวลา:</b> ${timeRange}`,
    `🏛️ <b>แผนก:</b> ${escapeHtml(booking.department)}`,
    `👤 <b>ผู้จอง:</b> ${escapeHtml(booking.booked_by)}${escapeHtml(phoneText)}`,
  ].join('\n');
}

export function buildUpdateBookingTelegramMessage(
  booking: Booking,
  room?: Room,
): string {
  const start = new Date(booking.start_time);
  const end = new Date(booking.end_time);
  const roomName =
    room?.name ?? booking.rooms?.name ?? `ห้องประชุม #${booking.room_id}`;
  const timeRange = `${format(start, 'HH:mm')} - ${format(end, 'HH:mm')} น.`;
  const phoneText = booking.phone_ext ? ` (โทรภายใน ${booking.phone_ext})` : '';

  return [
    '✏️ <b>แก้ไขข้อมูลการจองห้องประชุม</b>',
    `🏢 <b>ห้อง:</b> ${escapeHtml(roomName)}`,
    `📝 <b>หัวข้อ:</b> ${escapeHtml(booking.title)}`,
    `🗓️ <b>วันที่:</b> ${formatThaiBuddhistDate(start)}`,
    `⏰ <b>เวลาใหม่:</b> ${timeRange}`,
    `🏛️ <b>แผนก:</b> ${escapeHtml(booking.department)}`,
    `👤 <b>ผู้จอง:</b> ${escapeHtml(booking.booked_by)}${escapeHtml(phoneText)}`,
  ].join('\n');
}

export function buildCancelBookingTelegramMessage(
  booking: Booking,
  room?: Room,
): string {
  const start = new Date(booking.start_time);
  const end = new Date(booking.end_time);
  const roomName =
    room?.name ?? booking.rooms?.name ?? `ห้องประชุม #${booking.room_id}`;
  const timeRange = `${format(start, 'HH:mm')} - ${format(end, 'HH:mm')} น.`;

  return [
    '❌ <b>ยกเลิกการจองห้องประชุม</b>',
    `🏢 <b>ห้อง:</b> ${escapeHtml(roomName)}`,
    `📝 <b>หัวข้อ:</b> ${escapeHtml(booking.title)}`,
    `🗓️ <b>วันที่:</b> ${formatThaiBuddhistDate(start)}`,
    `⏰ <b>เวลาเดิม:</b> ${timeRange}`,
    `🏛️ <b>แผนก:</b> ${escapeHtml(booking.department)}`,
    `👤 <b>ผู้จองเดิม:</b> ${escapeHtml(booking.booked_by)}`,
  ].join('\n');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function getEnvTelegramFallback(): {
  envBotToken: string;
  envChatId: string;
} {
  return {
    envBotToken: (import.meta.env.VITE_TELEGRAM_BOT_TOKEN ?? '').trim(),
    envChatId: (import.meta.env.VITE_TELEGRAM_CHAT_ID ?? '').trim(),
  };
}

async function resolveTelegramCredentials(): Promise<{
  botToken: string;
  chatId: string;
}> {
  const { envBotToken, envChatId } = getEnvTelegramFallback();
  try {
    const dbSettings = await fetchTelegramSettings();
    return {
      botToken: dbSettings.telegram_bot_token.trim() || envBotToken,
      chatId: dbSettings.telegram_chat_id.trim() || envChatId,
    };
  } catch {
    return {
      botToken: envBotToken,
      chatId: envChatId,
    };
  }
}

export async function sendTelegramNotification(message: string): Promise<void> {
  const { botToken, chatId } = await resolveTelegramCredentials();

  if (!botToken || !chatId) {
    return;
  }

  try {
    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });
  } catch {
    // Silent failure so Telegram issues never interrupt booking workflow
  }
}

interface TelegramApiResponse {
  ok?: boolean;
  description?: string;
}

export async function sendTestTelegramNotification(
  overrideToken?: string,
  overrideChatId?: string,
): Promise<{ ok: boolean; message: string }> {
  const { envBotToken, envChatId } = getEnvTelegramFallback();
  const botToken = (overrideToken ?? '').trim() || envBotToken;
  const chatId = (overrideChatId ?? '').trim() || envChatId;

  if (!botToken || !chatId) {
    return {
      ok: false,
      message:
        'กรุณาระบุ Telegram Bot Token และ Chat ID ให้ครบถ้วนก่อนกดทดสอบส่งข้อความ',
    };
  }

  const now = new Date();
  const testText = [
    '🔔 <b>ทดสอบการแจ้งเตือนระบบจองห้องประชุม (TPP Meet)</b>',
    `🗓️ <b>วันที่ทดสอบ:</b> ${formatThaiBuddhistDate(now)}`,
    `⏰ <b>เวลา:</b> ${format(now, 'HH:mm:ss')} น.`,
    '✅ การเชื่อมต่อ Telegram Bot พร้อมใช้งานเรียบร้อยแล้ว',
  ].join('\n');

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: testText,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
      },
    );

    const payload = (await response.json()) as TelegramApiResponse;
    if (!response.ok || !payload.ok) {
      return {
        ok: false,
        message: `ส่งข้อความไม่สำเร็จ: ${payload.description ?? `HTTP ${response.status}`}`,
      };
    }

    return {
      ok: true,
      message: 'ส่งข้อความทดสอบเข้า Telegram สำเร็จ!',
    };
  } catch (err) {
    const reason =
      err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อเครือข่ายได้';
    return {
      ok: false,
      message: `เกิดข้อผิดพลาดในการเชื่อมต่อ Telegram API: ${reason}`,
    };
  }
}
