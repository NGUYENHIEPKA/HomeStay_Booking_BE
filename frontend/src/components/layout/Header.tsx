"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { PushToggle } from "@/features/push";

export function Header({
  fullName,
  role,
  workspaceName,
}: {
  workspaceName?: string | null;
  fullName: string;
  role: "admin" | "staff";
}) {
  const router = useRouter();

  async function handleLogout() {
    try {
      localStorage.removeItem("auth_token");
      localStorage.removeItem("user_profile");
    } catch {}
    await fetch("/api/logout", { method: "POST" }).catch(() => {});
    router.push("/dang-nhap");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:px-6">
      <div className="flex items-center gap-2 md:hidden">
        <span className="text-xl">🏡</span>
        <span className="font-semibold text-slate-900">{workspaceName || "My booking"}</span>
      </div>
      <div className="hidden md:block text-sm font-medium text-slate-500">{workspaceName}</div>
      <div className="flex items-center gap-3">
        <PushToggle />
        <Link href="/tai-khoan-cua-toi" className="text-right">
          <p className="text-sm font-medium text-slate-800">{fullName}</p>
          <p className="text-xs text-slate-400">
            {role === "admin" ? "Quản trị viên" : "Nhân viên"}
          </p>
        </Link>
        <button
          onClick={handleLogout}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
        >
          Đăng xuất
        </button>
      </div>
    </header>
  );
}
