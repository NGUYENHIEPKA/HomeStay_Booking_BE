import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { apiRequest } from "@/lib/api-client";
import { NhapDuLieuClient } from "@/features/data-management";

export const dynamic = "force-dynamic";

export default async function NhapDuLieuPage() {
  const user = await getCurrentUser();
  if (!user || user.profile?.role !== "admin") redirect("/");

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
    console.error("Lỗi tải thông tin nhập dữ liệu từ Backend:", err);
  }

  return <NhapDuLieuClient units={units} guestSources={guestSources} />;
}
