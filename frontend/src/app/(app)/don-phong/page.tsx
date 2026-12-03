import { cookies } from "next/headers";
import { CleaningList } from "@/features/cleaning";
import { apiRequest } from "@/lib/api-client";

export const dynamic = "force-dynamic";

export default async function DonPhongPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("sb-access-token")?.value;

  let units = [];
  try {
    const res = await apiRequest<{ units: any[] }>("/api/cleaning", { token });
    units = res.units || [];
  } catch (err) {
    console.error("Lỗi tải danh sách dọn phòng từ Backend:", err);
  }

  return <CleaningList units={units} />;
}
