import { cookies } from "next/headers";
import { ThuChiClient } from "@/features/finance";
import { apiRequest } from "@/lib/api-client";
import { todayISO, addDaysISO } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ThuChiPage(props: {
  searchParams?: Promise<{ from?: string; to?: string }>;
}) {
  const searchParams = props.searchParams ? await props.searchParams : undefined;
  const cookieStore = await cookies();
  const token = cookieStore.get("sb-access-token")?.value;

  const today = todayISO();
  const from = searchParams?.from || today.slice(0, 7) + "-01";
  const to = searchParams?.to || addDaysISO(today, 1);

  let transactions = [];
  try {
    const res = await apiRequest<{ transactions: any[] }>(`/api/finance/transactions?from=${from}&to=${to}`, { token });
    transactions = res.transactions || [];
  } catch (err) {
    console.error("Lỗi tải thu chi từ Backend:", err);
  }

  const d = new Date();
  return (
    <ThuChiClient
      year={d.getFullYear()}
      month={d.getMonth() + 1}
      transactions={transactions}
      bookingRevenueTotal={0}
      bookingRevenueCount={0}
      purchaseTotal={0}
      purchaseCount={0}
    />
  );
}
