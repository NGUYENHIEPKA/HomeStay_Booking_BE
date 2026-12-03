import Link from "next/link";
import { cookies } from "next/headers";
import { StatusBadge } from "@/components/common/StatusBadge";
import { formatCurrency, formatDate } from "@/lib/format";
import { apiRequest } from "@/lib/api-client";
import { todayISO } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("sb-access-token")?.value;
  const today = todayISO();

  let bookings: any[] = [];
  let unitsNeedingCleaning: any[] = [];

  try {
    const [bRes, cRes] = await Promise.all([
      apiRequest<{ bookings: any[] }>(`/api/bookings?days=7`, { token }),
      apiRequest<{ units: any[] }>(`/api/cleaning`, { token }),
    ]);
    bookings = bRes.bookings || [];
    unitsNeedingCleaning = cRes.units || [];
  } catch (err) {
    console.error("Lỗi tải dashboard từ Backend:", err);
  }

  const arrivals = bookings.filter((b) => b.check_in === today && b.status !== "cancelled");
  const departures = bookings.filter((b) => b.check_out === today && b.status !== "cancelled");

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Tổng quan hôm nay</h1>
          <p className="text-sm text-slate-500">{formatDate(today)}</p>
        </div>
        <Link
          href="/dat-phong"
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-teal-700"
        >
          + Đặt phòng mới
        </Link>
      </div>

      {/* Thẻ tóm tắt nhanh */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Link
          href="/thue-tra-phong"
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-teal-300"
        >
          <div className="text-2xl font-bold text-slate-800">{arrivals.length}</div>
          <div className="text-sm font-medium text-slate-600">Khách đến hôm nay</div>
        </Link>

        <Link
          href="/thue-tra-phong"
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-teal-300"
        >
          <div className="text-2xl font-bold text-slate-800">{departures.length}</div>
          <div className="text-sm font-medium text-slate-600">Khách đi hôm nay</div>
        </Link>

        <Link
          href="/don-phong"
          className="col-span-2 sm:col-span-1 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-amber-300"
        >
          <div className="text-2xl font-bold text-amber-600">{unitsNeedingCleaning.length}</div>
          <div className="text-sm font-medium text-slate-600">Phòng cần dọn</div>
        </Link>
      </div>

      {/* Danh sách khách đến hôm nay */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-4 py-3">
          <h2 className="font-semibold text-slate-800">Khách nhận phòng hôm nay</h2>
        </div>
        <div className="divide-y divide-slate-100">
          {arrivals.length === 0 ? (
            <div className="p-4 text-center text-sm text-slate-400">Không có khách nhận phòng hôm nay</div>
          ) : (
            arrivals.map((b) => (
              <div key={b.id} className="flex items-center justify-between p-4">
                <div>
                  <p className="font-medium text-slate-800">{b.guest_name}</p>
                  <p className="text-xs text-slate-400">
                    {b.units?.map((u: any) => u.name).join(", ") || "Chưa gán phòng"} • {b.phone || "Không có SĐT"}
                  </p>
                </div>
                <div className="text-right">
                  <StatusBadge status={b.status} />
                  <p className="mt-1 text-xs text-slate-500">{formatCurrency(b.agreed_price)}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
