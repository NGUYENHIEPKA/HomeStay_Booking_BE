"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Unit } from "@/lib/supabase/types";
import { markUnitCleaned } from "../actions";

export function CleaningList({ units }: { units: Unit[] }) {
  const router = useRouter();
  const [loadingId, setLoadingId] = useState<string | null>(null);

  async function handleClean(unitId: string) {
    setLoadingId(unitId);
    await markUnitCleaned(unitId);
    setLoadingId(null);
    router.refresh();
  }

  if (units.length === 0) {
    return (
      <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-400 ring-1 ring-slate-200">
        Tất cả chỗ ở đều sạch sẽ, chưa cần dọn. 🎉
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {units.map((u) => (
        <div
          key={u.id}
          className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200"
        >
          <div>
            <p className="font-medium text-slate-900">{u.name}</p>
            <p className="text-xs text-amber-600">Cần dọn</p>
          </div>
          <button
            onClick={() => handleClean(u.id)}
            disabled={loadingId === u.id}
            className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {loadingId === u.id ? "Đang lưu..." : "Đã dọn"}
          </button>
        </div>
      ))}
    </div>
  );
}
