import { cookies } from "next/headers";
import { RoutinesClient } from "@/features/operations";
import { apiRequest } from "@/lib/api-client";

export const dynamic = "force-dynamic";

export default async function ViecLapLaiPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("sb-access-token")?.value;

  let routines = [];
  let staff = [];

  try {
    const [rRes, sRes] = await Promise.all([
      apiRequest<{ ok: boolean; data: any[] }>("/api/operations/routines", { token }),
      apiRequest<{ ok: boolean; data: any[] }>("/api/accounts/staff", { token }).catch(() => ({ ok: false, data: [] })),
    ]);
    routines = rRes.data || [];
    staff = sRes.data || [];
  } catch (err) {
    console.error("Lỗi tải việc định kỳ từ Backend:", err);
  }

  return <RoutinesClient routines={routines} staff={staff} setupNeeded={false} />;


}
