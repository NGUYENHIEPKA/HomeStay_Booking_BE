import { cookies } from "next/headers";
import { MuaHangClient } from "@/features/purchasing";
import { apiRequest } from "@/lib/api-client";
import { todayISO, addDaysISO } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function MuaHangPage(props: {
  searchParams?: Promise<{ from?: string; to?: string }>;
}) {
  const searchParams = props.searchParams ? await props.searchParams : undefined;
  const cookieStore = await cookies();
  const token = cookieStore.get("sb-access-token")?.value;

  const today = todayISO();
  const from = searchParams?.from || today.slice(0, 7) + "-01";
  const to = searchParams?.to || addDaysISO(today, 1);

  let purchases = [];
  try {
    const res = await apiRequest<{ ok: boolean; data: any[] }>("/api/purchasing", { token });
    purchases = res.data || [];
  } catch (err) {
    console.error("Lỗi tải danh sách mua hàng từ Backend:", err);
  }

  const d = new Date();
  return (
    <MuaHangClient
      year={d.getFullYear()}
      month={d.getMonth() + 1}
      yearView={false}
      range={null}
      today={today}
      purchases={purchases}
      editableIds={[]}
      setupMissing={false}
    />
  );
}
