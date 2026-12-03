export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(amount) + "đ";
}

// Dùng cho ô nhập tiền: hiện số có dấu chấm ngăn cách hàng nghìn kiểu Việt
// Nam (vd 1.600.000), không có ký hiệu đơn vị (đơn vị hiện riêng bên cạnh ô).
export function formatNumberVN(value: number): string {
  if (!value) return "";
  return new Intl.NumberFormat("vi-VN").format(value);
}

// Ngược lại với formatNumberVN: từ chuỗi người dùng gõ (có thể lẫn dấu chấm,
// khoảng trắng...) lấy ra đúng số nguyên, tự bỏ số 0 thừa ở đầu.
export function parseNumberVN(input: string): number {
  const digitsOnly = input.replace(/[^\d]/g, "");
  return digitsOnly ? parseInt(digitsOnly, 10) : 0;
}

export function formatDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-");
  return `${d}/${m}/${y}`;
}

export function formatDateShort(dateStr: string): string {
  const [, m, d] = dateStr.split("-");
  return `${d}/${m}`;
}

// Homestay hoạt động theo giờ Việt Nam (UTC+7, không có giờ mùa hè), nên
// "hôm nay" phải luôn tính theo giờ Việt Nam - bất kể trang được xử lý ở
// trình duyệt của khách (múi giờ bất kỳ) hay ở máy chủ (thường chạy UTC).
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export function todayISO(): string {
  const nowInVN = new Date(Date.now() + VN_OFFSET_MS);
  return nowInVN.toISOString().slice(0, 10);
}

// Cộng/trừ ngày trên một chuỗi ngày (yyyy-mm-dd) bằng số nguyên thuần tuý
// (qua Date.UTC), không đi qua giờ địa phương của máy chạy code - tránh lỗi
// lệch một ngày khi trình duyệt/máy chủ ở múi giờ khác UTC (ví dụ UTC+7).
export function addDaysISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function currentYearMonthVN(): { year: number; month: number } {
  const [y, m] = todayISO().split("-").map(Number);
  return { year: y, month: m };
}

// Khoảng ngày [start, endExclusive) của 1 tháng dương lịch, theo giờ VN.
export function monthRangeISO(year: number, month: number): { start: string; endExclusive: string } {
  const pad = (n: number) => String(n).padStart(2, "0");
  const start = `${year}-${pad(month)}-01`;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const endExclusive = `${nextYear}-${pad(nextMonth)}-01`;
  return { start, endExclusive };
}

export function shiftYearMonth(
  year: number,
  month: number,
  delta: number
): { year: number; month: number } {
  const total = year * 12 + (month - 1) + delta;
  return { year: Math.floor(total / 12), month: (total % 12) + 1 };
}

export function diffDaysISO(startISO: string, endISO: string): number {
  const [sy, sm, sd] = startISO.split("-").map(Number);
  const [ey, em, ed] = endISO.split("-").map(Number);
  const start = Date.UTC(sy, sm - 1, sd);
  const end = Date.UTC(ey, em - 1, ed);
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}
