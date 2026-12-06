"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteMyAccount } from "@/features/admin";

export function DeleteAccountBox({ isAdmin }: { isAdmin: boolean }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setBusy(true);
    setError(null);
    const r = await deleteMyAccount(confirm);
    if (!r.ok) {
      setBusy(false);
      setError(r.error ?? "Có lỗi xảy ra.");
      return;
    }
    try {
      localStorage.removeItem("auth_token");
      localStorage.removeItem("user_profile");
    } catch {}
    await fetch("/api/logout", { method: "POST" }).catch(() => {});
    router.push("/dang-ky");
    router.refresh();
  }

  return (
    <div className="space-y-2 rounded-2xl bg-red-50 p-4 text-sm text-red-800">
      <p className="font-medium">Xoá tài khoản của tôi</p>
      <p>
        {isAdmin
          ? "Nếu bạn là quản trị viên duy nhất, toàn bộ homestay và dữ liệu sẽ bị xoá vĩnh viễn. Nếu còn quản trị viên khác, chỉ tài khoản của bạn bị xoá."
          : "Tài khoản của bạn sẽ bị xoá vĩnh viễn. Dữ liệu đặt phòng của homestay vẫn được giữ cho chủ homestay."}
      </p>
      <input
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        placeholder='Gõ "XOA" để xác nhận'
        className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-sm"
      />
      {error && <p className="text-red-700">{error}</p>}
      <button
        disabled={busy}
        onClick={handleDelete}
        className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        {busy ? "Đang xoá..." : "Xoá vĩnh viễn"}
      </button>
    </div>
  );
}
