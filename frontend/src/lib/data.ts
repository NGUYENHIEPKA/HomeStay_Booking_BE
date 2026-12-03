import type { SupabaseClient } from "@supabase/supabase-js";
import type { Booking, Database, GuestSource, Purchase, Transaction, Unit } from "@/lib/supabase/types";

type DB = SupabaseClient<Database>;

export type BookingWithUnits = Booking & {
  booking_units: { unit_id: string; units: { id: string; name: string } | null }[];
};

const BOOKING_WITH_UNITS_SELECT = "*, booking_units(unit_id, units(id, name))";

// workspaceId: chỉ cần truyền khi dùng admin client (service role, bỏ qua RLS);
// client đăng nhập thường đã được RLS giới hạn theo workspace của người dùng.
export async function listUnits(supabase: DB, workspaceId?: string): Promise<Unit[]> {
  let query = supabase.from("units").select("*");
  if (workspaceId) query = query.eq("workspace_id", workspaceId);
  const { data, error } = await query.order("sort_order", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function listGuestSources(supabase: DB): Promise<GuestSource[]> {
  const { data, error } = await supabase
    .from("guest_sources")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function listUnitsNeedingCleaning(supabase: DB): Promise<Unit[]> {
  const { data, error } = await supabase
    .from("units")
    .select("*")
    .eq("needs_cleaning", true)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function listArrivalsToday(
  supabase: DB,
  todayISO: string
): Promise<BookingWithUnits[]> {
  const { data, error } = await supabase
    .from("bookings")
    .select(BOOKING_WITH_UNITS_SELECT)
    .eq("check_in", todayISO)
    .neq("status", "cancelled")
    .order("guest_name");
  if (error) throw error;
  return (data as unknown as BookingWithUnits[]) ?? [];
}

export async function listDeparturesToday(
  supabase: DB,
  todayISO: string
): Promise<BookingWithUnits[]> {
  const { data, error } = await supabase
    .from("bookings")
    .select(BOOKING_WITH_UNITS_SELECT)
    .eq("check_out", todayISO)
    .neq("status", "cancelled")
    .order("guest_name");
  if (error) throw error;
  return (data as unknown as BookingWithUnits[]) ?? [];
}

export async function listInHouseBookings(supabase: DB): Promise<BookingWithUnits[]> {
  const { data, error } = await supabase
    .from("bookings")
    .select(BOOKING_WITH_UNITS_SELECT)
    .in("status", ["unconfirmed", "checked_in"])
    .order("check_in");
  if (error) throw error;
  return (data as unknown as BookingWithUnits[]) ?? [];
}

export async function getBookingById(
  supabase: DB,
  id: string,
  workspaceId?: string
): Promise<BookingWithUnits | null> {
  let query = supabase.from("bookings").select(BOOKING_WITH_UNITS_SELECT).eq("id", id);
  if (workspaceId) query = query.eq("workspace_id", workspaceId);
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return (data as unknown as BookingWithUnits) ?? null;
}

export async function listBookingsInRange(
  supabase: DB,
  startISO: string,
  endISO: string
): Promise<BookingWithUnits[]> {
  const { data, error } = await supabase
    .from("bookings")
    .select(BOOKING_WITH_UNITS_SELECT)
    .neq("status", "cancelled")
    .lt("check_in", endISO)
    .gt("check_out", startISO);
  if (error) throw error;
  return (data as unknown as BookingWithUnits[]) ?? [];
}

export async function listTransactions(
  supabase: DB,
  startISO: string,
  endExclusiveISO: string
): Promise<Transaction[]> {
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .gte("occurred_on", startISO)
    .lt("occurred_on", endExclusiveISO)
    .order("occurred_on", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

// Phiếu mua hàng trong khoảng ngày [start, endExclusive), mới nhất trước.
export async function listPurchases(
  supabase: DB,
  startISO: string,
  endExclusiveISO: string
): Promise<Purchase[]> {
  const { data, error } = await supabase
    .from("purchases")
    .select("*")
    .gte("purchased_on", startISO)
    .lt("purchased_on", endExclusiveISO)
    .order("purchased_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((p) => ({ ...p, total: Number(p.total) || 0 }));
}

// Tổng tiền mua hàng trong khoảng ngày (cộng vào chi phí ở trang thu chi).
// Chưa chạy migration 0011 thì coi như 0, không làm hỏng trang thu chi.
export async function sumPurchases(
  supabase: DB,
  startISO: string,
  endExclusiveISO: string
): Promise<{ total: number; count: number }> {
  const { data, error } = await supabase
    .from("purchases")
    .select("total")
    .gte("purchased_on", startISO)
    .lt("purchased_on", endExclusiveISO);
  if (error) return { total: 0, count: 0 };
  return {
    total: (data ?? []).reduce((sum, p) => sum + (Number(p.total) || 0), 0),
    count: data?.length ?? 0,
  };
}

// Doanh thu tiền phòng tính TỰ ĐỘNG từ giá thoả thuận của booking (không
// tính lại thủ công) - gán theo ngày NHẬN phòng, bỏ qua booking đã huỷ.
export async function sumBookingRevenue(
  supabase: DB,
  startISO: string,
  endExclusiveISO: string
): Promise<{ total: number; count: number }> {
  const { data, error } = await supabase
    .from("bookings")
    .select("agreed_price")
    .gte("check_in", startISO)
    .lt("check_in", endExclusiveISO)
    .neq("status", "cancelled");
  if (error) throw error;
  const rows = data ?? [];
  return {
    total: rows.reduce((sum, r) => sum + (r.agreed_price ?? 0), 0),
    count: rows.length,
  };
}

// Trả về các khoảng ngày bị chiếm dụng cho từng phòng trong cửa sổ [from, to).
// Không lấy thông tin khách - dùng cho API công khai/chatbot.
export async function listOccupancyRanges(
  supabase: DB,
  fromISO: string,
  toISO: string,
  workspaceId?: string
): Promise<{ unitId: string; checkIn: string; checkOut: string }[]> {
  let query = supabase
    .from("booking_units")
    .select("unit_id, check_in, check_out")
    .neq("status", "cancelled")
    .lt("check_in", toISO)
    .gt("check_out", fromISO);
  if (workspaceId) query = query.eq("workspace_id", workspaceId);
  const { data, error } = await query.order("check_in");
  if (error) throw error;
  return (data ?? []).map((row) => ({
    unitId: row.unit_id,
    checkIn: row.check_in,
    checkOut: row.check_out,
  }));
}

// Chỗ ở còn trống trong khoảng ngày cho trước (dùng khi tạo/sửa booking).
export async function listOccupiedUnitIds(
  supabase: DB,
  startISO: string,
  endISO: string,
  excludeBookingId?: string,
  workspaceId?: string
): Promise<{ unitId: string; guestName: string }[]> {
  let query = supabase
    .from("booking_units")
    .select("unit_id, check_in, check_out, status, bookings!inner(guest_name)")
    .neq("status", "cancelled")
    .lt("check_in", endISO)
    .gt("check_out", startISO);

  if (excludeBookingId) {
    query = query.neq("booking_id", excludeBookingId);
  }
  if (workspaceId) query = query.eq("workspace_id", workspaceId);

  const { data, error } = await query;
  if (error) throw error;
  return (
    (data as unknown as { unit_id: string; bookings: { guest_name: string } }[]) ?? []
  ).map((row) => ({ unitId: row.unit_id, guestName: row.bookings.guest_name }));
}
