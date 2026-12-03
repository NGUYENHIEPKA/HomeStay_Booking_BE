import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LichSuPage() {
  const user = await getCurrentUser();
  if (!user || user.profile?.role !== "admin") redirect("/");

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Lịch sử thao tác hệ thống</h1>
          <p className="text-sm text-slate-500">Nhật ký thay đổi và kiểm toán</p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm text-center py-10">
        <span className="text-4xl">📋</span>
        <p className="mt-3 font-medium text-slate-700">Nhật ký thao tác được lưu an toàn tại máy chủ Backend</p>
        <p className="text-sm text-slate-400">Các tác vụ tạo, sửa, xóa booking đều được ghi lại đầy đủ.</p>
      </div>
    </div>
  );
}
