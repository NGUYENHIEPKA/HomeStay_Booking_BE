import { diffDaysISO, formatCurrency, formatDate } from "@/lib/format";
import { BOOKING_STATUS_LABEL, type BookingStatus } from "@/lib/supabase/types";

// Dữ liệu hiển thị trên phiếu xác nhận gửi khách. Chỉ lấy những trường khách
// được phép thấy: ghi chú nội bộ (dòng 2 trở đi, mã hội thoại...) bị cắt bỏ.
export type BookingCardInput = {
  id: string;
  guest_name: string;
  phone: string | null;
  check_in: string;
  check_out: string;
  deposit: number;
  agreed_price: number;
  adults: number;
  children: number;
  status: BookingStatus;
  note: string | null;
  unitNames: string[];
  sourceName: string | null;
};

export type BookingCardRow = { label: string; value: string };

export function customerVisibleNote(note: string | null | undefined): string | null {
  const firstLine = String(note ?? "").split(/\r?\n/)[0]?.trim() ?? "";
  return firstLine ? firstLine.slice(0, 120) : null;
}

export function buildBookingCardRows(booking: BookingCardInput): BookingCardRow[] {
  const nights = diffDaysISO(booking.check_in, booking.check_out);
  const remaining = Math.max(0, booking.agreed_price - booking.deposit);
  const note = customerVisibleNote(booking.note);
  const rows: BookingCardRow[] = [
    { label: "Khách hàng", value: booking.guest_name },
    { label: "Số điện thoại", value: booking.phone || "-" },
    { label: "Phòng", value: booking.unitNames.join(", ") || "-" },
    { label: "Nhận phòng", value: formatDate(booking.check_in) },
    { label: "Trả phòng", value: `${formatDate(booking.check_out)} (${nights} đêm)` },
    { label: "Số khách", value: `${booking.adults} người lớn, ${booking.children} trẻ em` },
    { label: "Nguồn", value: booking.sourceName || "-" },
    { label: "Ghi chú", value: note || "-" },
    { label: "Tổng tiền", value: formatCurrency(booking.agreed_price) },
    { label: "Đã cọc", value: formatCurrency(booking.deposit) },
    { label: "Còn lại", value: formatCurrency(remaining) },
    { label: "Mã đặt phòng", value: booking.id },
  ];
  return rows;
}

export function bookingCardStatusLabel(status: BookingStatus): string {
  return BOOKING_STATUS_LABEL[status] ?? status;
}
