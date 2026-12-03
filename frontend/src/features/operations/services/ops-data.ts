import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, OpsRoutine } from "@/lib/supabase/types";
import { addDaysISO } from "@/lib/format";
import { buildDayPlan, type DayPlan, type PlanBooking } from "@/lib/ops-plan";

type DB = SupabaseClient<Database>;

const SELECT = "*, booking_units(unit_id, units(id, name))";

type RawBooking = Omit<PlanBooking, "units"> & {
  booking_units: { unit_id: string; units: { id: string; name: string } | null }[];
};

function toPlanBooking(raw: RawBooking): PlanBooking {
  const { booking_units, ...rest } = raw;
  return {
    ...rest,
    units: booking_units.flatMap((bu) => (bu.units ? [{ id: bu.units.id, name: bu.units.name }] : [])),
  };
}

// Bảng của trợ lý vận hành do migration 0008 tạo. Nếu admin chưa chạy file đó
// trong Supabase thì các truy vấn dưới đây báo "không có bảng" - khi đó trang
// vẫn hoạt động (việc tự tính từ booking vẫn hiện), chỉ chưa lưu được tick.
function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /does not exist|schema cache/i.test(error.message ?? "")
  );
}

export interface LoadedPlan {
  plan: DayPlan;
  doneKeys: Set<string>;
  routines: OpsRoutine[];
  staffNames: Map<string, string>;
  setupNeeded: boolean;
}

// workspaceId: bắt buộc khi dùng admin client (cron) vì service role bỏ qua RLS;
// client đăng nhập thường đã được RLS giới hạn theo workspace.
export async function loadDayPlan(
  supabase: DB,
  date: string,
  workspaceId?: string
): Promise<LoadedPlan> {
  const ws = <T extends { eq: (c: string, v: string) => T }>(q: T): T =>
    workspaceId ? q.eq("workspace_id", workspaceId) : q;
  const windowStart = addDaysISO(date, -1);
  const windowEnd = addDaysISO(date, 3);

  const [nearRes, staleRes, unitsRes, routinesRes, doneRes, profilesRes, wsRes] = await Promise.all([
    ws(
      supabase
        .from("bookings")
        .select(SELECT)
        .neq("status", "cancelled")
        .lt("check_in", windowEnd)
        .gte("check_out", windowStart)
    ),
    ws(
      supabase
        .from("bookings")
        .select(SELECT)
        .in("status", ["unconfirmed", "checked_in"])
        .lt("check_out", date)
    ),
    ws(supabase.from("units").select("*").eq("is_active", true)).order("sort_order"),
    ws(supabase.from("ops_routines").select("*")).order("due_time", { nullsFirst: false }),
    ws(supabase.from("ops_task_done").select("*").eq("task_date", date)),
    ws(supabase.from("profiles").select("id, full_name")),
    (workspaceId
      ? supabase.from("workspaces").select("serve_breakfast, serve_dinner").eq("id", workspaceId)
      : supabase.from("workspaces").select("serve_breakfast, serve_dinner")
    ).limit(1).maybeSingle(),
  ]);

  if (nearRes.error) throw nearRes.error;
  if (staleRes.error) throw staleRes.error;
  if (unitsRes.error) throw unitsRes.error;

  const setupNeeded = isMissingTable(routinesRes.error) || isMissingTable(doneRes.error);
  if (routinesRes.error && !isMissingTable(routinesRes.error)) throw routinesRes.error;
  if (doneRes.error && !isMissingTable(doneRes.error)) throw doneRes.error;

  const byId = new Map<string, PlanBooking>();
  for (const raw of [...(nearRes.data ?? []), ...(staleRes.data ?? [])] as unknown as RawBooking[]) {
    byId.set(raw.id, toPlanBooking(raw));
  }

  const routines = (routinesRes.data ?? []) as OpsRoutine[];
  const plan = buildDayPlan({
    date,
    bookings: [...byId.values()],
    units: (unitsRes.data ?? []).map((u) => ({ id: u.id, name: u.name, needs_cleaning: u.needs_cleaning })),
    routines,
    options: {
      breakfast: wsRes.data?.serve_breakfast ?? false,
      dinner: wsRes.data?.serve_dinner ?? false,
    },
  });

  return {
    plan,
    doneKeys: new Set((doneRes.data ?? []).map((d) => d.task_key)),
    routines,
    staffNames: new Map((profilesRes.data ?? []).map((p) => [p.id, p.full_name])),
    setupNeeded,
  };
}
