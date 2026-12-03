import { createAdminClient } from "@/lib/supabase/admin";
import { parseIcal } from "@/lib/ical";
import { todayISO } from "@/lib/format";

export interface OtaConflict {
  unitName: string;
  summary: string;
  start: string;
  end: string;
  overlapping: { guest: string; checkIn: string; checkOut: string; status: string }[];
}

// CSDL đã CHẶN đặt trùng chỗ, nên điểm rủi ro thật là: khách đặt bên Airbnb/
// Booking.com vào ngày đã có booking trong app -> đồng bộ iCal phải bỏ qua sự
// kiện đó (không tạo được booking giữ chỗ) và không ai biết. Hàm này đọc lại
// lịch iCal từng chỗ ở và tìm các sự kiện chưa có booking tương ứng trong app,
// kèm booking đang chiếm chỗ -> đó là chỗ cần xử lý tay (huỷ bên nào đó).
export async function detectOtaConflicts(
  workspaceId: string
): Promise<{ conflicts: OtaConflict[]; failedUnits: string[] }> {
  const admin = createAdminClient();
  const today = todayISO();
  const { data: units } = await admin
    .from("units")
    .select("id, name, ical_url")
    .eq("workspace_id", workspaceId)
    .not("ical_url", "is", null);

  const conflicts: OtaConflict[] = [];
  const failedUnits: string[] = [];

  await Promise.all(
    (units ?? []).map(async (u: any) => {
      if (!u.ical_url) return;
      let text: string;
      try {
        const res = await fetch(u.ical_url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
        if (!res.ok) throw new Error(String(res.status));
        text = await res.text();
      } catch {
        failedUnits.push(u.name);
        return;
      }
      for (const ev of parseIcal(text)) {
        if (ev.end < today) continue;
        const { data: mirrored } = await admin
          .from("bookings")
          .select("id, status")
          .eq("workspace_id", workspaceId)
          .eq("external_uid", ev.uid)
          .neq("status", "cancelled")
          .maybeSingle();
        if (mirrored) continue;

        const { data: overlap } = await admin
          .from("booking_units")
          .select("bookings!inner(guest_name, check_in, check_out, status)")
          .eq("workspace_id", workspaceId)
          .eq("unit_id", u.id)
          .neq("status", "cancelled")
          .lt("check_in", ev.end)
          .gt("check_out", ev.start);
        const rows = ((overlap ?? []) as unknown as { bookings: { guest_name: string; check_in: string; check_out: string; status: string } }[]).map((o) => ({
          guest: o.bookings.guest_name,
          checkIn: o.bookings.check_in,
          checkOut: o.bookings.check_out,
          status: o.bookings.status,
        }));
        // Chỉ báo khi thực sự vướng booking khác trong app.
        if (rows.length > 0) {
          conflicts.push({ unitName: u.name, summary: ev.summary, start: ev.start, end: ev.end, overlapping: rows });
        }
      }
    })
  );

  conflicts.sort((a, b) => a.start.localeCompare(b.start));
  return { conflicts, failedUnits };
}
