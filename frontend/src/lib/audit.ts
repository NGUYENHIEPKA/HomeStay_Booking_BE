import { BOOKING_STATUS_LABEL, type Booking, type BookingStatus } from "@/lib/supabase/types";

const FIELD_LABELS: Partial<Record<keyof Booking, string>> = {
  guest_name: "Tên khách",
  phone: "Số điện thoại",
  check_in: "Ngày nhận phòng",
  check_out: "Ngày trả phòng",
  deposit: "Tiền trả trước",
  agreed_price: "Giá thoả thuận",
  adults: "Số người lớn",
  children: "Số trẻ em",
  note: "Ghi chú",
  status: "Trạng thái",
};

function displayValue(field: keyof Booking, value: unknown): string {
  if (value === null || value === undefined || value === "") return "(trống)";
  if (field === "status") return BOOKING_STATUS_LABEL[value as BookingStatus] ?? String(value);
  return String(value);
}

export function describeChanges(
  before?: Partial<Booking>,
  after?: Partial<Booking>
): string[] {
  if (!before || !after) return [];
  const lines: string[] = [];
  for (const field of Object.keys(FIELD_LABELS) as (keyof Booking)[]) {
    const b = before[field];
    const a = after[field];
    if (JSON.stringify(b) !== JSON.stringify(a)) {
      lines.push(`${FIELD_LABELS[field]}: ${displayValue(field, b)} → ${displayValue(field, a)}`);
    }
  }
  return lines;
}
