export interface IcalEvent {
  uid: string;
  start: string; // yyyy-mm-dd
  end: string; // yyyy-mm-dd
  summary: string;
}

// Trình đọc file iCal (.ics, chuẩn RFC 5545) tối giản: chỉ lấy đúng những gì
// cần cho đồng bộ lịch trống/bận (UID, DTSTART, DTEND, SUMMARY) từ các khối
// VEVENT. Không cần thư viện ngoài vì chỉ cần ĐỌC, không cần ghi hay kiểm
// tra đầy đủ chuẩn ICS.
export function parseIcal(text: string): IcalEvent[] {
  // "Unfold" theo chuẩn ICS: dòng bắt đầu bằng khoảng trắng/tab là phần nối
  // tiếp của dòng ngay trước, phải ghép lại trước khi tách từng dòng.
  const unfolded = text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "");
  const lines = unfolded.split("\n");

  const events: IcalEvent[] = [];
  let current: Partial<IcalEvent> | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line === "BEGIN:VEVENT") {
      current = {};
      continue;
    }
    if (line === "END:VEVENT") {
      if (current?.uid && current.start && current.end) {
        events.push({
          uid: current.uid,
          start: current.start,
          end: current.end,
          summary: current.summary ?? "",
        });
      }
      current = null;
      continue;
    }
    if (!current) continue;

    const colonIndex = line.indexOf(":");
    if (colonIndex === -1) continue;
    const rawKey = line.slice(0, colonIndex);
    const value = line.slice(colonIndex + 1);
    const key = rawKey.split(";")[0].toUpperCase();

    if (key === "UID") current.uid = value.trim();
    else if (key === "SUMMARY") current.summary = value.trim();
    else if (key === "DTSTART") current.start = parseIcalDate(value);
    else if (key === "DTEND") current.end = parseIcalDate(value);
  }

  return events;
}

// Dạng ngày thuần (VALUE=DATE): YYYYMMDD, hoặc có giờ: YYYYMMDDTHHmmssZ -
// chỉ cần lấy phần ngày, bỏ qua giờ (đặt phòng homestay tính theo ngày).
function parseIcalDate(value: string): string {
  const digits = value.trim().replace(/[^\d]/g, "");
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
}
