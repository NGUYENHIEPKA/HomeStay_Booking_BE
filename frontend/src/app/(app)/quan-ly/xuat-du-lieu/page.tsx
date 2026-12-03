import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { addDaysISO, todayISO } from "@/lib/format";
import { ExportForm } from "@/features/data-management";

export const dynamic = "force-dynamic";

const items = [
  { kind: "dat-phong", title: "Booking (đặt phòng)", desc: "Khách, ngày ở, chỗ ở, giá, cọc, còn lại, nguồn, ghi chú." },
  { kind: "thu-chi", title: "Thu chi", desc: "Các khoản thu và chi đã nhập." },
  { kind: "khach", title: "Khách quen", desc: "Tổng hợp theo khách: số lần ở, tổng chi tiêu." },
];

export default async function XuatDuLieuPage() {
  const user = await getCurrentUser();
  if (!user || user.profile?.role !== "admin") redirect("/");
  const to = todayISO();
  const from = addDaysISO(to, -365);

  return (
    <div className="mx-auto max-w-xl space-y-4 p-4">
      <h1 className="text-xl font-bold">Xuất dữ liệu ra Excel</h1>
      <p className="text-sm text-slate-600">
        Tải file CSV (mở bằng Excel hoặc Google Sheets) để lưu bản sao dữ liệu. Nên tải định kỳ mỗi tuần hoặc mỗi tháng và
        cất ở Google Drive.
      </p>
      {items.map((it) => (
        <ExportForm
          key={it.kind}
          kind={it.kind}
          title={it.title}
          desc={it.desc}
          defaultFrom={from}
          defaultTo={to}
        />
      ))}
    </div>
  );
}
