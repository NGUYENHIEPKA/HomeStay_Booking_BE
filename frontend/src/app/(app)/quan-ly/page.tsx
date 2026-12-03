import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { ADMIN_NAV_ITEMS } from "@/components/layout";

export default async function QuanLyHubPage() {
  const user = await getCurrentUser();
  if (!user || user.profile?.role !== "admin") {
    redirect("/");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-3 p-4">
      <h1 className="text-lg font-semibold text-slate-900">Quản lý</h1>
      {ADMIN_NAV_ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200"
        >
          <span className="text-2xl">{item.icon}</span>
          <span className="font-medium text-slate-800">{item.label}</span>
        </Link>
      ))}
    </div>
  );
}
