import type { GuestSource, Unit, BookingStatus } from "@/lib/supabase/types";
import { BOOKING_STATUS_LABEL } from "@/lib/supabase/types";
import { parseNumberVN } from "@/lib/format";

// Nhập booking cũ hàng loạt: dán dữ liệu copy trực tiếp từ Google Sheets/Excel
// (các ô cách nhau bằng dấu TAB khi copy nguyên vùng chọn) theo đúng 12 cột
// cố định dưới đây. Không dùng file .csv (dấu phẩy dễ lẫn với tên nhiều chỗ ở).

export const IMPORT_COLUMNS = [
  "Tên khách",
  "SĐT",
  "Ngày nhận (dd/mm/yyyy)",
  "Ngày trả (dd/mm/yyyy)",
  "Tiền cọc",
  "Giá thoả thuận",
  "Người lớn",
  "Trẻ em",
  "Chỗ ở (cách nhau bằng ;)",
  "Nguồn khách",
  "Ghi chú",
  "Trạng thái",
] as const;

export interface BookingImportRow {
  guestName: string;
  phone: string;
  checkIn: string;
  checkOut: string;
  deposit: number;
  agreedPrice: number;
  adults: number;
  children: number;
  unitIds: string[];
  sourceId: string | null;
  note: string;
  status: BookingStatus;
}

export interface ImportedRow {
  lineNumber: number;
  guestName: string;
  phone: string;
  checkIn: string;
  checkOut: string;
  deposit: number;
  agreedPrice: number;
  adults: number;
  children: number;
  unitIds: string[];
  unitNamesRaw: string;
  sourceId: string | null;
  note: string;
  status: BookingStatus;
  errors: string[];
}

const STATUS_LABEL_TO_CODE: Record<string, BookingStatus> = Object.fromEntries(
  Object.entries(BOOKING_STATUS_LABEL).map(([code, label]) => [
    normalize(label),
    code as BookingStatus,
  ])
);

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

// dd/mm/yyyy hoặc yyyy-mm-dd -> yyyy-mm-dd. Trả về null nếu không hợp lệ.
function parseFlexibleDate(input: string): string | null {
  const trimmed = input.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

  const dmy = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  return null;
}

function looksLikeHeaderRow(cells: string[]): boolean {
  return normalize(cells[0] ?? "") === normalize(IMPORT_COLUMNS[0]);
}

export function parseImportText(
  rawText: string,
  units: Unit[],
  guestSources: GuestSource[]
): ImportedRow[] {
  // Không trim() cả dòng trước khi tách cột: nếu cột đầu tiên trống, trim()
  // sẽ ăn luôn ký tự tab đầu dòng và làm lệch hết các cột phía sau. Chỉ bỏ
  // ký tự "\r" cuối dòng (khi dán từ Windows) và bỏ qua dòng trống tuyệt đối.
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\r$/, ""))
    .filter((l) => l.trim().length > 0);

  const unitByName = new Map(units.map((u) => [normalize(u.name), u]));
  const sourceByName = new Map(guestSources.map((s) => [normalize(s.name), s]));

  const rows: ImportedRow[] = [];

  lines.forEach((line, idx) => {
    const cells = line.split("\t").map((c) => c.trim());
    if (idx === 0 && looksLikeHeaderRow(cells)) return;

    const errors: string[] = [];
    const [
      guestName = "",
      phone = "",
      checkInRaw = "",
      checkOutRaw = "",
      depositRaw = "",
      agreedPriceRaw = "",
      adultsRaw = "",
      childrenRaw = "",
      unitNamesRaw = "",
      sourceNameRaw = "",
      note = "",
      statusRaw = "",
    ] = cells;

    if (!guestName) errors.push("Thiếu tên khách.");

    const checkIn = parseFlexibleDate(checkInRaw);
    if (!checkIn) errors.push(`Ngày nhận không hợp lệ: "${checkInRaw}".`);

    const checkOut = parseFlexibleDate(checkOutRaw);
    if (!checkOut) errors.push(`Ngày trả không hợp lệ: "${checkOutRaw}".`);

    if (checkIn && checkOut && checkOut <= checkIn) {
      errors.push("Ngày trả phải sau ngày nhận.");
    }

    const unitNames = unitNamesRaw
      .split(";")
      .map((n) => n.trim())
      .filter(Boolean);
    const unitIds: string[] = [];
    if (unitNames.length === 0) {
      errors.push("Thiếu chỗ ở.");
    } else {
      for (const name of unitNames) {
        const unit = unitByName.get(normalize(name));
        if (!unit) errors.push(`Không tìm thấy chỗ ở tên "${name}".`);
        else unitIds.push(unit.id);
      }
    }

    let sourceId: string | null = null;
    if (sourceNameRaw.trim()) {
      const source = sourceByName.get(normalize(sourceNameRaw));
      sourceId = source ? source.id : null;
    }

    let status: BookingStatus = "checked_out";
    if (statusRaw.trim()) {
      const mapped = STATUS_LABEL_TO_CODE[normalize(statusRaw)];
      if (mapped) status = mapped;
      else if (["unconfirmed", "checked_in", "checked_out", "cancelled"].includes(statusRaw.trim())) {
        status = statusRaw.trim() as BookingStatus;
      } else {
        errors.push(`Trạng thái không hợp lệ: "${statusRaw}".`);
      }
    }

    rows.push({
      lineNumber: idx + 1,
      guestName,
      phone,
      checkIn: checkIn ?? "",
      checkOut: checkOut ?? "",
      deposit: parseNumberVN(depositRaw),
      agreedPrice: parseNumberVN(agreedPriceRaw),
      adults: parseNumberVN(adultsRaw) || 1,
      children: parseNumberVN(childrenRaw),
      unitIds,
      unitNamesRaw,
      sourceId,
      note,
      status,
      errors,
    });
  });

  return rows;
}
