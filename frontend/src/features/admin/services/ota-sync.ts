import { createAdminClient } from "@/lib/supabase/admin";
import { parseIcal } from "@/lib/ical";

export interface UnitSyncResult {
  unitId: string;
  unitName: string;
  ok: boolean;
  imported: number;
  cancelled: number;
  skipped: number;
  error?: string;
}

// Đồng bộ 1 chiều: đọc lịch iCal ngoài (Airbnb/Booking.com), tự tạo booking
// "giữ chỗ" trong app cho mỗi sự kiện chưa có, để chặn trùng lịch với khách
// đặt trực tiếp. KHÔNG ghi ngược lại nền tảng ngoài. Dùng service_role (bỏ
// qua RLS) vì đây là tiến trình hệ thống, không gắn với người dùng đăng nhập.
export async function syncUnitIcal(
  workspaceId: string,
  unitId: string,
  unitName: string,
  icalUrl: string
): Promise<UnitSyncResult> {
  const admin = createAdminClient();

  let text: string;
  try {
    const res = await fetch(icalUrl, { cache: "no-store" });
    if (!res.ok) throw new Error(`Máy chủ trả về lỗi HTTP ${res.status}`);
    text = await res.text();
  } catch (err) {
    return {
      unitId,
      unitName,
      ok: false,
      imported: 0,
      cancelled: 0,
      skipped: 0,
      error: err instanceof Error ? err.message : "Không tải được link iCal.",
    };
  }

  const events = parseIcal(text);
  const currentUids = new Set(events.map((e) => e.uid));

  let imported = 0;
  let skipped = 0;

  for (const event of events) {
    const { data: existing } = await admin
      .from("bookings")
      .select("id, check_in, check_out, status")
      .eq("workspace_id", workspaceId)
      .eq("external_uid", event.uid)
      .maybeSingle();

    if (existing) {
      const changed =
        existing.check_in !== event.start ||
        existing.check_out !== event.end ||
        existing.status === "cancelled";
      if (changed) {
        // Có thể thất bại nếu ngày mới trùng 1 booking thật khác - đếm vào
        // "bỏ qua" để admin thấy rõ, thay vì coi như đã cập nhật xong.
        const { error: updateError } = await admin
          .from("bookings")
          .update({ check_in: event.start, check_out: event.end, status: "unconfirmed" })
          .eq("id", existing.id)
          .eq("workspace_id", workspaceId);
        if (updateError) skipped++;
      }
      continue;
    }

    const { data: booking, error: insertError } = await admin
      .from("bookings")
      .insert({
        workspace_id: workspaceId,
        guest_name: `Khách ngoài (${event.summary || "Airbnb/Booking.com"})`,
        check_in: event.start,
        check_out: event.end,
        status: "unconfirmed",
        external_source: "ical",
        external_uid: event.uid,
      })
      .select("id")
      .single();

    // Lỗi có thể do trùng ngày với 1 booking thật đã có trong app (đúng ý
    // muốn - ưu tiên booking thật), hoặc do dữ liệu ngày trong lịch ngoài
    // không hợp lệ - dù lý do gì cũng bỏ qua sự kiện này, tiếp tục các sự
    // kiện khác thay vì dừng cả lượt đồng bộ.
    if (insertError || !booking) {
      skipped++;
      continue;
    }

    const { error: unitError } = await admin
      .from("booking_units")
      .insert({ booking_id: booking.id, unit_id: unitId, workspace_id: workspaceId });
    if (unitError) {
      await admin.from("bookings").delete().eq("id", booking.id);
      skipped++;
      continue;
    }
    imported++;
  }

  // Sự kiện đã từng nhập nhưng nay không còn trong lịch ngoài (khách huỷ bên
  // Airbnb/Booking.com) -> huỷ booking mirror tương ứng để nhả lại chỗ ở.
  const { data: staleRows } = await admin
    .from("bookings")
    .select("id, external_uid, booking_units!inner(unit_id)")
    .eq("workspace_id", workspaceId)
    .eq("external_source", "ical")
    .eq("booking_units.unit_id", unitId)
    .neq("status", "cancelled");

  let cancelled = 0;
  for (const row of (staleRows as unknown as { id: string; external_uid: string | null }[]) ?? []) {
    if (row.external_uid && !currentUids.has(row.external_uid)) {
      await admin
        .from("bookings")
        .update({ status: "cancelled" })
        .eq("id", row.id)
        .eq("workspace_id", workspaceId);
      cancelled++;
    }
  }

  return { unitId, unitName, ok: true, imported, cancelled, skipped };
}

export async function syncAllUnits(): Promise<UnitSyncResult[]> {
  const admin = createAdminClient();
  const { data: units } = await admin
    .from("units")
    .select("id, name, ical_url, workspace_id")
    .not("ical_url", "is", null);

  const results: UnitSyncResult[] = [];
  for (const u of units ?? []) {
    if (!u.ical_url) continue;
    results.push(await syncUnitIcal(u.workspace_id, u.id, u.name, u.ical_url));
  }
  return results;
}
