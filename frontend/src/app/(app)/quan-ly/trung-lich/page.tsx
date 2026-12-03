import { cookies } from "next/headers";
import { apiRequest } from "@/lib/api-client";

export const dynamic = "force-dynamic";

export default async function TrungLichPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("sb-access-token")?.value;

  let conflicts: any[] = [];
  try {
    const res = await apiRequest<{ ok: boolean; data: any }>("/api/system/conflicts", { token });
    conflicts = res.data?.conflicts || [];
  } catch (err) {
    console.error("Lỗi tải xung đột lịch:", err);
  }

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Kiểm tra trùng lịch (OTA Conflicts)</h1>
          <p className="text-sm text-slate-500">Phát hiện xung đột lịch phòng giữa các nền tảng OTA</p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        {conflicts.length === 0 ? (
          <div className="text-center py-8">
            <span className="text-4xl">✨</span>
            <p className="mt-2 text-base font-medium text-slate-700">Không có xung đột lịch nào!</p>
            <p className="text-sm text-slate-400">Tất cả lịch đặt phòng trên các kênh OTA đều an toàn.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {conflicts.map((c, idx) => (
              <div key={idx} className="rounded-lg border border-red-200 bg-red-50 p-4">
                <p className="font-semibold text-red-800">{c.unitName || "Phòng"}</p>
                <p className="text-sm text-red-600">{c.reason || "Phát hiện trùng lịch nhận phòng"}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
