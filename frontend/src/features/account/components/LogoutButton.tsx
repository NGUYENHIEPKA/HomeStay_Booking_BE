"use client";

import { useRouter } from "next/navigation";

export function LogoutButton() {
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
    <button
      onClick={handleLogout}
      className="w-full rounded-xl bg-slate-100 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-200"
    >
      Đăng xuất
    </button>
  );
}
