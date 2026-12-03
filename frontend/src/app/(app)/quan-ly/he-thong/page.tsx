import { cookies } from "next/headers";
import { HeThongClient } from "@/features/admin";
import { apiRequest } from "@/lib/api-client";

export const dynamic = "force-dynamic";

export default async function HeThongPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("sb-access-token")?.value;

  let units = [];
  let guestSources = [];

  try {
    const [unitsRes, sourcesRes] = await Promise.all([
      apiRequest<{ ok: boolean; data: any[] }>("/api/system/units", { token }),
      apiRequest<{ ok: boolean; data: any[] }>("/api/system/guest-sources", { token }),
    ]);
    units = unitsRes.data || [];
    guestSources = sourcesRes.data || [];
  } catch (err) {
    console.error("Lỗi tải cấu hình hệ thống từ Backend:", err);
  }

  return <HeThongClient units={units} guestSources={guestSources} />;
}
