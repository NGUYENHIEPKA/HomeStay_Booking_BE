import { cookies } from "next/headers";
import { apiRequest } from "@/lib/api-client";
import { formatCurrency } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function CongNoPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("sb-access-token")?.value;

  let bookings: any[] = [];
  try {
    const res = await apiRequest<{ bookings: any[] }>("/api/bookings?days=60", { token });
    bookings = res.bookings || [];
  } catch (err) {
    console.error("Lỗi tải công nợ:", err);
  }

  // Khách chưa thanh toán hết tiền phòng
  const debtBookings = bookings.filter((b) => {
    const remaining = (b.agreed_price || 0) - (b.deposit || 0);
    return remaining > 0 && b.status !== "cancelled";
  });

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Báo cáo công nợ khách hàng</h1>
          <p className="text-sm text-slate-500">Các khoản tiền phòng còn phải thu</p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 text-left font-medium">Khách hàng</th>
              <th className="px-4 py-3 text-left font-medium">Ngày nhận - trả</th>
              <th className="px-4 py-3 text-right font-medium">Giá thỏa thuận</th>
              <th className="px-4 py-3 text-right font-medium">Đã cọc</th>
              <th className="px-4 py-3 text-right font-medium">Còn phải thu</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {debtBookings.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-slate-400">
                  Không có công nợ nào cần thu
                </td>
              </tr>
            ) : (
              debtBookings.map((b) => {
                const remaining = (b.agreed_price || 0) - (b.deposit || 0);
                return (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-medium text-slate-800">{b.guest_name}</td>
                    <td className="px-4 py-3 text-slate-500">{b.check_in} → {b.check_out}</td>
                    <td className="px-4 py-3 text-right text-slate-700">{formatCurrency(b.agreed_price)}</td>
                    <td className="px-4 py-3 text-right text-slate-700">{formatCurrency(b.deposit)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-red-600">{formatCurrency(remaining)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
