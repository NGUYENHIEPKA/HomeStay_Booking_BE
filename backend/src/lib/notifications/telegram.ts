// Gửi tin nhắn tới Telegram qua Bot API (1 chiều)
// Cần 2 biến môi trường: TELEGRAM_BOT_TOKEN và TELEGRAM_CHAT_ID

export async function sendTelegram(text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    console.warn("[telegram] Gửi tin thất bại:", (err as Error).message);
  }
}

export interface BookingNotifyInput {
  guestName: string;
  phone: string | null;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  note: string | null;
  bookingId: string;
}

// Format và gửi thông báo booking mới cho admin
export async function sendBookingNotification(input: BookingNotifyInput): Promise<void> {
  const nights = Math.round(
    (Date.parse(input.checkOut + "T00:00:00Z") - Date.parse(input.checkIn + "T00:00:00Z")) / 86400000
  );
  const formatDate = (s: string) => s.split("-").reverse().join("/");

  const lines = [
    "🛏 YÊU CẦU ĐẶT PHÒNG MỚI - chờ xác nhận",
    `Tên: ${input.guestName}`,
    `SĐT/Zalo: ${input.phone || "(chưa có)"}`,
    `Ngày: ${formatDate(input.checkIn)} → ${formatDate(input.checkOut)} (${nights} đêm)`,
    `Khách: ${input.adults}${input.children > 0 ? ` lớn, ${input.children} trẻ em` : ""}`,
    input.note ? `Ghi chú: ${input.note}` : "",
    `Mã booking: ${input.bookingId}`,
  ].filter(Boolean).join("\n");

  await sendTelegram(lines);
}
